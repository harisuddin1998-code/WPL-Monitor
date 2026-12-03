/* EduManage data layer: talks to the PHP API (api/index.php) and builds window.DB for the UI.
   window.API  - small fetch helper used by the screens to save changes
   window.DBReady - resolves to the DB object once the data is loaded (or null on a fatal error) */
(function(){
  const URL_ = "api";

  async function call(action, opts = {}) {
    const { method = "GET", body, form, params } = opts;
    const qs = new URLSearchParams({ action, ...(params || {}) });
    const init = { method, credentials: "same-origin", headers: {} };
    if (form) { init.method = "POST"; init.body = form; }
    else if (body !== undefined) { init.method = "POST"; init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
    let res, data;
    try { res = await fetch(`${URL_}?${qs}`, init); }
    catch (e) { throw new Error("Server not reachable. Is the Flask app (run.bat) running?"); }
    try { data = await res.json(); }
    catch (e) { throw new Error(`Server sent an invalid reply (HTTP ${res.status}). Is the Flask app running?`); }
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `Request failed (HTTP ${res.status})`);
      err.status = res.status;
      if (res.status === 401 && action !== "login") setTimeout(() => location.reload(), 1200);
      throw err;
    }
    return data;
  }
  window.API = { call, post: (a, body) => call(a, { body }), upload: (a, form) => call(a, { form }), get: (a, params) => call(a, { params }) };

  // ---------- fixed school rules (same as the original UI) ----------
  const SUBJECTS = {
    primary: ["English","Urdu","Mathematics","General Science","Islamiat","Social Studies","Computer"],
    middle: ["English","Urdu","Mathematics","Science","Islamiat","History & Geography","Computer"],
    matric: ["English","Urdu","Mathematics","Physics","Chemistry","Biology","Computer Science","Islamiat","Pakistan Studies"]
  };
  const subjectsFor = g => g <= 5 ? SUBJECTS.primary : g <= 8 ? SUBJECTS.middle : SUBJECTS.matric;
  const SUBJ_COLOR = {"English":"var(--c3)","Urdu":"var(--c4)","Mathematics":"var(--c1)","General Science":"var(--c6)","Science":"var(--c6)","Physics":"var(--c6)","Chemistry":"var(--c5)","Biology":"var(--c8)","Islamiat":"var(--c2)","Social Studies":"var(--c7)","History & Geography":"var(--c7)","Pakistan Studies":"var(--c7)","Computer":"var(--c5)","Computer Science":"var(--c5)"};
  const GRADES = [[90,"A+","Outstanding"],[80,"A","Excellent"],[70,"B","Very Good"],[60,"C","Good"],[50,"D","Satisfactory"],[40,"E","Pass"],[0,"F","Needs improvement"]];
  const gradeOf = p => GRADES.find(g => p >= g[0]);
  const feeFor = g => g <= 5 ? 6500 : g <= 8 ? 8000 : 9500;
  const DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat"];
  const toDate = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };

  function build(r) {
    const teachers = r.teachers.map(t => ({ ...t, classes: [], periods: 0 }));
    const tById = new Map(teachers.map(t => [t.id, t]));
    const sections = r.sections.map(s => ({ ...s, classTeacher: tById.get(s.classTeacherId) || teachers[0] }));
    const students = r.students.map(s => ({ ...s, dob: toDate(s.dob) }));
    const PERIODS = r.periods.map(p => [p[0], p[1]]);
    const timetable = {};
    for (const sec of sections) {
      const src = r.timetable[sec.id] || {}, grid = {};
      for (const d of DAYS) {
        grid[d] = PERIODS.map((p, pi) => {
          if (p[0] === "BREAK") return null;
          const c = (src[d] || {})[pi];
          if (!c || c === "off") return "off";
          const t = c.teacherId ? tById.get(c.teacherId) : null;
          if (t && !c.activity) { if (!t.classes.includes(sec.label)) t.classes.push(sec.label); t.periods++; }
          return { subject: c.subject, teacher: t, activity: c.activity };
        });
      }
      timetable[sec.id] = grid;
    }
    // every student gets a marks entry for every exam, so result screens never break
    const marks = r.marks || {};
    for (const ex of r.exams) for (const st of students) {
      const k = ex.id + "|" + st.id, m = marks[k] || (marks[k] = {});
      for (const sub of subjectsFor(st.grade)) if (!(sub in m)) m[sub] = null;
    }
    const months = [...new Set(r.invoices.map(i => i.month))];
    return {
      auth: true, user: r.user, TODAY: toDate(r.today), TODAY_ISO: r.today,
      SCHOOL: r.school, teachers, sections, students, schoolDays: r.schoolDays.map(toDate),
      exams: r.exams, marks, GRADES, gradeOf, subjectsFor, SUBJ_COLOR, invoices: r.invoices, feeFor, months,
      PERIODS, DAYS, timetable, notices: r.notices, events: r.events, books: r.books, issues: r.issues || [],
      pendingSecs: r.pendingSecs, submitted: r.submitted || {}, lms: r.lms || { assignments: [], submissions: [] }, staff: r.staff || null
    };
  }

  function fatal(msg) {
    document.getElementById("root").innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;padding:16px;font-family:Figtree,system-ui,sans-serif;background:var(--bg,#FBF6F6)">
      <div style="max-width:520px;background:var(--surface,#fff);border-radius:14px;padding:28px;box-shadow:0 8px 30px rgba(0,0,0,.08)">
        <h2 style="margin:0 0 8px">Monitor could not start</h2><p style="color:#A60E22">${String(msg).replace(/[<>&]/g, "")}</p>
        <ol style="color:#4b5a52;line-height:1.6;padding-left:18px"><li>Open XAMPP Control Panel (as administrator) and start <b>MySQL</b>.</li><li>Start the app: double-click <b>run.bat</b>.</li>
        <li>Open <a href="/install">/install</a> once to create the database.</li>
        <li>Use the address <b>http://localhost:5050</b> (not the file on disk).</li></ol>
        <button onclick="location.reload()" style="background:#D5142D;color:#fff;border:0;border-radius:10px;padding:10px 16px;cursor:pointer">Try again</button></div></div>`;
  }

  window.DBReady = (async () => {
    try {
      if (location.protocol === "file:") throw new Error("This page was opened as a file. The app needs the XAMPP server.");
      const r = await call("bootstrap");
      if (!r.auth) { const info = await call("public_info"); return { auth: false, info }; }
      return build(r);
    } catch (e) { fatal(e.message); return null; }
  })();
})();
