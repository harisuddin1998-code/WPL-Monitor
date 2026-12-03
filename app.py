"""EduManage backend (Flask + MySQL from XAMPP).

Run:   venv\\Scripts\\python app.py        then open http://localhost:5050
First time: open http://localhost:5050/install to create the database.

Every API call is  /api?action=<name>  (GET for reads, POST for changes),
the same contract the front-end in js/ uses.
"""
import io
import json
import mimetypes
import os
import re
import secrets
import zipfile
from datetime import datetime, date, timedelta

import bcrypt
import pymysql
from flask import Flask, request, session, jsonify, send_file, send_from_directory, abort

BASE = os.path.dirname(os.path.abspath(__file__))
DB = dict(
    host=os.environ.get("EDUMANAGE_DB_HOST", "127.0.0.1"),
    port=int(os.environ.get("EDUMANAGE_DB_PORT", "3306")),
    user=os.environ.get("EDUMANAGE_DB_USER", "root"),
    password=os.environ.get("EDUMANAGE_DB_PASS", ""),
)
DB_NAME = os.environ.get("EDUMANAGE_DB_NAME", "edumanage")
UPLOAD_DIR = os.path.join(BASE, "uploads")
MAX_UPLOAD = 8 * 1024 * 1024
SUBMIT_DIR = os.path.join(BASE, "submissions")   # students' hand-in files; not inside a public folder, only /lms/file/<id> serves them
MAX_SUBMIT = 10 * 1024 * 1024
SUBMIT_MIME = dict(docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document", doc="application/msword",
                   pdf="application/pdf", jpg="image/jpeg", png="image/png", webp="image/webp")

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 40 * 1024 * 1024


def _secret_key():
    path = os.path.join(BASE, ".secret_key")
    if not os.path.exists(path):
        with open(path, "w") as f:
            f.write(secrets.token_hex(32))
    with open(path) as f:
        return f.read().strip()


app.secret_key = _secret_key()
app.config.update(SESSION_COOKIE_NAME="edumanage", SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")


# ---------------------------------------------------------------- helpers
class ApiError(Exception):
    def __init__(self, msg, code=400):
        super().__init__(msg)
        self.msg, self.code = msg, code


@app.errorhandler(ApiError)
def _api_error(e):
    return jsonify(ok=False, error=e.msg), e.code


def connect(with_db=True):
    try:
        return pymysql.connect(**DB, database=DB_NAME if with_db else None, charset="utf8mb4",
                               cursorclass=pymysql.cursors.DictCursor, autocommit=True)
    except pymysql.MySQLError as e:
        raise ApiError(f"Database not reachable. Start MySQL in XAMPP and open /install once. ({e.args[-1]})", 503)


def db():
    from flask import g
    if "db" not in g:
        g.db = connect()
    return g.db


@app.teardown_appcontext
def _close(_exc):
    from flask import g
    con = g.pop("db", None)
    if con:
        con.close()


def q(sql, args=None):
    with db().cursor() as c:
        c.execute(sql, args)
        return c.fetchall()


def q1(sql, args=None):
    rows = q(sql, args)
    return rows[0] if rows else None


def val(sql, args=None):
    r = q1(sql, args)
    return None if r is None else next(iter(r.values()))


def run(sql, args=None):
    with db().cursor() as c:
        c.execute(sql, args)
        return c.lastrowid


def body():
    return request.get_json(silent=True) or request.form.to_dict() or {}


def user():
    return session.get("user")


def need_login():
    u = user()
    if not u:
        raise ApiError("Please sign in again.", 401)
    return u


def need_role(*roles):
    u = need_login()
    if u["role"] not in roles:
        raise ApiError("You are not allowed to do this.", 403)
    return u


def setting(k):
    return val("SELECT v FROM settings WHERE k = %s", (k,))


def teaching(tid):
    """(section, subject) pairs a teacher teaches: from the timetable plus subjects the head master assigned."""
    pairs = {(r["sec_id"], r["subject"]) for r in q("SELECT DISTINCT sec_id, subject FROM timetable WHERE teacher_id = %s AND kind = 'class'", (tid,))}
    pairs |= {(r["sec_id"], r["subject"]) for r in q("SELECT sec_id, subject FROM teacher_subjects WHERE teacher_id = %s", (tid,))}
    return pairs


def teacher_sections(tid):
    return sorted({sec for sec, _ in teaching(tid)})


def can_manage(u, sec_id):
    if u["role"] == "admin":
        return True
    return u["role"] == "teacher" and sec_id in teacher_sections(u["ref_id"])


def guardian_phone(u):
    return val("SELECT phone FROM students WHERE id = %s", (u["ref_id"],)) or u["username"]


def today():
    return setting("today")


def nice_day(iso, fmt):
    d = datetime.strptime(str(iso), "%Y-%m-%d")
    return d.strftime(fmt).replace(" 0", " ").lstrip("0")


def check_password(pw, hashed):
    h = hashed.replace("$2y$", "$2b$", 1).encode()
    try:
        return bcrypt.checkpw(pw.encode(), h)
    except ValueError:
        return False


def hash_password(pw):
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt(10)).decode()


def image_ext(data):
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def save_image(file, sub, prefix):
    data = file.read()
    if not data:
        raise ApiError("Image upload failed.")
    if len(data) > MAX_UPLOAD:
        raise ApiError("Image is larger than 8 MB.")
    ext = image_ext(data)
    if not ext:
        raise ApiError("Only JPG, PNG or WEBP images are allowed.")
    folder = os.path.join(UPLOAD_DIR, sub)
    os.makedirs(folder, exist_ok=True)
    name = f"{re.sub(r'[^A-Za-z0-9_-]', '', prefix)}_{datetime.now():%Y%m%d_%H%M%S}_{secrets.token_hex(3)}.{ext}"
    with open(os.path.join(folder, name), "wb") as f:
        f.write(data)
    return f"uploads/{sub}/{name}"


def remove_upload(path):
    if path and path.startswith("uploads/"):
        full = os.path.normpath(os.path.join(BASE, path))
        if full.startswith(UPLOAD_DIR) and os.path.isfile(full):
            os.remove(full)


def sniff_submission(data, filename=""):
    """What a hand-in file really is, decided from its content and not from its name:
    docx, doc, pdf, jpg, png, webp, or None when it is not allowed."""
    ext = os.path.splitext(filename)[1].lower().lstrip(".")
    if data[:4] == b"PK\x03\x04":                       # .docx is a zip with word/document.xml inside
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                names = z.namelist()
                if "word/document.xml" not in names or "[Content_Types].xml" not in names:
                    return None
                if z.getinfo("[Content_Types].xml").file_size > 200000 or b"macroEnabled" in z.read("[Content_Types].xml"):
                    return None
        except (zipfile.BadZipFile, KeyError, OSError):
            return None
        return "docx"
    if data[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":  # old binary Word (the same header is used by .xls and .ppt, so the name must say .doc)
        return "doc" if ext == "doc" else None
    if data[:5] == b"%PDF-":
        return "pdf"
    return image_ext(data)


def clean_name(filename, ext):
    """A safe name to show and to download: no folders, no odd characters, the real extension."""
    base = os.path.splitext(os.path.basename(str(filename).replace("\\", "/")))[0]
    base = re.sub(r"[\x00-\x1f\\/:*?\"<>|]", "_", base)
    base = re.sub(r"\s+", " ", base).strip(" .") or "assignment"
    return f"{base[:80]}.{ext}"


def remove_private(path):
    if path and path.startswith("submissions/"):
        full = os.path.normpath(os.path.join(BASE, path))
        if full.startswith(SUBMIT_DIR + os.sep) and os.path.isfile(full):
            os.remove(full)


def fee_for(g):
    return 6500 if g <= 5 else 8000 if g <= 8 else 9500


# ---------------------------------------------------------------- API
ACTIONS = {}
WRITE = set()


def action(name, write=False):
    def deco(fn):
        ACTIONS[name] = fn
        if write:
            WRITE.add(name)
        return fn
    return deco


@app.route("/api", methods=["GET", "POST"])
def api():
    name = request.args.get("action", "")
    fn = ACTIONS.get(name)
    if not fn:
        raise ApiError("Unknown action.", 404)
    if name in WRITE and request.method != "POST":
        raise ApiError("Use POST for this action.", 405)
    try:
        res = fn()
    except ApiError:
        raise
    except Exception as e:  # keep the UI informed instead of an HTML error page
        app.logger.exception("API error")
        raise ApiError(f"Server error: {e}", 500)
    res.setdefault("ok", True)
    resp = jsonify(res)
    resp.headers["Cache-Control"] = "no-store"
    return resp


# ---- auth
@action("public_info")
def public_info():
    demo = q1("SELECT adm_no, phone FROM students WHERE sec_id='9A' AND roll=3") or {}
    return dict(
        school=dict(name=setting("school_name"), campus=setting("campus"), year=setting("year")),
        stats=dict(students=val("SELECT COUNT(*) n FROM students"), teachers=val("SELECT COUNT(*) n FROM teachers"),
                   sections=val("SELECT COUNT(*) n FROM sections"),
                   tables=val("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=%s", (DB_NAME,))),
        demo=dict(admin="admin@iqramodel.edu.pk", headmaster="headmaster@iqramodel.edu.pk", teacher="kamran.haider@iqramodel.edu.pk",
                  student=(demo.get("adm_no") or "").lower(), parent=demo.get("phone") or "", password="1234", usernames=dict(admin="admin", headmaster="headmaster", teacher="teacher", student="student", parent="parent")))


@action("login", write=True)
def login():
    b = body()
    role, username, password = b.get("role", ""), str(b.get("username", "")).strip(), str(b.get("password", ""))
    if role not in ("admin", "headmaster", "teacher", "student", "parent") or not username or not password:
        raise ApiError("Enter your user name and password.")
    u = q1("SELECT * FROM users WHERE role = %s AND LOWER(username) = LOWER(%s)", (role, username))
    if not u or not check_password(password, u["password_hash"]):
        raise ApiError("Wrong user name or password for this role.", 401)
    session.clear()
    session["user"] = dict(id=u["id"], role=u["role"], name=u["name"], ref_id=u["ref_id"], username=u["username"])
    run("UPDATE users SET last_login = NOW() WHERE id = %s", (u["id"],))
    return dict(user=session["user"])


@action("logout", write=True)
def logout():
    session.clear()
    return {}


# ---- everything the UI needs after sign-in
@action("bootstrap")
def bootstrap():
    u = user()
    if not u:
        return dict(auth=False)
    days = [str(r["day"]) for r in q("SELECT day FROM school_days ORDER BY day")]
    idx = {d: i for i, d in enumerate(days)}
    students = q("SELECT s.*, (SELECT COUNT(*) FROM student_faces f WHERE f.student_id = s.id) AS faces FROM students s ORDER BY s.id")
    att = {s["id"]: ["-"] * len(days) for s in students}
    for r in q("SELECT student_id, day, status FROM attendance"):
        i = idx.get(str(r["day"]))
        if i is not None and r["student_id"] in att:
            att[r["student_id"]][i] = r["status"]
    dayfaces = {}
    for r in q("SELECT student_id, day, photo FROM attendance_faces"):
        i = idx.get(str(r["day"]))
        if i is not None:
            dayfaces.setdefault(r["student_id"], {})[i] = r["photo"]
    out_students = [dict(id=s["id"], dayPhotos=dayfaces.get(s["id"], {}), admNo=s["adm_no"], name=s["name"], gender=s["gender"], grade=s["grade"], section=s["section"],
                         secId=s["sec_id"], roll=s["roll"], dob=str(s["dob"]) if s["dob"] else "2015-01-01", father=s["father"],
                         phone=s["phone"], address=s["address"], ability=float(s["ability"] or .7), color=s["color"],
                         status=s["status"], blood=s["blood"] or "—", photo=s["photo"], faces=s["faces"], att="".join(att[s["id"]]))
                    for s in students]
    marks = {}
    for m in q("SELECT exam_id, student_id, subject, obtained FROM marks"):
        marks.setdefault(f"{m['exam_id']}|{m['student_id']}", {})[m["subject"]] = None if m["obtained"] is None else float(m["obtained"])
    tt = {}
    for r in q("SELECT * FROM timetable"):
        cell = "off" if r["kind"] == "off" else dict(subject=r["subject"], teacherId=r["teacher_id"], activity=r["kind"] == "activity")
        tt.setdefault(r["sec_id"], {}).setdefault(r["day"], {})[r["period"]] = cell
    t = today()
    sections = [dict(id=r["id"], grade=r["grade"], name=r["name"], label=r["label"], room=r["room"], classTeacherId=r["class_teacher_id"])
                for r in q("SELECT * FROM sections ORDER BY grade, name")]
    submitted = {r["sec_id"]: dict(method=r["method"], time=r["submitted_at"].strftime("%I:%M %p").lstrip("0"))
                 for r in q("SELECT sec_id, method, submitted_at FROM attendance_log WHERE day = %s", (t,))}
    me = dict(u)
    if u["role"] == "parent":
        me["children"] = [r["id"] for r in q("SELECT id FROM students WHERE phone = %s ORDER BY grade DESC, id", (guardian_phone(u),))]
    return scope_for(u, me, dict(
        auth=True, user=me,
        school=dict(name=setting("school_name"), campus=setting("campus"), year=setting("year")),
        today=t, schoolDays=days,
        teachers=[dict(id=r["id"], empNo=r["emp_no"], name=r["name"], subject=r["subject"], gender=r["gender"], qual=r["qual"],
                       phone=r["phone"], joined=r["joined"], color=r["color"], photo=r.get("photo"),
                       extra=[dict(sec=e["sec_id"], subject=e["subject"]) for e in q("SELECT sec_id, subject FROM teacher_subjects WHERE teacher_id = %s ORDER BY sec_id", (r["id"],))])
                  for r in q("SELECT * FROM teachers ORDER BY id")],
        sections=sections, students=out_students,
        exams=[dict(id=e["id"], name=e["name"], short=e["short"], date=e["date_label"], total=e["total"], published=bool(e["published"]))
               for e in q("SELECT * FROM exams ORDER BY id")],
        marks=marks,
        invoices=[dict(id=i["id"], challan=i["challan"], studentId=i["student_id"], month=i["month"], amount=i["amount"], paid=i["paid"],
                       status=i["status"], paidOn=i["paid_on"] or "", due=i["due"], receipt=i["receipt"] or "")
                  for i in q("SELECT * FROM invoices ORDER BY id")],
        periods=[[p["start_t"], p["end_t"]] for p in q("SELECT start_t, end_t FROM periods ORDER BY idx")],
        timetable=tt,
        notices=[dict(id=n["id"], title=n["title"], body=n["body"], audience=n["audience"], by=n["by_name"], on=n["on_label"], urgent=bool(n["urgent"]))
                 for n in q("SELECT * FROM notices ORDER BY id DESC")],
        events=[dict(d=e["d"], m=e["m"], title=e["title"], tag=e["tag"]) for e in q("SELECT * FROM events ORDER BY id")],
        books=[dict(id=b["id"], isbn=b["isbn"], title=b["title"], author=b["author"], cat=b["cat"], total=b["total"], out=b["out_count"])
               for b in q("SELECT * FROM books ORDER BY id")],
        issues=[dict(id=i["id"], bookId=i["book_id"], studentId=i["student_id"], issuedOn=str(i["issued_on"]), dueOn=str(i["due_on"]))
                for i in q("SELECT * FROM book_issues WHERE returned_on IS NULL ORDER BY due_on")],
        pendingSecs=[s["id"] for s in sections if s["id"] not in submitted],
        submitted=submitted,
        lms=lms_payload(u), staff=staff_payload(u)))


def staff_payload(u):
    """Teacher attendance and pay. Office and head master see everyone; a teacher sees only themself."""
    role = u["role"]
    if role not in ("admin", "headmaster", "teacher"):
        return None
    ids = [u["ref_id"]] if role == "teacher" else None
    days = [str(r["day"]) for r in q("SELECT day FROM school_days ORDER BY day")]
    idx = {d: i for i, d in enumerate(days)}
    tq = "SELECT id, staff_type, pay FROM teachers" + (" WHERE id = %s" if ids else "")
    teachers = q(tq, tuple(ids) if ids else None)
    att = {t["id"]: ["-"] * len(days) for t in teachers}
    for r in q("SELECT teacher_id, day, status FROM teacher_attendance"):
        i = idx.get(str(r["day"]))
        if i is not None and r["teacher_id"] in att:
            att[r["teacher_id"]][i] = r["status"]
    paid = [dict(tid=r["teacher_id"], month=r["month"], amount=r["amount"], on=str(r["paid_on"]))
            for r in q("SELECT * FROM salary_payments") if r["teacher_id"] in att]
    return dict(people={str(t["id"]): dict(type=t["staff_type"], pay=t["pay"], att="".join(att[t["id"]])) for t in teachers}, paid=paid)


def payroll_calc(tid, month):
    """Same rule as the screen: Permanent = monthly pay / working days x paid days; Visiting = day rate x days attended."""
    t = q1("SELECT staff_type, pay FROM teachers WHERE id = %s", (tid,))
    mon = datetime.strptime(month, "%b %Y")
    days = [str(r["day"]) for r in q("SELECT day FROM school_days WHERE YEAR(day) = %s AND MONTH(day) = %s ORDER BY day", (mon.year, mon.month))]
    marks = {str(r["day"]): r["status"] for r in q("SELECT day, status FROM teacher_attendance WHERE teacher_id = %s", (tid,))}
    st = [marks.get(d, "-") for d in days]
    work = len(days)
    if not work:
        raise ApiError("No school days in that month.")
    present = sum(1 for c in st if c in "PT")
    leave = sum(1 for c in st if c == "L")
    if t["staff_type"] == "Permanent":
        per_day = t["pay"] / work
        payable = round(per_day * (present + leave))
    else:
        per_day = t["pay"]
        payable = t["pay"] * present
    return payable


NOTICE_AUDIENCE = {"teacher": ("Everyone", "Teachers"), "student": ("Everyone", "Students"), "parent": ("Everyone", "Parents")}


def scope_for(u, me, data):
    """Each role only receives the data its screens are allowed to show."""
    role = u["role"]
    if role in ("admin", "headmaster"):
        if role == "headmaster":
            data["issues"], data["books"] = [], []
        return data
    sts = data["students"]
    if role == "teacher":
        secs = set(teacher_sections(u["ref_id"]))
        data["students"] = [s for s in sts if s["secId"] in secs]
        data["invoices"] = []                       # fees are the office's business
        data["issues"] = []
    else:
        mine = {u["ref_id"]} if role == "student" else set(me.get("children") or [])
        secs = {s["secId"] for s in sts if s["id"] in mine}
        keep = []
        for s in sts:
            if s["secId"] not in secs:
                continue
            if s["id"] not in mine:                 # classmates: name and roll only
                s = dict(s, father="", phone="", address="", dob="2015-01-01", blood="-", admNo="—", ability=.7, photo=None, faces=0, dayPhotos={},
                         att="-" * len(s["att"]))
            keep.append(s)
        data["students"] = keep
        data["invoices"] = [i for i in data["invoices"] if i["studentId"] in mine]
        data["issues"] = [i for i in data["issues"] if i["studentId"] in mine]
        for t in data["teachers"]:
            t["phone"] = ""
    ids = {s["id"] for s in data["students"]}
    data["marks"] = {k: v for k, v in data["marks"].items() if int(k.split("|")[1]) in ids}
    ok = NOTICE_AUDIENCE.get(role)
    if ok:
        data["notices"] = [n for n in data["notices"] if n["audience"] in ok]
    return data


# ---- attendance
@action("attendance_save", write=True)
def attendance_save():
    u = need_role("admin", "teacher")
    b = body()
    sec_id, day = str(b.get("sec_id", "")), str(b.get("day") or today())
    method = "face" if b.get("method") == "face" else "manual"
    if not can_manage(u, sec_id):
        raise ApiError("You can only mark attendance for your own sections.", 403)
    if not val("SELECT COUNT(*) n FROM school_days WHERE day = %s", (day,)):
        raise ApiError("That date is not a school day.")
    valid = {r["id"] for r in q("SELECT id FROM students WHERE sec_id = %s AND status = 'Active'", (sec_id,))}
    present = absent = 0
    con = db()
    con.begin()
    try:
        with con.cursor() as c:
            for sid, st in (b.get("marks") or {}).items():
                sid = int(sid)
                if sid not in valid or st not in ("P", "A", "L", "T"):
                    continue
                c.execute("INSERT INTO attendance (student_id, day, status, method) VALUES (%s,%s,%s,%s) "
                          "ON DUPLICATE KEY UPDATE status = VALUES(status), method = VALUES(method)", (sid, day, st, method))
                if st == "A":
                    absent += 1
                elif st in ("P", "T"):
                    present += 1
            c.execute("INSERT INTO attendance_log (sec_id, day, method, marked_by, present, absent) VALUES (%s,%s,%s,%s,%s,%s) "
                      "ON DUPLICATE KEY UPDATE method = VALUES(method), marked_by = VALUES(marked_by), present = VALUES(present), "
                      "absent = VALUES(absent), submitted_at = NOW()", (sec_id, day, method, u["id"], present, absent))
        con.commit()
    except Exception:
        con.rollback()
        raise
    return dict(present=present, absent=absent, time=datetime.now().strftime("%I:%M %p").lstrip("0"))


@action("attendance_face_save", write=True)
def attendance_face_save():
    """The face captured on the day a student was marked present by photo. Shown on that date in their calendar."""
    u = need_role("admin", "teacher")
    sid = int(request.form.get("student_id", 0))
    stu = q1("SELECT id, sec_id, adm_no FROM students WHERE id = %s", (sid,))
    if not stu or not can_manage(u, stu["sec_id"]):
        raise ApiError("Not your section.", 403)
    day = today()
    if (val("SELECT status FROM attendance WHERE student_id = %s AND day = %s", (sid, day)) or "") not in ("P", "T"):
        raise ApiError("The student is not marked present today.")
    if "image" not in request.files:
        raise ApiError("No image received.")
    old = q1("SELECT photo FROM attendance_faces WHERE student_id = %s AND day = %s", (sid, day))
    path = save_image(request.files["image"], "dayfaces", stu["adm_no"])
    run("INSERT INTO attendance_faces (student_id, day, photo) VALUES (%s,%s,%s) ON DUPLICATE KEY UPDATE photo = VALUES(photo)", (sid, day, path))
    if old:
        remove_upload(old["photo"])
    return dict(photo=path)


@action("attendance_photo", write=True)
def attendance_photo():
    u = need_role("admin", "teacher")
    sec_id = request.form.get("sec_id", "")
    if not can_manage(u, sec_id):
        raise ApiError("You can only upload photos for your own sections.", 403)
    if "image" not in request.files:
        raise ApiError("No image received.")
    path = save_image(request.files["image"], "attendance", sec_id)
    run("INSERT INTO attendance_photos (sec_id, day, file, faces, recognized, uploaded_by) VALUES (%s,%s,%s,%s,%s,%s)",
        (sec_id, today(), path, int(request.form.get("faces", 0)), int(request.form.get("recognized", 0)), u["id"]))
    return dict(file=path)


# ---- face data
@action("face_list")
def face_list():
    u = need_role("admin", "teacher")
    sec_id = request.args.get("sec_id", "")
    if not can_manage(u, sec_id):
        raise ApiError("Not your section.", 403)
    rows = q("SELECT f.student_id, f.descriptor FROM student_faces f JOIN students s ON s.id = f.student_id WHERE s.sec_id = %s", (sec_id,))
    return dict(faces=[dict(studentId=r["student_id"], descriptor=json.loads(r["descriptor"])) for r in rows])


@action("face_enroll", write=True)
def face_enroll():
    u = need_role("admin", "teacher")
    sid = int(request.form.get("student_id", 0))
    stu = q1("SELECT id, sec_id, adm_no FROM students WHERE id = %s", (sid,))
    if not stu:
        raise ApiError("Student not found.", 404)
    if not can_manage(u, stu["sec_id"]):
        raise ApiError("Not your section.", 403)
    try:
        desc = [round(float(v), 6) for v in json.loads(request.form.get("descriptor", ""))]
    except (ValueError, TypeError):
        desc = []
    if len(desc) != 128:
        raise ApiError("Face data is invalid. Try a clearer photo.")
    path = save_image(request.files["image"], "faces", stu["adm_no"]) if "image" in request.files else None
    # keep at most 5 samples per student; the oldest are replaced
    for old in q("SELECT id, photo FROM student_faces WHERE student_id = %s ORDER BY id DESC LIMIT 100 OFFSET 4", (sid,)):
        run("DELETE FROM student_faces WHERE id = %s", (old["id"],))
        remove_upload(old["photo"])
    run("INSERT INTO student_faces (student_id, descriptor, photo) VALUES (%s,%s,%s)", (sid, json.dumps(desc), path))
    if path:
        run("UPDATE students SET photo = %s WHERE id = %s", (path, sid))
    return dict(faces=val("SELECT COUNT(*) n FROM student_faces WHERE student_id = %s", (sid,)), photo=path)


@action("face_delete", write=True)
def face_delete():
    u = need_role("admin", "teacher")
    sid = int(body().get("student_id", 0))
    sec = val("SELECT sec_id FROM students WHERE id = %s", (sid,))
    if not sec:
        raise ApiError("Student not found.", 404)
    if not can_manage(u, sec):
        raise ApiError("Not your section.", 403)
    for r in q("SELECT photo FROM student_faces WHERE student_id = %s", (sid,)):
        remove_upload(r["photo"])
    run("DELETE FROM student_faces WHERE student_id = %s", (sid,))
    run("UPDATE students SET photo = NULL WHERE id = %s", (sid,))
    return {}


# ---- students
@action("student_add", write=True)
def student_add():
    need_role("admin")
    b = body()
    first, last = str(b.get("first", "")).strip(), str(b.get("last", "")).strip()
    grade, sec_name = int(b.get("grade") or 0), "B" if b.get("sec") == "B" else "A"
    phone, dob = str(b.get("phone", "")), str(b.get("dob", ""))
    if not re.fullmatch(r"[A-Za-z ]{2,}", first) or not re.fullmatch(r"[A-Za-z ]{2,}", last):
        raise ApiError("Enter a valid first and last name.")
    if not 1 <= grade <= 10:
        raise ApiError("Pick a grade from 1 to 10.")
    m = re.fullmatch(r"(03\d{2})-?(\d{7})", phone)
    if not m:
        raise ApiError("Mobile number format is 0300-1234567.")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", dob):
        raise ApiError("Pick the date of birth.")
    phone = f"{m.group(1)}-{m.group(2)}"
    sec_id, father = f"{grade}{sec_name}", str(b.get("father", "")).strip()
    con = db()
    con.begin()
    try:
        with con.cursor() as c:
            c.execute("SELECT COALESCE(MAX(id),0) + 1 n FROM students")
            adm_no = f"EM-2026-{100 + c.fetchone()['n']:04d}"
            c.execute("SELECT COALESCE(MAX(roll),0) + 1 n FROM students WHERE sec_id = %s", (sec_id,))
            roll = c.fetchone()["n"]
            c.execute("INSERT INTO students (adm_no, name, gender, grade, section, sec_id, roll, dob, father, phone, cnic, address, color, status) "
                      "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'Active')",
                      (adm_no, f"{first} {last}", "F" if b.get("gender") == "F" else "M", grade, sec_name, sec_id, roll, dob, father,
                       phone, str(b.get("cnic", "")).strip(), str(b.get("address", "")).strip(), "#0E8C93"))
            sid = c.lastrowid
            h = hash_password("demo1234")
            c.execute("INSERT INTO users (role, username, password_hash, name, ref_id) VALUES ('student',%s,%s,%s,%s)", (adm_no.lower(), h, f"{first} {last}", sid))
            c.execute("INSERT IGNORE INTO users (role, username, password_hash, name, ref_id) VALUES ('parent',%s,%s,%s,%s)", (phone, h, father, sid))
            c.execute("SELECT DISTINCT month FROM invoices")
            for r in c.fetchall():
                mon = r["month"]
                c.execute("INSERT INTO invoices (challan, student_id, month, amount, paid, status, due) VALUES (%s,%s,%s,%s,0,'Unpaid',%s)",
                          (f"CH-{mon[:3].upper()}-{sid:04d}", sid, mon, fee_for(grade), f"10 {mon.split()[0]} 2026"))
        con.commit()
    except Exception:
        con.rollback()
        raise
    return dict(id=sid, admNo=adm_no, roll=roll)


# ---- fees
@action("payment_record", write=True)
def payment_record():
    need_role("admin")
    b = body()
    inv = q1("SELECT * FROM invoices WHERE id = %s", (int(b.get("invoice_id") or 0),))
    if not inv:
        raise ApiError("Challan not found.", 404)
    amt, bal = int(float(b.get("amount") or 0)), inv["amount"] - inv["paid"]
    if amt <= 0 or amt > bal:
        raise ApiError(f"Enter an amount between 1 and {bal}.")
    paid = inv["paid"] + amt
    status = "Paid" if paid >= inv["amount"] else "Partial"
    receipt = f"RC-{53000 + val('SELECT COUNT(*) n FROM invoices WHERE receipt <> %s', ('',))}"
    paid_on = nice_day(today(), "%d %b")
    run("UPDATE invoices SET paid=%s, status=%s, paid_on=%s, receipt=%s, method=%s, note=%s WHERE id=%s",
        (paid, status, paid_on, receipt, str(b.get("method", ""))[:40], str(b.get("note", ""))[:160], inv["id"]))
    return dict(paid=paid, status=status, receipt=receipt, paidOn=paid_on)


@action("challans_generate", write=True)
def challans_generate():
    need_role("admin")
    month = "Nov 2026"
    if val("SELECT COUNT(*) n FROM invoices WHERE month = %s", (month,)):
        raise ApiError(f"{month} challans were already generated.")
    n = 0
    for s in q("SELECT id, grade FROM students WHERE status = 'Active'"):
        run("INSERT INTO invoices (challan, student_id, month, amount, paid, status, due) VALUES (%s,%s,%s,%s,0,'Unpaid','10 Nov 2026')",
            (f"CH-NOV-{s['id']:04d}", s["id"], month, fee_for(s["grade"])))
        n += 1
    return dict(count=n)


# ---- notices / exams / library
@action("notice_add", write=True)
def notice_add():
    need_role("admin", "headmaster")
    b = body()
    title, text = str(b.get("title", "")).strip(), str(b.get("body", "")).strip()
    if not title or not text:
        raise ApiError("Add a title and a message.")
    aud = b.get("audience") if b.get("audience") in ("Everyone", "Parents", "Students", "Teachers") else "Everyone"
    on = nice_day(today(), "%d %b %Y")
    nid = run("INSERT INTO notices (title, body, audience, by_name, on_label, urgent) VALUES (%s,%s,%s,'Admin Office',%s,%s)",
              (title, text, aud, on, 1 if b.get("urgent") else 0))
    return dict(id=nid, on=on)


@action("marks_save", write=True)
def marks_save():
    u = need_role("admin", "teacher")
    b = body()
    exam = q1("SELECT * FROM exams WHERE id = %s", (int(b.get("exam_id") or 0),))
    if not exam:
        raise ApiError("Exam not found.", 404)
    sec_id, subject = str(b.get("sec_id", "")), str(b.get("subject", ""))
    if not can_manage(u, sec_id):
        raise ApiError("Not your section.", 403)
    if u["role"] == "teacher" and (sec_id, subject) not in teaching(u["ref_id"]):
        raise ApiError("You do not teach this subject in this section.", 403)
    valid = {r["id"] for r in q("SELECT id FROM students WHERE sec_id = %s", (sec_id,))}
    rows = []
    for sid, v in (b.get("marks") or {}).items():
        if int(sid) not in valid:
            continue
        if v in ("", None):
            rows.append((exam["id"], int(sid), subject, None))
            continue
        try:
            num = float(v)
        except ValueError:
            num = -1
        if not 0 <= num <= exam["total"]:
            raise ApiError(f"Marks must be 0 to {exam['total']}.")
        rows.append((exam["id"], int(sid), subject, round(num, 1)))
    for r in rows:
        run("INSERT INTO marks (exam_id, student_id, subject, obtained) VALUES (%s,%s,%s,%s) ON DUPLICATE KEY UPDATE obtained = VALUES(obtained)", r)
    return dict(saved=sum(1 for r in rows if r[3] is not None))


@action("exam_publish", write=True)
def exam_publish():
    need_role("headmaster")
    run("UPDATE exams SET published = 1 WHERE id = %s", (int(body().get("exam_id") or 0),))
    return {}


@action("book_issue", write=True)
def book_issue():
    need_role("admin")
    b = body()
    book = q1("SELECT * FROM books WHERE id = %s", (int(b.get("book_id") or 0),))
    if not book:
        raise ApiError("Book not found.", 404)
    if book["out_count"] >= book["total"]:
        raise ApiError("All copies are already issued.")
    stu = q1("SELECT id, name FROM students WHERE LOWER(adm_no) = LOWER(%s)", (str(b.get("adm_no", "")).strip(),))
    if not stu:
        raise ApiError("No student with that admission number.", 404)
    t = today()
    due = datetime.strptime(t, "%Y-%m-%d").date() + timedelta(days=14)
    iid = run("INSERT INTO book_issues (book_id, student_id, issued_on, due_on) VALUES (%s,%s,%s,%s)", (book["id"], stu["id"], t, due))
    run("UPDATE books SET out_count = out_count + 1 WHERE id = %s", (book["id"],))
    return dict(student=stu["name"], due=nice_day(due.isoformat(), "%d %b"),
                issue=dict(id=iid, bookId=book["id"], studentId=stu["id"], issuedOn=t, dueOn=due.isoformat()))


# ---------------------------------------------------------------- LMS (assignments, materials, head master role)
LMS_DDL = [
    """CREATE TABLE IF NOT EXISTS teacher_subjects (
      teacher_id INT NOT NULL, sec_id VARCHAR(4) NOT NULL, subject VARCHAR(60) NOT NULL,
      PRIMARY KEY (teacher_id, sec_id, subject)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
    """CREATE TABLE IF NOT EXISTS teacher_attendance (
      teacher_id INT NOT NULL, day DATE NOT NULL, status CHAR(1) NOT NULL,
      PRIMARY KEY (teacher_id, day)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
    """CREATE TABLE IF NOT EXISTS attendance_faces (
      student_id INT NOT NULL, day DATE NOT NULL, photo VARCHAR(160) NOT NULL,
      PRIMARY KEY (student_id, day)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
    """CREATE TABLE IF NOT EXISTS salary_payments (
      teacher_id INT NOT NULL, month VARCHAR(12) NOT NULL, amount INT NOT NULL, paid_on DATE NOT NULL,
      PRIMARY KEY (teacher_id, month)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
    "ALTER TABLE users MODIFY role ENUM('admin','headmaster','teacher','student','parent') NOT NULL",
    """CREATE TABLE IF NOT EXISTS assignments (
      id INT PRIMARY KEY AUTO_INCREMENT, sec_id VARCHAR(4) NOT NULL, subject VARCHAR(60) NOT NULL, teacher_id INT NOT NULL,
      kind ENUM('assignment','material') NOT NULL DEFAULT 'assignment', title VARCHAR(160) NOT NULL, instructions TEXT NULL,
      link VARCHAR(300) NULL, posted_on DATE NOT NULL, due_on DATE NULL, max_marks INT NULL,
      KEY (sec_id), KEY (teacher_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
    """CREATE TABLE IF NOT EXISTS submissions (
      id INT PRIMARY KEY AUTO_INCREMENT, assignment_id INT NOT NULL, student_id INT NOT NULL, answer TEXT NULL, link VARCHAR(300) NULL,
      submitted_on DATE NOT NULL, marks DECIMAL(5,1) NULL, feedback VARCHAR(400) NULL, graded_on DATE NULL,
      UNIQUE KEY (assignment_id, student_id), KEY (student_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
]
LMS_TITLES = {
    "Mathematics": ["Practice sheet: exercise set", "Word problems worksheet", "Chapter revision questions"],
    "English": ["Short essay writing", "Comprehension passage", "Grammar worksheet"],
    "Urdu": ["Mazmoon likhain", "Qawaid ki mashq", "Nazm ki tashreeh"],
    "Science": ["Diagram and labelling", "Experiment write-up", "Chapter questions"],
    "General Science": ["Diagram and labelling", "Observation notes", "Chapter questions"],
    "Physics": ["Numericals set", "Concept questions", "Lab report"],
    "Chemistry": ["Equation balancing", "Lab report", "Chapter questions"],
    "Biology": ["Diagram practice", "Short answers", "Lab observations"],
}


def ensure_lms():
    """Idempotent: adds the head master role, LMS tables and some starter content."""
    import random
    con = connect()
    try:
        with con.cursor() as c:
            for ddl in LMS_DDL:
                try:
                    c.execute(ddl)
                except pymysql.MySQLError as e:
                    if "ALTER" not in ddl:
                        raise
                    app.logger.warning("users.role alter skipped: %s", e)
            for col, ddl in (("file_path", "ALTER TABLE submissions ADD COLUMN file_path VARCHAR(200) NULL"),
                             ("file_name", "ALTER TABLE submissions ADD COLUMN file_name VARCHAR(160) NULL"),
                             ("file_size", "ALTER TABLE submissions ADD COLUMN file_size INT NULL")):
                c.execute("SELECT COUNT(*) n FROM information_schema.columns WHERE table_schema = %s AND table_name = 'submissions' AND column_name = %s", (DB_NAME, col))
                if c.fetchone()["n"] == 0:
                    c.execute(ddl)
            c.execute("SELECT COUNT(*) n FROM users WHERE role='headmaster'")
            if c.fetchone()["n"] == 0:
                c.execute("SELECT password_hash FROM users WHERE role='admin' LIMIT 1")
                row = c.fetchone()
                if row:
                    c.execute("INSERT INTO users (role, username, password_hash, name) VALUES ('headmaster', %s, %s, %s)",
                              ("headmaster@iqramodel.edu.pk", row["password_hash"], "Mrs. Saima Qureshi"))
            _staff_setup(c)
            _simple_logins(c)
            c.execute("SELECT COUNT(*) n FROM assignments")
            if c.fetchone()["n"] == 0:
                _seed_lms(c, random.Random(7))
    finally:
        con.close()


def _staff_setup(c):
    """Teacher attendance and pay: staff type (Permanent / Visiting) and the amount that is divided per day."""
    import random
    c.execute("SELECT COUNT(*) n FROM information_schema.columns WHERE table_schema = %s AND table_name = 'teachers' AND column_name = 'staff_type'", (DB_NAME,))
    if c.fetchone()["n"] == 0:
        c.execute("ALTER TABLE teachers ADD COLUMN staff_type ENUM('Permanent','Visiting') NOT NULL DEFAULT 'Permanent', ADD COLUMN pay INT NOT NULL DEFAULT 0")
        c.execute("SELECT id, joined FROM teachers ORDER BY id")
        for r in c.fetchall():
            visiting = r["id"] % 6 == 0
            pay = 3000 if visiting else 45000 + (2026 - r["joined"]) * 2500
            c.execute("UPDATE teachers SET staff_type = %s, pay = %s WHERE id = %s", ("Visiting" if visiting else "Permanent", pay, r["id"]))
    c.execute("SELECT COUNT(*) n FROM information_schema.columns WHERE table_schema = %s AND table_name = 'teachers' AND column_name = 'photo'", (DB_NAME,))
    if c.fetchone()["n"] == 0:
        c.execute("ALTER TABLE teachers ADD COLUMN photo VARCHAR(160) NULL")
    c.execute("SELECT COUNT(*) n FROM teacher_attendance")
    if c.fetchone()["n"] == 0:
        rnd = random.Random(11)
        c.execute("SELECT v FROM settings WHERE k = 'today'")
        t = c.fetchone()["v"]
        c.execute("SELECT id, staff_type FROM teachers")
        ts = c.fetchall()
        c.execute("SELECT day FROM school_days WHERE day < %s ORDER BY day", (t,))
        for d in c.fetchall():
            for tr in ts:
                x = rnd.random()
                if tr["staff_type"] == "Visiting" and rnd.random() < 0.35:
                    continue  # visiting staff only come on some days
                st = "P" if x < .90 else "T" if x < .94 else "L" if x < .97 else "A"
                c.execute("INSERT INTO teacher_attendance (teacher_id, day, status) VALUES (%s,%s,%s)", (tr["id"], d["day"], st))
        # visiting staff who did not come on a day count as absent (they are only paid for days they attend)
        c.execute("""INSERT IGNORE INTO teacher_attendance (teacher_id, day, status)
                     SELECT t.id, d.day, 'A' FROM teachers t JOIN school_days d ON d.day < %s WHERE t.staff_type = 'Visiting'""", (t,))


def _simple_logins(c):
    """Easy demo accounts: user name admin / headmaster / teacher / student / parent, password 1234."""
    c.execute("SELECT id FROM teachers WHERE name='Kamran Haider'")
    t = c.fetchone()
    c.execute("SELECT id FROM students WHERE sec_id='9A' AND roll=3")
    st = c.fetchone()
    h = hash_password("1234")
    rows = [("admin", "admin", "School Office", None), ("headmaster", "headmaster", "Mrs. Saima Qureshi", None),
            ("teacher", "teacher", "Kamran Haider", t and t["id"]), ("student", "student", "Demo Student", st and st["id"]),
            ("parent", "parent", "Parent", st and st["id"])]
    c.execute("SELECT father FROM students WHERE id=%s", (st["id"],)) if st else None
    fa = (c.fetchone() or {}).get("father") if st else None
    for role, user, name, ref in rows:
        if role == "parent" and fa:
            name = fa
        if role in ("teacher", "student", "parent") and not ref:
            continue
        c.execute("INSERT INTO users (role, username, password_hash, name, ref_id) VALUES (%s,%s,%s,%s,%s) "
                  "ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), ref_id = VALUES(ref_id)", (role, user, h, name, ref))


def _seed_lms(c, rnd):
    c.execute("SELECT v FROM settings WHERE k='today'")
    t = datetime.strptime(c.fetchone()["v"], "%Y-%m-%d").date()
    c.execute("SELECT DISTINCT sec_id, subject, teacher_id FROM timetable WHERE kind='class' AND teacher_id IS NOT NULL ORDER BY sec_id, subject")
    by_sec = {}
    for r in c.fetchall():
        by_sec.setdefault(r["sec_id"], []).append(r)
    c.execute("SELECT id, sec_id, ability FROM students WHERE status='Active'")
    studs = {}
    for r in c.fetchall():
        studs.setdefault(r["sec_id"], []).append(r)
    for sec, subs in by_sec.items():
        for k, s in enumerate(subs):
            titles = LMS_TITLES.get(s["subject"], ["Chapter exercise", "Revision worksheet", "Practice questions"])
            c.execute("INSERT INTO assignments (sec_id, subject, teacher_id, kind, title, instructions, link, posted_on) VALUES (%s,%s,%s,'material',%s,%s,%s,%s)",
                      (sec, s["subject"], s["teacher_id"], f"{s['subject']} notes: unit overview",
                       "Read the notes before the next class and bring your questions.", "https://www.khanacademy.org/", t - timedelta(days=20 + k % 5)))
            for n, (due_off, past) in enumerate(((-6 - k % 5, True), (4 + k % 5 * 2, False))[:2 if k < 3 else 1 + k % 2]):
                due = t + timedelta(days=due_off)
                c.execute("INSERT INTO assignments (sec_id, subject, teacher_id, kind, title, instructions, posted_on, due_on, max_marks) VALUES (%s,%s,%s,'assignment',%s,%s,%s,%s,%s)",
                          (sec, s["subject"], s["teacher_id"], titles[(k + n) % len(titles)],
                           "Complete neatly in your copy and submit your answer or a photo link. Marks are given for method as well as the final answer.",
                           due - timedelta(days=9), due, 10 if n == 0 else 20))
                aid = c.lastrowid
                if not past:
                    for st in studs.get(sec, []):
                        if rnd.random() < 0.18:
                            c.execute("INSERT INTO submissions (assignment_id, student_id, answer, submitted_on) VALUES (%s,%s,%s,%s)",
                                      (aid, st["id"], "Done, please check my work.", t - timedelta(days=rnd.randint(0, 2))))
                    continue
                for st in studs.get(sec, []):
                    if rnd.random() > 0.88:
                        continue
                    on = due - timedelta(days=rnd.randint(0, 5) - (2 if rnd.random() < .08 else 0))
                    marks = fb = gon = None
                    if rnd.random() < 0.72:
                        ab = float(st["ability"] or .7)
                        marks = round(min(10, max(2, ab * 10 + rnd.uniform(-1.6, 1.4))) * 2) / 2
                        fb = rnd.choice(["Good effort.", "Neat work. Keep it up.", "Check the method in Q3.", "Needs more detail.", "Excellent."])
                        gon = min(t, on + timedelta(days=rnd.randint(1, 3)))
                    c.execute("INSERT INTO submissions (assignment_id, student_id, answer, submitted_on, marks, feedback, graded_on) VALUES (%s,%s,%s,%s,%s,%s,%s)",
                              (aid, st["id"], "Solved in my copy.", on, marks, fb, gon))


def lms_payload(u):
    """Assignments and submissions this user is allowed to see."""
    role = u["role"]
    where, args = "", ()
    if role == "teacher":
        where, args = "WHERE a.teacher_id = %s", (u["ref_id"],)
    elif role == "student":
        sec = val("SELECT sec_id FROM students WHERE id = %s", (u["ref_id"],))
        where, args = "WHERE a.sec_id = %s", (sec,)
    elif role == "parent":
        secs = [r["sec_id"] for r in q("SELECT sec_id FROM students WHERE phone = %s", (guardian_phone(u),))] or [""]
        where, args = f"WHERE a.sec_id IN ({','.join(['%s'] * len(secs))})", tuple(secs)
    rows = q(f"SELECT a.* FROM assignments a {where} ORDER BY a.due_on IS NULL, a.due_on DESC, a.id DESC", args)
    ids = [r["id"] for r in rows]
    subs = []
    if ids:
        sql = f"SELECT * FROM submissions WHERE assignment_id IN ({','.join(['%s'] * len(ids))})"
        sargs = tuple(ids)
        if role == "student":
            sql += " AND student_id = %s"
            sargs += (u["ref_id"],)
        elif role == "parent":
            kids = [r["id"] for r in q("SELECT id FROM students WHERE phone = %s", (guardian_phone(u),))] or [0]
            sql += f" AND student_id IN ({','.join(['%s'] * len(kids))})"
            sargs += tuple(kids)
        subs = q(sql, sargs)
    return dict(
        assignments=[dict(id=r["id"], secId=r["sec_id"], subject=r["subject"], teacherId=r["teacher_id"], kind=r["kind"], title=r["title"],
                          instr=r["instructions"] or "", link=r["link"] or "", posted=str(r["posted_on"]),
                          due=str(r["due_on"]) if r["due_on"] else "", max=r["max_marks"]) for r in rows],
        submissions=[dict(id=s["id"], aid=s["assignment_id"], sid=s["student_id"], answer=s["answer"] or "", link=s["link"] or "",
                          on=str(s["submitted_on"]), marks=None if s["marks"] is None else float(s["marks"]),
                          feedback=s["feedback"] or "", gradedOn=str(s["graded_on"]) if s["graded_on"] else "",
                          fileName=s["file_name"] or "" if s["file_path"] else "", fileSize=s["file_size"] or 0 if s["file_path"] else 0) for s in subs])


def own_assignment(u, aid):
    a = q1("SELECT * FROM assignments WHERE id = %s", (aid,))
    if not a:
        raise ApiError("Assignment not found.", 404)
    if u["role"] != "teacher" or a["teacher_id"] != u["ref_id"]:
        raise ApiError("This is not your assignment.", 403)
    return a


@action("lms_post", write=True)
def lms_post():
    u = need_role("teacher")
    b = body()
    sec_id = str(b.get("sec_id", ""))
    if sec_id not in teacher_sections(u["ref_id"]):
        raise ApiError("You do not teach this section.", 403)
    kind = "material" if b.get("kind") == "material" else "assignment"
    title, instr, link = str(b.get("title", "")).strip(), str(b.get("instr", "")).strip(), str(b.get("link", "")).strip()
    if len(title) < 3 or len(title) > 160:
        raise ApiError("Give the title (3 to 160 letters).")
    if link and not re.match(r"https?://", link):
        raise ApiError("The link must start with http:// or https://")
    subject = str(b.get("subject", "")).strip()
    mine = sorted(sb for sc, sb in teaching(u["ref_id"]) if sc == sec_id)
    if not subject:
        subject = mine[0]
    if subject not in mine:
        raise ApiError("You do not teach this subject in this section.", 403)
    t = today()
    due, mx = None, None
    if kind == "assignment":
        due = str(b.get("due", ""))
        try:
            dd = datetime.strptime(due, "%Y-%m-%d").date()
        except ValueError:
            raise ApiError("Pick a due date.")
        if dd < datetime.strptime(t, "%Y-%m-%d").date():
            raise ApiError("The due date cannot be in the past.")
        mx = int(b.get("max") or 10)
        if not 1 <= mx <= 100:
            raise ApiError("Maximum marks must be 1 to 100.")
    nid = run("INSERT INTO assignments (sec_id, subject, teacher_id, kind, title, instructions, link, posted_on, due_on, max_marks) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
              (sec_id, subject, u["ref_id"], kind, title, instr, link or None, t, due, mx))
    return dict(item=dict(id=nid, secId=sec_id, subject=subject, teacherId=u["ref_id"], kind=kind, title=title, instr=instr, link=link,
                          posted=t, due=due or "", max=mx))


@action("teacher_add", write=True)
def teacher_add():
    need_role("admin", "headmaster")
    b = request.form
    name = b.get("name", "").strip()
    subject = b.get("subject", "").strip()
    kind = "Visiting" if b.get("type") == "Visiting" else "Permanent"
    if len(name) < 3:
        raise ApiError("Enter the teacher's full name.")
    if not subject:
        raise ApiError("Pick a subject.")
    try:
        pay = int(float(b.get("pay") or 0))
    except ValueError:
        raise ApiError("Enter the amount as a number.")
    if not 1 <= pay <= 1000000:
        raise ApiError("Enter the salary (Permanent) or the rate per day (Visiting), 1 to 1,000,000.")
    phone = b.get("phone", "").strip()[:20]
    qual = b.get("qual", "").strip()[:80] or "—"
    gender = "F" if b.get("gender") == "F" else "M"
    photo = save_image(request.files["image"], "teachers", "T") if "image" in request.files and request.files["image"].filename else None
    colors = ["#1F6F54", "#2F5FBF", "#B4457A", "#6B58C8", "#0E8C93", "#B8730A", "#6E7F25", "#C0452F"]
    con = db()
    con.begin()
    try:
        with con.cursor() as c:
            c.execute("SELECT COALESCE(MAX(id),0) + 1 n FROM teachers")
            nid = c.fetchone()["n"]
            emp = f"EMP-{1000 + nid * 7}"
            c.execute("SELECT COUNT(*) n FROM teachers WHERE emp_no = %s", (emp,))
            if c.fetchone()["n"]:
                emp = f"EMP-{2000 + nid}"
            c.execute("INSERT INTO teachers (emp_no, name, subject, gender, qual, phone, joined, color, staff_type, pay, photo) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                      (emp, name, subject, gender, qual, phone, 2026, colors[nid % len(colors)], kind, pay, photo))
            tid = c.lastrowid
            user = emp.lower()
            c.execute("INSERT INTO users (role, username, password_hash, name, ref_id) VALUES ('teacher',%s,%s,%s,%s)", (user, hash_password("1234"), name, tid))
        con.commit()
    except Exception:
        con.rollback()
        remove_upload(photo)
        raise
    return dict(id=tid, empNo=emp, name=name, subject=subject, gender=gender, qual=qual, phone=phone, joined=2026,
                color=colors[nid % len(colors)], photo=photo, type=kind, pay=pay, username=user)


@action("teacher_subject", write=True)
def teacher_subject():
    need_role("admin", "headmaster")
    b = body()
    tid, sec_id, subject = int(b.get("teacher_id") or 0), str(b.get("sec_id", "")), str(b.get("subject", "")).strip()
    if not q1("SELECT id FROM teachers WHERE id = %s", (tid,)) or not q1("SELECT id FROM sections WHERE id = %s", (sec_id,)):
        raise ApiError("Teacher or section not found.", 404)
    if not subject:
        raise ApiError("Pick a subject.")
    if b.get("remove"):
        if val("SELECT COUNT(*) n FROM timetable WHERE teacher_id = %s AND sec_id = %s AND subject = %s AND kind = 'class'", (tid, sec_id, subject)):
            raise ApiError("This subject is in the timetable, so it cannot be removed here.")
        run("DELETE FROM teacher_subjects WHERE teacher_id = %s AND sec_id = %s AND subject = %s", (tid, sec_id, subject))
    else:
        run("INSERT IGNORE INTO teacher_subjects (teacher_id, sec_id, subject) VALUES (%s,%s,%s)", (tid, sec_id, subject))
    return {}


@action("staff_att_save", write=True)
def staff_att_save():
    need_role("admin")
    b = body()
    day = str(b.get("day", ""))
    if not val("SELECT COUNT(*) n FROM school_days WHERE day = %s", (day,)) or day > today():
        raise ApiError("Pick a school day that has already started.")
    n = 0
    for tid, st in (b.get("marks") or {}).items():
        if st not in ("P", "A", "L", "T") or not q1("SELECT id FROM teachers WHERE id = %s", (int(tid),)):
            continue
        run("INSERT INTO teacher_attendance (teacher_id, day, status) VALUES (%s,%s,%s) ON DUPLICATE KEY UPDATE status = VALUES(status)", (int(tid), day, st))
        n += 1
    return dict(saved=n)


@action("staff_pay_set", write=True)
def staff_pay_set():
    need_role("admin")
    b = body()
    tid, kind = int(b.get("teacher_id") or 0), "Visiting" if b.get("type") == "Visiting" else "Permanent"
    try:
        pay = int(float(b.get("pay")))
    except (TypeError, ValueError):
        raise ApiError("Enter the amount as a number.")
    if not 1 <= pay <= 1000000:
        raise ApiError("The amount must be between 1 and 1,000,000.")
    if not q1("SELECT id FROM teachers WHERE id = %s", (tid,)):
        raise ApiError("Teacher not found.", 404)
    run("UPDATE teachers SET staff_type = %s, pay = %s WHERE id = %s", (kind, pay, tid))
    return dict(type=kind, pay=pay)


@action("salary_pay", write=True)
def salary_pay():
    need_role("admin")
    b = body()
    tid, month = int(b.get("teacher_id") or 0), str(b.get("month", ""))
    if val("SELECT COUNT(*) n FROM salary_payments WHERE teacher_id = %s AND month = %s", (tid, month)):
        raise ApiError("This salary is already marked as paid.")
    amount = payroll_calc(tid, month)
    run("INSERT INTO salary_payments (teacher_id, month, amount, paid_on) VALUES (%s,%s,%s,%s)", (tid, month, amount, today()))
    return dict(amount=amount, on=today())


@action("lms_delete", write=True)
def lms_delete():
    u = need_login()
    aid = int(body().get("id") or 0)
    own_assignment(u, aid)
    for r in q("SELECT file_path FROM submissions WHERE assignment_id = %s AND file_path IS NOT NULL", (aid,)):
        remove_private(r["file_path"])
    run("DELETE FROM submissions WHERE assignment_id = %s", (aid,))
    run("DELETE FROM assignments WHERE id = %s", (aid,))
    return {}


@action("lms_submit", write=True)
def lms_submit():
    u = need_role("student")
    b = body()
    a = q1("SELECT a.*, s.sec_id AS ssec FROM assignments a JOIN students s ON s.id = %s WHERE a.id = %s", (u["ref_id"], int(b.get("id") or 0)))
    if not a or a["sec_id"] != a["ssec"] or a["kind"] != "assignment":
        raise ApiError("Assignment not found.", 404)
    answer, link = str(b.get("answer", "")).strip(), str(b.get("link", "")).strip()
    if len(answer) > 4000:
        raise ApiError("The answer is too long (4000 letters at most).")
    if link and not re.match(r"https?://", link):
        raise ApiError("The link must start with http:// or https://")
    old = q1("SELECT * FROM submissions WHERE assignment_id = %s AND student_id = %s", (a["id"], u["ref_id"]))
    if old and old["marks"] is not None:
        raise ApiError("This work is already graded, so it can no longer be changed.")
    # an uploaded file (Word is the expected format; PDF and photos are accepted too)
    up = request.files.get("file")
    data = ext = None
    if up and up.filename:
        data = up.read(MAX_SUBMIT + 1)
        if not data:
            raise ApiError("The file is empty.")
        if len(data) > MAX_SUBMIT:
            raise ApiError("The file is larger than 10 MB.")
        ext = sniff_submission(data, up.filename)
        if not ext:
            raise ApiError("Please upload a Word document (.docx or .doc). A PDF or a JPG/PNG photo also works.")
    drop = data is None and str(b.get("remove_file", "")) in ("1", "true")
    keeps = bool(old and old["file_path"] and not drop)
    if not answer and not link and not keeps and data is None:
        raise ApiError("Upload your work, write your answer or paste a link.")
    path = fname = fsize = None
    if data is not None:
        os.makedirs(SUBMIT_DIR, exist_ok=True)
        stored = f"{a['id']}_{u['ref_id']}_{datetime.now():%Y%m%d%H%M%S}_{secrets.token_hex(3)}.{ext}"
        with open(os.path.join(SUBMIT_DIR, stored), "wb") as f:
            f.write(data)
        path, fname, fsize = f"submissions/{stored}", clean_name(up.filename, ext), len(data)
    t = today()
    if old:
        sets, args = "answer = %s, link = %s, submitted_on = %s", [answer, link or None, t]
        if data is not None or drop:
            sets += ", file_path = %s, file_name = %s, file_size = %s"
            args += [path, fname, fsize]
        run(f"UPDATE submissions SET {sets} WHERE id = %s", (*args, old["id"]))
        sid = old["id"]
        if (data is not None or drop) and old["file_path"]:
            remove_private(old["file_path"])
        if data is None:
            fname, fsize = (None, None) if drop else (old["file_name"], old["file_size"])
    else:
        sid = run("INSERT INTO submissions (assignment_id, student_id, answer, link, submitted_on, file_path, file_name, file_size) VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                  (a["id"], u["ref_id"], answer, link or None, t, path, fname, fsize))
    return dict(sub=dict(id=sid, aid=a["id"], sid=u["ref_id"], answer=answer, link=link, on=t, marks=None, feedback="", gradedOn="",
                         fileName=fname or "", fileSize=fsize or 0),
                late=bool(a["due_on"] and str(a["due_on"]) < t))


@app.route("/lms/file/<int:sid>")
def lms_file(sid):
    """A student's hand-in file. Only that student, their parent, the teacher who set the work and the head master can open it."""
    u = need_login()
    s = q1("SELECT s.*, a.teacher_id FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.id = %s", (sid,))
    if not s or not s["file_path"]:
        raise ApiError("File not found.", 404)
    role = u["role"]
    if role == "student":
        ok = s["student_id"] == u["ref_id"]
    elif role == "parent":
        ok = bool(val("SELECT COUNT(*) n FROM students WHERE id = %s AND phone = %s", (s["student_id"], guardian_phone(u))))
    elif role == "teacher":
        ok = s["teacher_id"] == u["ref_id"]
    else:
        ok = role == "headmaster"
    if not ok:
        raise ApiError("You are not allowed to open this file.", 403)
    full = os.path.normpath(os.path.join(BASE, s["file_path"]))
    if not full.startswith(SUBMIT_DIR + os.sep) or not os.path.isfile(full):
        raise ApiError("The file is no longer on the server.", 404)
    ext = os.path.splitext(full)[1].lower().lstrip(".")
    resp = send_file(full, mimetype=SUBMIT_MIME.get(ext, "application/octet-stream"), as_attachment=ext not in ("jpg", "png", "webp"),
                     download_name=s["file_name"] or os.path.basename(full))
    resp.headers["Cache-Control"] = "private, no-store"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


@action("lms_grade", write=True)
def lms_grade():
    u = need_role("teacher")
    b = body()
    a = own_assignment(u, int(b.get("id") or 0))
    out = []
    for sid, g in (b.get("grades") or {}).items():
        sub = q1("SELECT id FROM submissions WHERE assignment_id = %s AND student_id = %s", (a["id"], int(sid)))
        if not sub:
            continue
        m = g.get("marks")
        if m in ("", None):
            continue
        try:
            m = float(m)
        except ValueError:
            raise ApiError("Marks must be a number.")
        if not 0 <= m <= a["max_marks"]:
            raise ApiError(f"Marks must be between 0 and {a['max_marks']}.")
        fb = str(g.get("feedback", ""))[:400]
        run("UPDATE submissions SET marks = %s, feedback = %s, graded_on = %s WHERE id = %s", (round(m, 1), fb, today(), sub["id"]))
        out.append(int(sid))
    return dict(graded=out, on=today())


# ---------------------------------------------------------------- install page
INSTALL_PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Monitor setup</title>
<style>body{{font-family:system-ui,Segoe UI,sans-serif;background:#FBF6F6;color:#1B0F11;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px}}
.box{{background:#fff;border-radius:14px;padding:28px;max-width:520px;width:100%;box-shadow:0 8px 30px rgba(0,0,0,.08)}}h1{{margin:0 0 8px;font-size:22px}}p,li{{color:#4b5a52;line-height:1.5}}
button,a.btn{{background:#D5142D;color:#fff;border:0;border-radius:9px;padding:11px 18px;font-size:15px;cursor:pointer;text-decoration:none;display:inline-block}}
.err{{background:#fde8e4;color:#8c2a1b;padding:12px;border-radius:8px}}.ok{{background:#e3f3ea;color:#1d5b3e;padding:12px;border-radius:8px}}code{{background:#f0ede5;padding:2px 6px;border-radius:5px}}</style>
</head><body><div class="box"><h1>Monitor setup</h1>{content}</div></body></html>"""


def load_sql(cur):
    with open(os.path.join(BASE, "database", "edumanage.sql"), encoding="utf-8") as f:
        sql = f.read()
    for stmt in re.split(r";\s*\n", sql):
        stmt = re.sub(r"(?m)^--.*$", "", stmt).strip()
        if stmt:
            cur.execute(stmt)


def install_db():
    con = connect(with_db=False)
    with con.cursor() as c:
        c.execute(f"CREATE DATABASE IF NOT EXISTS `{DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
        c.execute(f"USE `{DB_NAME}`")
        load_sql(c)
        counts = {}
        for t in ("students", "teachers", "users", "attendance", "marks", "invoices"):
            c.execute(f"SELECT COUNT(*) n FROM `{t}`")
            counts[t] = c.fetchone()["n"]
    con.close()
    for d in ("faces", "attendance"):
        os.makedirs(os.path.join(UPLOAD_DIR, d), exist_ok=True)
    ensure_lms()
    return counts


@app.route("/install", methods=["GET", "POST"])
def install():
    if request.remote_addr not in ("127.0.0.1", "::1"):
        abort(403)
    try:
        if request.method == "POST":
            counts = install_db()
            items = "".join(f"<li>{k}: <b>{v}</b></li>" for k, v in counts.items())
            return INSTALL_PAGE.format(content=f'<p class="ok"><b>Database ready.</b></p><ul>{items}</ul><p>Every account uses the password <code>demo1234</code>.</p><a class="btn" href="/">Open EduManage</a>')
        con = connect(with_db=False)
        with con.cursor() as c:
            c.execute("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=%s AND table_name='students'", (DB_NAME,))
            exists = c.fetchone()["n"] > 0
        con.close()
    except ApiError as e:
        return INSTALL_PAGE.format(content=f'<p class="err"><b>Could not connect to MySQL.</b><br>{e.msg}</p><p>Open the XAMPP Control Panel as administrator and press <b>Start</b> next to MySQL, then reload this page.</p>')
    warn = '<p class="err">The database already exists. Running setup again <b>deletes all changes</b>, including enrolled faces and saved attendance.</p>' if exists else ""
    return INSTALL_PAGE.format(content=f'<p>This creates the <code>{DB_NAME}</code> database in XAMPP MySQL and loads the school data (students, teachers, attendance, marks, fees, timetable).</p>{warn}<form method="post"><button type="submit">{"Reset and reinstall" if exists else "Install database"}</button></form>')


# ---------------------------------------------------------------- database panel (server only)
# On the server (Docker) a private Adminer runs on 127.0.0.1:8081 and is reached only through /dbadmin.
# Adminer asks for its own login (user "dbadmin"); MySQL itself is never opened to the internet.
DBADMIN = os.environ.get("MONITOR_DBADMIN", "")   # e.g. 127.0.0.1:8081, set by docker-entrypoint.sh
HOP = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailers",
       "transfer-encoding", "upgrade", "content-length", "content-encoding", "host"}


@app.route("/dbadmin", methods=["GET", "POST"])
@app.route("/dbadmin/", methods=["GET", "POST"])
def dbadmin():
    if not DBADMIN:
        abort(404)
    if not request.path.endswith("/"):
        return ("", 301, {"Location": "/dbadmin/" + ("?" + request.query_string.decode() if request.query_string else "")})
    import http.client
    host, port = DBADMIN.split(":")
    # keep the /dbadmin/ path: Adminer builds its links from the address it was asked for
    url = "/dbadmin/" + ("?" + request.query_string.decode("latin-1") if request.query_string else "")
    headers = {k: v for k, v in request.headers.items() if k.lower() not in HOP}
    headers["Host"] = request.host
    try:
        conn = http.client.HTTPConnection(host, int(port), timeout=300)
        conn.request(request.method, url, body=request.get_data(), headers=headers)
        r = conn.getresponse()
        data = r.read()
    except OSError:
        return ("Database panel is starting, reload in a few seconds.", 503)
    out = [(k, v) for k, v in r.getheaders() if k.lower() not in HOP]
    conn.close()
    return (data, r.status, out)


# ---------------------------------------------------------------- static files
PUBLIC = ("index.html", "css/", "js/", "uploads/")


@app.route("/")
def index():
    return send_from_directory(BASE, "index.html")


@app.route("/<path:path>")
def static_files(path):
    if not path.startswith(PUBLIC) or path.endswith(".py"):
        abort(404)
    return send_from_directory(BASE, path)


if __name__ == "__main__":
    import sys
    if "--install" in sys.argv:
        print("Database ready:", install_db())
        sys.exit(0)
    port = int(os.environ.get("EDUMANAGE_PORT", "5050"))
    try:
        ensure_lms()
    except Exception as e:  # database not installed yet: /install will call ensure_lms
        print("  (LMS setup skipped:", e, ")")
    # MONITOR_HOST=0.0.0.0 (run-lan.bat) lets phones and other computers on the same network open the app.
    # The default stays 127.0.0.1 so the demo logins are not offered to the whole network by accident.
    host = os.environ.get("MONITOR_HOST", "127.0.0.1")
    print(f"\n  Monitor is running:  http://localhost:{port}\n  First time? open       http://localhost:{port}/install")
    if host in ("0.0.0.0", "::"):
        import socket
        ips = []
        try:
            probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            probe.connect(("10.255.255.255", 1))  # no packet is sent; this only asks which address the PC would use
            ips.append(probe.getsockname()[0])
            probe.close()
        except OSError:
            pass
        try:
            ips += [a[4][0] for a in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)]
        except OSError:
            pass
        ips = [i for n, i in enumerate(ips) if i not in ips[:n] and not i.startswith(("127.", "169.254."))]
        print("\n  Other devices on the same Wi-Fi / network can open:")
        for ip in ips:
            print(f"    http://{ip}:{port}")
        print("  (Demo logins work from those devices too. Close this window to stop sharing.)")
    print()
    app.run(host=host, port=port, debug=False, threaded=True)
