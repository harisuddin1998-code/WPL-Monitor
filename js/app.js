/* EduManage front-end. Plain JavaScript, no framework. Data comes from the PHP + MySQL API (see js/data.js). */
window.DBReady.then(function(D){
if (!D) return;
const C = window.Charts, API = window.API;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rs = n => "Rs " + Math.round(n).toLocaleString("en-US");
const rsK = n => n >= 1e6 ? "Rs " + (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? "Rs " + Math.round(n / 1e3) + "k" : "Rs " + n;
const initials = n => n.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
// avatars: one of the brand reds, picked from the name so a person always keeps the same shade
const AV_RED = ["#D5142D", "#A60E22", "#6B0A19", "#E0435A", "#B8283D", "#8E1527", "#C2334A", "#3D0A12"];
const av = (name, color, cls = "") => `<span class="avatar ${cls}" style="background:${AV_RED[[...String(name || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % AV_RED.length]}">${h(initials(name))}</span>`;
const DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fmtD = d => `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
const store = { get(k, f) { try { const v = localStorage.getItem("edumanage." + k); return v == null ? f : JSON.parse(v); } catch { return f; } }, set(k, v) { try { localStorage.setItem("edumanage." + k, JSON.stringify(v)); } catch {} } };

/* ---------- icons ---------- */
const P = {
  dash:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  teacher:'<path d="M2 3h20v13H2z"/><path d="M8 21h8M12 16v5"/><path d="M6 8h7M6 11h4"/>',
  check:'<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  exam:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15l2 2 4-4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  download:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  bell:'<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>',
  mega:'<path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a3 3 0 0 1 0 6M19 6a7 7 0 0 1 0 12"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="M18 6L6 18M6 6l12 12"/>', menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  swap:'<path d="M16 3l4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
  alert:'<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>', ok:'<path d="M20 6L9 17l-5-5"/>', shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  parent:'<circle cx="9" cy="7" r="3"/><circle cx="17" cy="10" r="2"/><path d="M3 21v-2a5 5 0 0 1 10 0v2M14 21v-1a3 3 0 0 1 6 0v1"/>',
  student:'<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  admin:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  receipt:'<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 1V2l-1 1-3-2-3 2-3-2-3 2-3-2z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  filter:'<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>', camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>', upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>', trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>', home:'<path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
};
const ic = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;

const avS = (o, cls = "") => o && o.photo ? `<img class="avatar ${cls}" src="${h(o.photo)}" alt="">` : av(o.name, o.color, cls);
const ROLE_LABEL = { admin: "Office", headmaster: "Head Master", teacher: "Teacher", student: "Student", parent: "Parent" };
const ROLE_ORDER = ["headmaster", "admin", "teacher", "student", "parent"];
const roleIc = r => r === "admin" ? "admin" : r === "headmaster" ? "shield" : r;

/* ---------- theme ---------- */
const applyTheme = t => { if (t) document.documentElement.setAttribute("data-theme", t); else document.documentElement.removeAttribute("data-theme"); };
applyTheme(store.get("theme", null));
const isDark = () => { const t = document.documentElement.getAttribute("data-theme"); return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
const toggleTheme = () => { const t = isDark() ? "light" : "dark"; applyTheme(t); store.set("theme", t); render(); toast(t === "dark" ? "Dark mode on" : "Light mode on", t === "dark" ? "moon" : "sun"); };

/* ---------- not signed in: only the login screen ---------- */
let loginRole = sessionStorage.getItem("edumanage.loginRole") || "headmaster";
if (!D.auth) { renderLogin(); return; }

/* ---------- derived helpers ---------- */
const presentPct = (att, from = 0) => { const s = [...att.slice(from)].filter(c => c !== "-"); const n = s.length; const p = s.filter(c => c === "P" || c === "T").length; return n ? Math.round(p / n * 1000) / 10 : 0; };
const todayIdx = D.schoolDays.length - 1;
const secById = id => D.sections.find(s => s.id === id);
const stById = id => D.students.find(s => s.id === id);
const resultOf = (exId, st) => {
  const ex = D.exams.find(e => e.id === exId), m = D.marks[exId + "|" + st.id], subs = D.subjectsFor(st.grade);
  const obt = subs.reduce((a, s) => a + (m[s] || 0), 0), tot = subs.length * ex.total, pct = Math.round(obt / tot * 1000) / 10;
  return { ex, m, subs, obt, tot, pct, grade: D.gradeOf(pct) };
};
const positions = (exId, secId) => { const list = D.students.filter(s => s.secId === secId).map(s => ({ s, r: resultOf(exId, s) })).sort((a, b) => b.r.obt - a.r.obt); const pos = {}; list.forEach((x, i) => pos[x.s.id] = i + 1); return { pos, n: list.length }; };
const ordinal = n => n + (["th","st","nd","rd"][(n % 100 - 20) % 10] || ["th","st","nd","rd"][n % 100] || "th");

/* ---------- signed-in user ---------- */
const ME = D.user;
const myKids = ME.role === "parent" ? (ME.children || []).map(stById).filter(Boolean) : [];
const meStudent = ME.role === "student" ? stById(ME.ref_id) : ME.role === "parent" && myKids.length ? myKids[0] : D.students.find(s => s.secId === "9A" && s.roll === 3) || D.students[0];
if (ME.role === "student" || ME.role === "parent") { if (!myKids.length) myKids.push(meStudent); }
const meTeacher = ME.role === "teacher" ? D.teachers.find(t => t.id === ME.ref_id) : D.teachers.find(t => t.name === "Kamran Haider") || D.teachers[0];
// the subject this teacher teaches in a section (from the timetable)
const teachPairs = () => {
  const out = [], seen = new Set(), add = (sec, subject) => { const k = sec + "|" + subject; if (!seen.has(k)) { seen.add(k); out.push({ sec, subject }); } };
  D.sections.forEach(sec => Object.values(D.timetable[sec.id] || {}).forEach(day => day.forEach(c => { if (c && c !== "off" && c.teacher && c.teacher.id === meTeacher.id && !c.activity) add(sec.id, c.subject); })));
  (meTeacher.extra || []).forEach(e => add(e.sec, e.subject));
  return out;
};
const mySubjects = secId => teachPairs().filter(p => p.sec === secId).map(p => p.subject);
const allMySubjects = () => [...new Set(teachPairs().map(p => p.subject))];
const mySubj = secId => { const l = mySubjects(secId); S.subj = S.subj || {}; return l.includes(S.subj[secId]) ? S.subj[secId] : (l[0] || meTeacher.subject); };
const USERS = {
  admin: { name: ME.role === "admin" ? ME.name : "Admin", title: "Administration", color: "#2B1B1E" },
  headmaster: { name: ME.name, title: "Head Master", color: "#A60E22" },
  teacher: { name: meTeacher.name, title: (ME.role === "teacher" ? allMySubjects().join(", ") : meTeacher.subject) + " Teacher", color: meTeacher.color },
  student: { name: meStudent.name, title: `Grade ${meStudent.grade}-${meStudent.section} · Roll ${meStudent.roll}`, color: meStudent.color, photo: meStudent.photo },
  parent: { name: ME.role === "parent" ? ME.name : meStudent.father, title: `Parent of ${myKids.length} student${myKids.length === 1 ? "" : "s"}`, color: "#7A0A1B" }
};
const NAV = {
  headmaster: [["Overview", [["dashboard","Dashboard","dash"]]], ["Academics", [["lms","Academic Monitor","exam"],["students","Students","users"],["teachers","Teachers","teacher"],["attendance","Attendance","check"],["exams","Results & Approval","trophy"],["timetable","Timetable","clock"]]], ["School", [["fees","Fee Summary","cash"],["staff","Staff & Payroll","teacher"],["notices","Notices","mega"],["roles","Roles & Access","shield"]]]],
  admin: [["Overview", [["dashboard","Dashboard","dash"]]], ["Academics", [["students","Students","users"],["teachers","Teachers","teacher"],["attendance","Attendance","check"],["exams","Exams & Results","exam"],["timetable","Timetable","clock"]]], ["Finance", [["fees","Fees","cash"],["staff","Staff & Payroll","teacher"]]], ["Campus", [["notices","Notices","mega"],["library","Library","book"]]]],
  teacher: [["Overview", [["dashboard","Dashboard","dash"]]], ["My Work", [["students","My Students","users"],["attendance","Mark Attendance","check"],["exams","Marks Entry","exam"],["lms","Assignments","edit"],["staff","My Attendance & Pay","cash"],["timetable","My Timetable","clock"]]], ["Campus", [["notices","Notices","mega"]]]],
  student: [["Overview", [["dashboard","Dashboard","dash"]]], ["Learning", [["lms","Assignments","edit"],["attendance","My Attendance","check"],["exams","Results","exam"],["timetable","Timetable","clock"],["library","Library","book"]]], ["Account", [["fees","Fee Status","cash"],["notices","Notices","mega"]]]],
  parent: [["Overview", [["dashboard","Dashboard","dash"]]], ["My Children", [["lms","Assignments","edit"],["attendance","Attendance","check"],["exams","Results","exam"],["fees","Fees","cash"]]], ["School", [["notices","Notices","mega"]]]]
};
/* ---------- state ---------- */
const S = {
  role: ME.role, view: "dashboard", child: meStudent.id,
  st: { q: "", grade: "all", sec: "all", gender: "all", status: "all", sort: "roll", dir: 1, page: 1, sel: new Set() },
  att: { sec: null, marks: {} }, ex: { exam: 2, sec: "9A" }, tt: { sec: "9A" },
  fee: { month: "Oct 2026", status: "all", q: "", page: 1 }, nt: "Everyone", tc: ""
};
const myTeachSections = () => D.sections.filter(sec => mySubjects(sec.id).length);
const myStudents = () => S.role === "teacher" ? D.students.filter(s => myTeachSections().some(x => x.id === s.secId)) : D.students;
const viewChild = () => S.role === "student" ? meStudent : stById(S.child);

/* ---------- toasts / tooltip ---------- */
function toast(msg, icon = "ok") { const t = document.createElement("div"); t.className = "toast"; t.innerHTML = ic(icon) + h(msg) + `<i class="tbar"></i>`; $("#toasts").appendChild(t); setTimeout(() => { t.style.transition = "opacity .3s, transform .3s"; t.style.opacity = "0"; t.style.transform = "translateY(8px)"; setTimeout(() => t.remove(), 300); }, 2800); }
const tip = document.createElement("div"); tip.className = "tip"; document.body.appendChild(tip);
document.addEventListener("mousemove", e => { const el = e.target.closest && e.target.closest("[data-tip]"); if (!el) { tip.classList.remove("on"); return; } tip.textContent = el.dataset.tip; tip.classList.add("on"); const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8); tip.style.left = x + "px"; tip.style.top = (e.clientY - 34) + "px"; });

/* ================= LOGIN ================= */
function renderLogin() {
  const role = loginRole;
  const info = D.info, stats = info.stats, creds = info.demo;
  setTimeout(() => { const v = document.querySelector(".art-video"); if (!v) return; const bad = () => v.remove(); v.querySelector("source").addEventListener("error", bad); v.addEventListener("playing", () => document.querySelector(".art-bg").classList.add("has-video")); }, 0);
  D.SCHOOL = info.school;
  $("#root").innerHTML = `
  <div class="login">
    <div class="art-bg" aria-hidden="true">
      <video class="art-video" autoplay muted loop playsinline preload="auto"><source src="uploads/media/login.mp4" type="video/mp4"></video>
      <div class="art-slides"><span style="background-image:url(uploads/samples/g1.png)"></span><span style="background-image:url(uploads/samples/g2.png)"></span></div>
      <div class="art-tint"></div><div class="art-bokeh"><i style="--x:11%;--s:40px;--d:14s;--l:0s;--o:0.12"></i><i style="--x:48%;--s:63px;--d:19s;--l:-3.1s;--o:0.26"></i><i style="--x:85%;--s:86px;--d:24s;--l:-6.2s;--o:0.2"></i><i style="--x:22%;--s:109px;--d:29s;--l:-9.3s;--o:0.13999999999999999"></i><i style="--x:59%;--s:42px;--d:18s;--l:-12.4s;--o:0.28"></i><i style="--x:96%;--s:65px;--d:23s;--l:-15.5s;--o:0.22"></i><i style="--x:33%;--s:88px;--d:28s;--l:-18.6s;--o:0.16"></i><i style="--x:70%;--s:111px;--d:17s;--l:-21.7s;--o:0.3"></i><i style="--x:7%;--s:44px;--d:22s;--l:-24.8s;--o:0.24"></i><i style="--x:44%;--s:67px;--d:27s;--l:-27.900000000000002s;--o:0.18"></i><i style="--x:81%;--s:90px;--d:16s;--l:-31s;--o:0.12"></i><i style="--x:18%;--s:113px;--d:21s;--l:-34.1s;--o:0.26"></i><i style="--x:55%;--s:46px;--d:26s;--l:-37.2s;--o:0.2"></i><i style="--x:92%;--s:69px;--d:15s;--l:-40.300000000000004s;--o:0.13999999999999999"></i></div><div class="art-sweep"></div><div class="art-grain"></div>
    </div>
    <section class="login-art">
      <canvas id="chalk" aria-hidden="true"></canvas>
      <div class="brandmark"><span class="logo">M</span> Monitor</div>
      <div style="display:grid;gap:18px">
        <h1>One place for every <em>register</em> in your school.</h1>
        <p>Admissions, daily attendance, exam results, fee challans and timetables for ${h(D.SCHOOL.name)}, connected to a single database.</p>
        <div class="fchips" aria-hidden="true">
          <div class="fchip">${ic("camera")}<b>Face attendance</b><small>Mark a whole class from one photo.</small></div>
          <div class="fchip">${ic("cash")}<b>Staff payroll</b><small>Permanent and visiting teachers, paid per day.</small></div>
          <div class="fchip">${ic("book")}<b>Learning hub</b><small>Assignments, hand-ins and grading.</small></div>
        </div>
      </div>
      <div class="login-stats">
        <div><b>${stats.students}</b><span>Students</span></div>
        <div><b>${stats.teachers}</b><span>Teachers</span></div>
        <div><b>${stats.sections}</b><span>Sections</span></div>
        <div><b>${stats.tables}</b><span>DB tables</span></div>
      </div>
    </section>
    <section class="login-form-wrap">
      <form class="login-form" id="loginForm" novalidate>
        <div><h2>Sign in</h2></div>
        <p class="sub">Academic year ${D.SCHOOL.year} · ${h(D.SCHOOL.campus)}</p>
        <div class="field"><label>I am a</label>
          <div class="roles" role="group" aria-label="Role">
            ${ROLE_ORDER.map(r => `<button type="button" class="role" data-role="${r}" aria-pressed="${r === role}">${ic(roleIc(r))}${ROLE_LABEL[r]}</button>`).join("")}
          </div></div>
        <div class="field"><label for="lgUser">${role === "student" ? "Admission number" : role === "parent" ? "Registered mobile number" : "Email"}</label>
          <input class="input" id="lgUser" value="${h((creds.usernames || creds)[role])}" autocomplete="username"></div>
        <div class="field"><label for="lgPass">Password</label>
          <input class="input" id="lgPass" type="password" value="${h(creds.password)}" autocomplete="current-password"><span class="err-msg" id="lgErr" hidden></span></div>
        <button class="btn primary lg" type="submit" id="lgBtn">${ic("arrow")} Sign in as ${ROLE_LABEL[role]}</button>
        <div class="demo-note"><b>Demo:</b> details are pre-filled for each role (user name = the role, e.g. teacher, password <span class="mono">1234</span>). Every teacher, student and parent in the database can also sign in with password demo1234.</div>
      </form>
    </section>
  </div>`;
  document.dispatchEvent(new CustomEvent("monitor:login"));
  $$(".role").forEach(b => b.onclick = () => { loginRole = b.dataset.role; renderLogin(); });
  $("#loginForm").onsubmit = async e => {
    e.preventDefault();
    const u = $("#lgUser").value.trim(), p = $("#lgPass").value;
    const err = $("#lgErr"), btn = $("#lgBtn");
    if (!u || p.length < 4) { err.hidden = false; err.textContent = !u ? "Enter your user name." : "Password must have at least 4 characters."; $(!u ? "#lgUser" : "#lgPass").classList.add("err"); return; }
    btn.disabled = true;
    try {
      const r = await API.post("login", { role, username: u, password: p });
      sessionStorage.removeItem("edumanage.loginRole");
      sessionStorage.setItem("edumanage.flash", `Welcome, ${r.user.name.split(" ")[0]}`);
      location.hash = "dashboard"; location.reload();
    } catch (ex) { err.hidden = false; err.textContent = ex.message; btn.disabled = false; }
  };
  drawChalk();
}
function drawChalk() {
  const cv = $("#chalk"); if (!cv) return; const ctx = cv.getContext("2d");
  const items = ["a² + b² = c²","E = mc²","H₂O","∫ x dx","π ≈ 3.1416","ا ب پ ت","x = (−b ± √Δ) / 2a","Fe + S → FeS","sin²θ + cos²θ = 1","A B C","1 + 1 = 2","CO₂","v = u + at","∠ABC = 90°","∑ n","Present ✓","Roll No. 12"];
  let seed = 7; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const fit = () => { const b = cv.getBoundingClientRect(); cv.width = b.width * devicePixelRatio; cv.height = b.height * devicePixelRatio; };
  fit(); const W = () => cv.width, H = () => cv.height;
  const parts = items.map(t => ({ t, x: r(), y: r(), s: 14 + r() * 16, a: (r() - .5) * .3, v: .00004 + r() * .00006 }));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frame = () => {
    if (!document.body.contains(cv)) return;
    ctx.clearRect(0, 0, W(), H());
    parts.forEach(p => {
      ctx.save(); ctx.translate(p.x * W(), p.y * H()); ctx.rotate(p.a);
      ctx.font = `${p.s * devicePixelRatio}px "Bricolage Grotesque", sans-serif`; ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fillText(p.t, 0, 0); ctx.restore();
      if (!reduce) { p.y -= p.v; if (p.y < -.05) { p.y = 1.05; p.x = r(); } }
    });
    if (!reduce) requestAnimationFrame(frame);
  };
  frame(); addEventListener("resize", fit, { once: true });
}

/* ================= SHELL ================= */
/* ---- page tabs: every page you open stays as a tab, like a browser ---- */
const TABKEY = () => "edumanage.tabs." + S.role + "." + (ME.id || "");
const navItem = id => { for (const g of NAV[S.role]) for (const i of g[1]) if (i[0] === id) return i; return null; };
const scrollOf = {};
function loadTabs() {
  if (S.tabsFor !== S.role) {
    let t = []; try { t = JSON.parse(sessionStorage.getItem(TABKEY()) || "[]"); } catch {}
    S.tabs = t.filter(allowed); S.tabsFor = S.role;
  }
}
function saveTabs() { try { sessionStorage.setItem(TABKEY(), JSON.stringify(S.tabs)); } catch {} }
function tabStrip() {
  const menu = NAV[S.role].map(([g, items]) => items.filter(i => !S.tabs.includes(i[0])).map(([id, label, icon]) => `<button class="menu-i" data-tab-open="${id}">${ic(icon)}${label}</button>`).join("")).join("");
  return `<div class="ptabs" role="tablist" aria-label="Open pages">${S.tabs.map(id => { const it = navItem(id); if (!it) return ""; const on = id === S.view;
    return `<div class="ptab ${on ? "on" : ""}" role="tab" aria-selected="${on}" tabindex="0" data-tab="${id}" title="${h(it[1])}">${ic(it[2])}<span>${h(it[1])}</span>${S.tabs.length > 1 ? `<button class="ptab-x" data-tab-x="${id}" aria-label="Close ${h(it[1])}">${ic("x")}</button>` : ""}</div>`; }).join("")}
    <div class="rel"><button class="ptab-new" data-tab-new aria-label="Open another page" title="Open another page">${ic("plus")}</button>${menu ? `<div class="pop ptab-menu" id="tabMenu" hidden>${menu}</div>` : ""}</div></div>`;
}
function closeTab(id) {
  const i = S.tabs.indexOf(id); if (i < 0 || S.tabs.length < 2) return;
  S.tabs.splice(i, 1); saveTabs();
  if (id === S.view) nav(S.tabs[Math.min(i, S.tabs.length - 1)]); else render();
}
const FAB = {
  admin: [["New admission", "plus", 'data-act="addStudent"'], ["Mark attendance", "check", 'data-go="attendance"'], ["Add teacher", "teacher", "data-tadd"], ["Fees", "cash", 'data-go="fees"']],
  headmaster: [["Approve results", "trophy", 'data-go="exams"'], ["Post a notice", "mega", 'data-act="compose"'], ["Academic monitor", "exam", 'data-go="lms"']],
  teacher: [["Mark attendance", "check", 'data-go="attendance"'], ["Enter marks", "exam", 'data-go="exams"'], ["Assignments", "edit", 'data-go="lms"']],
  student: [["Assignments", "edit", 'data-go="lms"'], ["My results", "exam", 'data-go="exams"'], ["Timetable", "clock", 'data-go="timetable"']],
  parent: [["Assignments", "edit", 'data-go="lms"'], ["Results", "exam", 'data-go="exams"'], ["Fees", "cash", 'data-go="fees"']]
};
const fab = () => `<div class="fab" id="fab"><div class="fab-items">${(FAB[S.role] || []).map(([l, i, a], k) => `<button type="button" class="fab-i" ${a} style="--k:${k}">${ic(i)}<span>${l}</span></button>`).join("")}</div><button type="button" class="fab-main" aria-label="Quick actions" aria-expanded="false">${ic("plus")}</button></div>`;
const collapsed = () => { try { return localStorage.getItem("monitor.collapsed") === "1"; } catch { return false; } };
function shell(inner) {
  const u = USERS[S.role];
  const unpaid = D.invoices.filter(i => i.month === "Oct 2026" && i.status !== "Paid").length;
  const nav = NAV[S.role].map(([g, items]) => `<div class="nav-label">${g}</div>` + items.map(([id, label, icon]) => `<a href="#${id}" class="${S.view === id ? "active" : ""}" data-nav="${id}" title="${h(label)}">${ic(icon)}<span class="nl">${label}</span>${S.role === "admin" && id === "fees" ? `<span class="badge">${unpaid}</span>` : ""}${S.role === "teacher" && id === "exams" ? `<span class="badge">1</span>` : ""}</a>`).join("")).join("");
  const days = D.schoolDays.length, termDay = 54;
  return `
  <div class="app${collapsed() ? " collapsed" : ""}">
    <aside class="side" id="side">
      <div class="brandmark"><span class="logo">M</span><div>Monitor<small>Demo Project</small></div></div>
      <nav class="nav" aria-label="Main">${nav}</nav>
      <div class="side-foot"><div style="display:flex;justify-content:space-between"><b>First Term</b><span>Week ${Math.ceil(termDay / 5)} of 18</span></div><div class="bar"><i style="width:${Math.round(termDay / 90 * 100)}%"></i></div><span>Second Term exams start 14 Dec</span><div class="kbd-hint"><kbd>?</kbd><span>shortcuts</span><button type="button" class="tour-link" data-tour>Take a tour</button></div></div>
    </aside>
    <div class="main">
      <div class="topwrap">
      <header class="top">
        <button class="icon-btn menu-btn" id="menuBtn" aria-label="Open menu">${ic("menu")}</button>
        <button class="search" id="openCmd">${ic("search")}<span>Search students, teachers, pages…</span><kbd class="kbd">Ctrl K</kbd></button>
        <div class="top-right">
          <span class="year-pill">Session ${D.SCHOOL.year}</span>
          <button class="icon-btn" id="themeBtn" aria-label="Toggle dark mode">${ic(isDark() ? "sun" : "moon")}</button>
          <div class="rel"><button class="icon-btn" id="bellBtn" aria-label="Notifications">${ic("bell")}<span class="dot"></span></button><div class="pop" id="bellPop" hidden></div></div>
          <div class="rel"><button class="user-chip" id="userBtn">${avS(u)}<span class="uc-t"><b>${h(u.name)}</b><small>${h(u.title)}</small></span></button><div class="pop" id="userPop" hidden style="width:260px"></div></div>
        </div>
      </header>
      ${tabStrip()}
      </div>
      <main class="content" id="content">${inner}</main>
    </div>
    ${fab()}
  </div>`;
}
function hero(title, sub, actions) {
  const termDay = 54, pct = Math.round(termDay / 90 * 100), r = 31, c = 2 * Math.PI * r;
  return `<section class="hero"><div class="hero-bg" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="hero-main"><div class="eyebrow"><span class="live"><i></i>Live</span><span>Session ${h(D.SCHOOL.year)}</span></div>
      <h1>${h(title)}</h1>${sub ? `<p>${sub}</p>` : ""}<div class="hero-actions">${actions}</div></div>
    <div class="hero-side" aria-hidden="true"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="${r}" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="7"/><circle class="rg" cx="38" cy="38" r="${r}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 38 38)"/><text x="38" y="38" text-anchor="middle" dominant-baseline="central" class="hero-ring-t">${pct}%</text></svg><div><b>First Term</b><small>Week ${Math.ceil(termDay / 5)} of 18</small></div></div></section>`;
}
function pageHead(crumb, title, sub, actions = "") { if (crumb === "Overview") return hero(title, sub, actions); return `<div class="page-head"><div><div class="crumbs">${h(crumb)}</div><h1>${h(title)}</h1>${sub ? `<p>${sub}</p>` : ""}</div><div class="actions">${actions}</div></div>`; }
function kpi(label, value, icon, tone, foot, spark, key) { key = key || (typeof kpiKey === "function" ? kpiKey(label) : ""); return `<div class="card kpi${key ? " kpi-link" : ""}"${key ? ` data-kpi="${key}" role="button" tabindex="0" aria-label="Open ${h(label)} list"` : ""}><div class="k-top">${h(label)}<span class="k-ic ${tone}">${ic(icon)}</span></div><div class="k-val">${value}</div><div class="k-foot">${foot || ""}</div>${spark || ""}</div>`; }

/* ================= DASHBOARDS ================= */
function vDashboard() {
  if (S.role === "admin") return dashAdmin();
  if (S.role === "headmaster") return Lms.headDash();
  if (S.role === "teacher") return dashTeacher();
  return dashLearner();
}
function dailyRate(i, list = D.students) { const act = list.filter(s => s.status === "Active" && s.att[i] !== "-"); if (!act.length) return 0; const p = act.filter(s => "PT".includes(s.att[i])).length; return Math.round(p / act.length * 1000) / 10; }
const PENDING_SECS = D.pendingSecs;
function dashAdmin() {
  const act = D.students.filter(s => s.status === "Active");
  const todayRate = dailyRate(todayIdx), yRate = dailyRate(todayIdx - 1);
  const trend = D.schoolDays.slice(-20).map((d, k) => ({ label: `${d.getDate()} ${MON[d.getMonth()]}`, value: dailyRate(D.schoolDays.length - 20 + k) }));
  const oct = D.invoices.filter(i => i.month === "Oct 2026"), billed = oct.reduce((a, i) => a + i.amount, 0), coll = oct.reduce((a, i) => a + i.paid, 0);
  const defaulters = new Set(D.invoices.filter(i => i.status !== "Paid").map(i => i.studentId)).size;
  const byMonth = D.months.map(m => { const l = D.invoices.filter(i => i.month === m); return { c: l.reduce((a, i) => a + i.paid, 0), o: l.reduce((a, i) => a + i.amount - i.paid, 0) }; });
  const low = act.map(s => ({ s, p: presentPct(s.att) })).filter(x => x.p < 82).sort((a, b) => a.p - b.p).slice(0, 6);
  const top = act.map(s => ({ s, r: resultOf(2, s) })).sort((a, b) => b.r.pct - a.r.pct).slice(0, 5);
  const strength = Array.from({ length: 10 }, (_, i) => ({ label: `Grade ${i + 1}`, value: D.students.filter(s => s.grade === i + 1).length, color: "var(--c1)" }));
  const absentToday = act.filter(s => s.att[todayIdx] === "A").length;
  return pageHead("Overview", `Good morning, ${USERS.admin.name}`, `${fmtD(D.TODAY)} 2026 · Here is what needs attention today.`, `<button class="btn" data-go="attendance">${ic("check")}Attendance</button><button class="btn primary" data-act="addStudent">${ic("plus")}New admission</button>`) + `
  <div class="grid g-kpi">
    ${kpi("Active students", act.length, "users", "tone-brand", `<span class="delta up">+18</span> new admissions this term`, C.spark([34,27,22,15,9,4,0].map(x => act.length - x)), "students")}
    ${kpi("Present today", `${todayRate}<small>%</small>`, "check", "tone-info", `<span class="delta ${todayRate >= yRate ? "up" : "down"}">${todayRate >= yRate ? "+" : ""}${(todayRate - yRate).toFixed(1)}</span> vs yesterday · ${absentToday} absent`, C.spark(trend.slice(-8).map(t => t.value), "var(--info)"), "present")}
    ${kpi("Fee collected (Oct)", rsK(coll), "cash", "tone-brand", `${Math.round(coll / billed * 100)}% of ${rsK(billed)} billed`, "", "fees|got")}
    ${kpi("Fee defaulters", defaulters, "alert", "tone-bad", `${rsK(billed - coll)} outstanding for October`, "", "defaulters")}
  </div>
  <div class="grid g-2-1">
    <div class="card"><div class="card-h"><div><h3>Daily attendance, last 4 weeks</h3><div class="sub">Share of active students marked present or late</div></div><div class="legend"><span><i style="background:var(--brand)"></i>Attendance</span><span><i style="background:var(--accent)"></i>School target 90%</span></div></div><div class="card-b">${C.area(trend, { min: 80, max: 100, suffix: "%", target: 90, targetLabel: "Target 90%", label: "Attendance trend" })}</div></div>
    <div class="card"><div class="card-h"><div><h3>Attendance not marked</h3><div class="sub">Today, by 10:00 AM</div></div><span class="pill warn">${PENDING_SECS.length} sections</span></div>
      <div class="card-b list">${PENDING_SECS.map(id => { const sec = secById(id); return `<div class="li">${av(sec.classTeacher.name, sec.classTeacher.color, "sm")}<div class="grow"><b>Grade ${sec.grade}-${sec.name}</b><small>Class teacher: ${h(sec.classTeacher.name)} · Room ${sec.room}</small></div><button class="btn sm" data-remind="${h(sec.classTeacher.name)}">Remind</button></div>`; }).join("")}
      <div class="li"><span class="k-ic tone-brand" style="width:28px;height:28px;border-radius:8px;display:grid;place-items:center">${ic("ok")}</span><div class="grow"><b>${D.sections.length - PENDING_SECS.length} sections done</b><small>All others submitted on time</small></div></div></div></div>
  </div>
  <div class="grid g-3">
    <div class="card"><div class="card-h"><div><h3>Fee collection</h3><div class="sub">Collected vs outstanding, by month</div></div></div><div class="card-b">${C.bars(D.months.map(m => m.slice(0, 3)), [{ name: "Collected", color: "var(--brand)", values: byMonth.map(m => m.c) }, { name: "Outstanding", color: "var(--accent)", values: byMonth.map(m => m.o) }], { stacked: true, fmt: (v, f) => f ? rs(v) : rsK(v), width: 360, height: 240, label: "Fee collection" })}<div class="legend" style="margin-top:8px"><span><i style="background:var(--brand)"></i>Collected</span><span><i style="background:var(--accent)"></i>Outstanding</span></div></div></div>
    <div class="card"><div class="card-h"><div><h3>Students by grade</h3><div class="sub">${D.students.length} enrolled in ${D.sections.length} sections</div></div></div><div class="card-b">${C.hbars(strength, { labelW: "64px" })}</div></div>
    <div class="card"><div class="card-h"><div><h3>Coming up</h3><div class="sub">November 2026</div></div></div><div class="card-b list">${D.events.map(e => `<div class="li"><div class="date-tile"><i>${e.m}</i><b>${e.d}</b></div><div class="grow"><b>${h(e.title)}</b><small>${h(e.tag)}</small></div></div>`).join("")}</div></div>
  </div>
  <div class="grid g-1-1">
    <div class="card"><div class="card-h"><div><h3>Low attendance alerts</h3><div class="sub">Below 82% over the last 8 weeks</div></div><button class="btn sm ghost" data-go="students">View all ${ic("arrow")}</button></div><div class="card-b list">${low.map(x => `<div class="li click" data-student="${x.s.id}" style="cursor:pointer">${av(x.s.name, x.s.color, "sm")}<div class="grow"><b>${h(x.s.name)}</b><small>Grade ${x.s.grade}-${x.s.section} · Roll ${x.s.roll}</small></div><div style="width:120px" class="meter ${x.p < 75 ? "bad" : "warn"}"><i style="width:${x.p}%"></i></div><b class="num" style="width:48px;text-align:right">${x.p}%</b></div>`).join("")}</div></div>
    <div class="card"><div class="card-h"><div><h3>Top performers</h3><div class="sub">First Term Examination, all grades</div></div><span class="k-ic tone-accent" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${ic("trophy")}</span></div><div class="card-b list">${top.map((x, i) => `<div class="li" data-student="${x.s.id}" style="cursor:pointer"><b class="mono" style="width:22px;color:var(--ink-3)">${i + 1}</b>${av(x.s.name, x.s.color, "sm")}<div class="grow"><b>${h(x.s.name)}</b><small>Grade ${x.s.grade}-${x.s.section}</small></div><span class="tag">${x.r.grade[1]}</span><b class="num" style="width:56px;text-align:right">${x.r.pct}%</b></div>`).join("")}</div></div>
  </div>`;
}
function nowPeriod() { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); return D.PERIODS.findIndex(p => p[0] !== "BREAK" && m >= toMin(p[0]) && m < toMin(p[1])); }
const toMin = t => { const [a, b] = t.split(":").map(Number); return a * 60 + b; };
const fmt12 = t => { let [a, b] = t.split(":").map(Number); const ap = a >= 12 ? "PM" : "AM"; a = a % 12 || 12; return `${a}:${String(b).padStart(2, "0")} ${ap}`; };
function teacherDay(day) { const out = []; D.sections.forEach(sec => D.timetable[sec.id][day].forEach((c, pi) => { if (c && c !== "off" && c.teacher && c.teacher.id === meTeacher.id) out.push({ pi, sec, c }); })); return out.sort((a, b) => a.pi - b.pi); }
function dashTeacher() {
  const secs = myTeachSections(), studs = myStudents(), today = teacherDay("Fri"), np = nowPeriod();
  const pairs = teachPairs(), subs = allMySubjects();
  const avgBySec = pairs.map(p => { const l = D.students.filter(s => s.secId === p.sec); return l.length ? Math.round(l.reduce((a, s) => a + (D.marks["2|" + s.id][p.subject] || 0), 0) / l.length * 10) / 10 : 0; });
  return pageHead("Overview", `Assalam-o-Alaikum, ${meTeacher.name.split(" ")[0]} sahib`, `${fmtD(D.TODAY)} · ${today.length} periods today · ${h(subs.join(", "))}`, `<button class="btn" data-go="exams">${ic("edit")}Enter marks</button><button class="btn primary" data-go="attendance">${ic("check")}Mark attendance</button>`) + `
  <div class="grid g-kpi k5">
    ${kpi("Subjects taught", subs.length, "book", "tone-accent", subs.map(h).join(", "), "", "mySubjects")}
    ${kpi("My sections", secs.length, "teacher", "tone-brand", secs.map(s => s.id).join(", "))}
    ${kpi("Students taught", studs.length, "users", "tone-info", `Across Grades ${[...new Set(secs.map(s => s.grade))].join(", ")}`)}
    ${kpi("Periods this week", meTeacher.periods, "clock", "tone-accent", `${today.length} today, Friday`)}
    ${kpi("Marks pending", secs.length, "exam", "tone-bad", `Second Monthly Test closes 4 Nov`)}
  </div>
  <div class="grid g-2-1">
    <div class="card"><div class="card-h"><div><h3>Today's classes</h3><div class="sub">Friday timetable</div></div></div><div class="card-b list">${today.length ? today.map(x => { const p = D.PERIODS[x.pi]; const now = x.pi === np; return `<div class="li"><div class="mono" style="width:86px;font-size:12px;color:var(--ink-3)">${fmt12(p[0])}<br>${fmt12(p[1])}</div><div class="slot ${now ? "now" : ""}" style="flex:1;color:var(--c1)"><b>Grade ${x.sec.grade}-${x.sec.name} · ${h(x.c.subject)}</b><small>Room ${x.sec.room} · Period ${x.pi < 4 ? x.pi + 1 : x.pi}</small></div>${now ? `<span class="pill warn">Now</span>` : ""}</div>`; }).join("") : `<div class="empty">No classes today.</div>`}</div></div>
    <div class="card"><div class="card-h"><div><h3>First Term average</h3><div class="sub">${h(subs.join(", "))}, out of 100</div></div></div><div class="card-b">${C.hbars(pairs.map((p, i) => ({ label: secById(p.sec).label + (subs.length > 1 ? " · " + abbr(p.subject) : ""), value: avgBySec[i], color: avgBySec[i] >= 70 ? "var(--good)" : avgBySec[i] >= 60 ? "var(--warn)" : "var(--bad)" })), { max: 100, labelW: "86px" })}</div></div>
  </div>
  <div class="grid g-1-1">
    <div class="card"><div class="card-h"><h3>Needs your attention</h3></div><div class="card-b list">
      <div class="li"><span class="k-ic tone-bad" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${ic("exam")}</span><div class="grow"><b>Enter Second Monthly Test marks</b><small>${secs.length} sections · closes Wednesday 4 Nov</small></div><button class="btn sm" data-go="exams">Open</button></div>
      ${Lms.teacherToGrade() ? `<div class="li"><span class="k-ic tone-info" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${ic("edit")}</span><div class="grow"><b>${Lms.teacherToGrade()} hand-ins waiting for marks</b><small>Assignments you posted</small></div><button class="btn sm" data-go="lms">Grade</button></div>` : ""}
      <div class="li"><span class="k-ic tone-accent" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${ic("users")}</span><div class="grow"><b>Parent-Teacher Meeting</b><small>Saturday 7 Nov, 9:00 AM to 12:30 PM</small></div></div>
      <div class="li"><span class="k-ic tone-info" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${ic("alert")}</span><div class="grow"><b>${studs.filter(s => presentPct(s.att) < 80).length} students below 80% attendance</b><small>In your sections</small></div><button class="btn sm" data-go="students">View</button></div>
    </div></div>
    <div class="card"><div class="card-h"><h3>Latest notices</h3><button class="btn sm ghost" data-go="notices">All ${ic("arrow")}</button></div><div class="card-b list">${D.notices.filter(n => ["Everyone","Teachers"].includes(n.audience)).slice(0, 3).map(n => `<div class="li"><div class="grow"><b>${h(n.title)}</b><small>${h(n.by)} · ${n.on}</small></div>${n.urgent ? `<span class="pill warn">Important</span>` : ""}</div>`).join("")}</div></div>
  </div>`;
}
function childSwitch() { if (S.role !== "parent") return ""; return `<div class="seg" role="group" aria-label="Child">${myKids.length < 2 ? "" : myKids.map(c => `<button data-child="${c.id}" aria-pressed="${S.child === c.id}">${h(c.name.split(" ")[0])} · ${c.grade}-${c.section}</button>`).join("")}</div>`; }
function dashLearner() {
  const st = viewChild(), sec = secById(st.secId), r = resultOf(2, st), att = presentPct(st.att), pos = positions(2, st.secId);
  const inv = D.invoices.filter(i => i.studentId === st.id), oct = inv.find(i => i.month === "Oct 2026");
  const dayName = "Fri", np = nowPeriod();
  const today = D.timetable[st.secId][dayName].map((c, pi) => ({ c, pi })).filter(x => x.c && x.c !== "off");
  const hw = Lms.todo(st).map(a => [a.subject, a.title, Lms.nice(a.due)]);
  const first = S.role === "parent" ? USERS.parent.name.split(" ")[0] : st.name.split(" ")[0];
  return pageHead("Overview", `Welcome, ${first}`, S.role === "parent" ? `${fmtD(D.TODAY)} · Showing ${h(st.name)}, Grade ${st.grade}-${st.section}` : `${fmtD(D.TODAY)} · Grade ${st.grade}-${st.section} · Class teacher ${h(sec.classTeacher.name)}`, childSwitch()) + `
  <div class="grid g-kpi">
    ${kpi("Attendance", `${att}<small>%</small>`, "check", att >= 85 ? "tone-good" : "tone-bad", `${[...st.att].filter(c => c === "A").length} absences in 8 weeks`)}
    ${kpi("First Term result", `${r.pct}<small>%</small>`, "exam", "tone-info", `Grade <b>${r.grade[1]}</b> · ${ordinal(pos.pos[st.id])} of ${pos.n} in class`)}
    ${kpi("October fee", oct.status === "Paid" ? "Paid" : rs(oct.amount - oct.paid), "cash", oct.status === "Paid" ? "tone-good" : "tone-bad", oct.status === "Paid" ? `Receipt ${oct.receipt}` : `Due ${oct.due}`)}
    ${kpi("Homework due", hw.length, "book", "tone-accent", hw.length ? `Next: ${h(hw[0][0])}, ${hw[0][2]}` : "Nothing pending", "", "lmsA|todo")}
  </div>
  <div class="grid g-2-1">
    <div class="card"><div class="card-h"><div><h3>First Term marks by subject</h3><div class="sub">Out of 100 · class average shown in grey</div></div><button class="btn sm" data-report="${st.id}">${ic("receipt")}Report card</button></div><div class="card-b">${C.bars(r.subs.map(s => abbr(s)), [{ name: st.name.split(" ")[0], color: "var(--brand)", values: r.subs.map(s => r.m[s]) }, { name: "Class average", color: "var(--line)", values: r.subs.map(s => { const l = D.students.filter(x => x.secId === st.secId); return Math.round(l.reduce((a, x) => a + D.marks["2|" + x.id][s], 0) / l.length); }) }], { height: 230, label: "Marks by subject" })}</div></div>
    <div class="card"><div class="card-h"><div><h3>Attendance</h3><div class="sub">Last 8 weeks</div></div></div><div class="card-b"><div class="ring-wrap">${C.ring(att, { size: 128, sub: "present" })}<div class="rl">${[["P","Present","var(--good)"],["T","Late","var(--warn)"],["L","Leave","var(--info)"],["A","Absent","var(--bad)"]].map(([k, l, c]) => `<div><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${c};margin-right:8px"></i>${l} <b class="num">${[...st.att].filter(x => x === k).length}</b></div>`).join("")}</div></div><div style="margin-top:16px"><div class="hint" style="margin-bottom:6px">Last 20 school days</div><div class="streak">${[...st.att.slice(-20)].map(c => `<i class="${c === "-" ? "x" : c}" data-tip="${c === "P" ? "Present" : c === "A" ? "Absent" : c === "L" ? "Leave" : c === "T" ? "Late" : "Not marked"}"></i>`).join("")}</div></div></div></div>
  </div>
  <div class="grid g-3">
    <div class="card"><div class="card-h"><div><h3>Today</h3><div class="sub">Friday timetable</div></div></div><div class="card-b list">${today.map(x => { const p = D.PERIODS[x.pi]; return `<div class="li"><span class="mono" style="font-size:12px;color:var(--ink-3);width:62px">${fmt12(p[0])}</span><div class="slot ${x.pi === np ? "now" : ""}" style="flex:1;color:${D.SUBJ_COLOR[x.c.subject] || "var(--c1)"};padding:5px 9px"><b>${h(x.c.subject)}</b><small>${h(x.c.teacher.name)}</small></div></div>`; }).join("")}</div></div>
    <div class="card"><div class="card-h"><h3>Homework</h3><button class="btn sm ghost" data-go="lms">All ${ic("arrow")}</button></div><div class="card-b list">${!hw.length ? `<div class="empty">All caught up.</div>` : ""}${hw.slice(0, 4).map(w => `<div class="li"><span class="tag" style="color:${D.SUBJ_COLOR[w[0]]}">${h(w[0])}</span><div class="grow"><b style="font-weight:500">${h(w[1])}</b><small>Due ${w[2]}</small></div></div>`).join("")}</div></div>
    <div class="card"><div class="card-h"><h3>Notices</h3><button class="btn sm ghost" data-go="notices">All ${ic("arrow")}</button></div><div class="card-b list">${D.notices.filter(n => ["Everyone", S.role === "parent" ? "Parents" : "Students"].includes(n.audience)).slice(0, 4).map(n => `<div class="li"><div class="grow"><b>${h(n.title)}</b><small>${n.on}</small></div></div>`).join("")}</div></div>
  </div>`;
}

/* ================= STUDENTS ================= */
function filteredStudents() {
  const f = S.st, q = f.q.toLowerCase();
  let l = myStudents().filter(s => (f.grade === "all" || s.grade == f.grade) && (f.sec === "all" || s.section === f.sec) && (f.gender === "all" || s.gender === f.gender) && (f.status === "all" || s.status === f.status) && (!q || s.name.toLowerCase().includes(q) || s.admNo.toLowerCase().includes(q) || s.father.toLowerCase().includes(q)));
  const key = { name: s => s.name, roll: s => s.grade * 1000 + (s.section === "B" ? 500 : 0) + s.roll, att: s => presentPct(s.att), adm: s => s.admNo, fee: s => feeDue(s.id) }[f.sort];
  l.sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * f.dir; });
  return l;
}
const feeDue = id => D.invoices.filter(i => i.studentId === id).reduce((a, i) => a + i.amount - i.paid, 0);
function vStudents() {
  const f = S.st, all = filteredStudents(), per = 12, pages = Math.max(1, Math.ceil(all.length / per)); f.page = Math.min(f.page, pages);
  const rows = all.slice((f.page - 1) * per, f.page * per);
  const th = (k, l, cls = "") => `<th class="sortable ${cls}" data-sort="${k}">${l}${f.sort === k ? (f.dir > 0 ? " ↑" : " ↓") : ""}</th>`;
  const grades = S.role === "teacher" ? [...new Set(myTeachSections().map(s => s.grade))] : Array.from({ length: 10 }, (_, i) => i + 1);
  return pageHead("Academics", S.role === "teacher" ? "My Students" : "Students", `${all.length} of ${myStudents().length} students shown`, S.role === "admin" ? `<button class="btn primary" data-act="addStudent">${ic("plus")}New admission</button>` : "") + `
  <div class="card">
    <div class="toolbar">
      <div class="grow">${ic("search")}<input class="input" id="stQ" placeholder="Search name, admission no. or father" value="${h(f.q)}"></div>
      <select class="input" id="stGrade" aria-label="Grade"><option value="all">All grades</option>${grades.map(g => `<option value="${g}" ${f.grade == g ? "selected" : ""}>Grade ${g}</option>`).join("")}</select>
      <select class="input" id="stSec" aria-label="Section"><option value="all">All sections</option><option ${f.sec === "A" ? "selected" : ""}>A</option><option ${f.sec === "B" ? "selected" : ""}>B</option></select>
      <div class="seg" role="group" aria-label="Gender">${[["all","All"],["M","Boys"],["F","Girls"]].map(([v, l]) => `<button data-gender="${v}" aria-pressed="${f.gender === v}">${l}</button>`).join("")}</div>
      ${f.sel.size ? `<span style="margin-left:auto;display:flex;gap:8px;align-items:center"><b>${f.sel.size} selected</b><button class="btn sm" data-act="bulkNotice">${ic("mega")}Send notice</button><button class="btn sm ghost" data-act="clearSel">Clear</button></span>` : ""}
    </div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th class="c"><input type="checkbox" class="chk" id="selAll" aria-label="Select all on page" ${rows.length && rows.every(r => f.sel.has(r.id)) ? "checked" : ""}></th>${th("name","Student")}${th("adm","Admission no.")}${th("roll","Class")}<th>Guardian</th>${th("att","Attendance")}${th("fee","Fee due","r")}<th>Status</th></tr></thead>
      <tbody>${rows.length ? rows.map(s => { const p = presentPct(s.att), due = feeDue(s.id); return `<tr class="click" data-student="${s.id}"><td class="c" data-stop><input type="checkbox" class="chk" data-sel="${s.id}" aria-label="Select ${h(s.name)}" ${f.sel.has(s.id) ? "checked" : ""}></td><td><div class="who">${avS(s, "sm")}<div><b>${h(s.name)}</b><small>${s.gender === "F" ? "Girl" : "Boy"} · ${s.dob.getDate()} ${MON[s.dob.getMonth()]} ${s.dob.getFullYear()}</small></div></div></td><td class="mono">${s.admNo}</td><td>Grade ${s.grade}-${s.section} <small style="color:var(--ink-3)">· Roll ${s.roll}</small></td><td><div>${h(s.father)}</div><small class="mono" style="color:var(--ink-3)">${s.phone}</small></td><td><div style="display:flex;align-items:center;gap:8px"><div class="meter ${p < 75 ? "bad" : p < 85 ? "warn" : "good"}" style="width:70px"><i style="width:${p}%"></i></div><span class="num">${p}%</span></div></td><td class="r num">${due ? `<span style="color:var(--bad);font-weight:600">${rs(due)}</span>` : `<span style="color:var(--ink-3)">Nil</span>`}</td><td>${s.status === "Active" ? `<span class="pill good">Active</span>` : `<span class="pill muted">Inactive</span>`}</td></tr>`; }).join("") : `<tr><td colspan="8"><div class="empty">No students match these filters. Clear the search or pick another grade.</div></td></tr>`}</tbody>
    </table></div>
    <div class="pager"><span>Showing ${all.length ? (f.page - 1) * per + 1 : 0} to ${Math.min(f.page * per, all.length)} of ${all.length}</span><div class="pg">${pagerBtns(f.page, pages, "st-page")}</div></div>
  </div>`;
}
function pagerBtns(cur, pages, key) { const out = []; const add = (p, l = p) => out.push(`<button data-${key}="${p}" ${p === cur ? 'aria-current="true"' : ""}>${l}</button>`); if (cur > 1) add(cur - 1, "‹"); for (let p = 1; p <= pages; p++) { if (p === 1 || p === pages || Math.abs(p - cur) <= 1) add(p); else if (Math.abs(p - cur) === 2) out.push(`<button disabled>…</button>`); } if (cur < pages) add(cur + 1, "›"); return out.join(""); }

/* ---------- student drawer ---------- */
function openStudent(id, tab = "overview") {
  const s = stById(id), sec = secById(s.secId), r = resultOf(2, s), p = presentPct(s.att), inv = D.invoices.filter(i => i.studentId === id);
  const body = {
    overview: `<div class="grid g-1-1"><div class="card kpi">${C.ring(p, { size: 96, stroke: 10, sub: "attendance" })}</div><div class="card kpi"><div class="k-top">First Term</div><div class="k-val">${r.pct}<small>%</small></div><div class="k-foot">Grade ${r.grade[1]} · ${r.grade[2]}</div></div></div>
      <div class="card card-b"><h3 style="font-size:15px;margin-bottom:12px">Student details</h3><div class="kv"><div><span>Admission no.</span><b class="mono">${s.admNo}</b></div><div><span>Class</span><b>Grade ${s.grade}-${s.section}, Roll ${s.roll}</b></div><div><span>Date of birth</span><b>${s.dob.getDate()} ${MON[s.dob.getMonth()]} ${s.dob.getFullYear()}</b></div><div><span>Blood group</span><b>${s.blood}</b></div><div><span>Class teacher</span><b>${h(sec.classTeacher.name)}</b></div><div><span>Room</span><b>${sec.room}</b></div></div></div>
      <div class="card card-b"><h3 style="font-size:15px;margin-bottom:12px">Guardian</h3><div class="kv"><div><span>Father's name</span><b>${h(s.father)}</b></div><div><span>Mobile</span><b class="mono">${s.phone}</b></div><div style="grid-column:1/-1"><span>Address</span><b>${h(s.address)}, Karachi</b></div></div></div>`,
    attendance: `<div class="card card-b"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="font-size:15px">Last 8 weeks</h3><span class="pill ${p >= 85 ? "good" : p >= 75 ? "warn" : "bad"}">${p}% present</span></div>${heat(s)}</div>`,
    results: `<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Subject</th>${D.exams.filter(e => e.published).map(e => `<th class="r">${h(e.short)}</th>`).join("")}</tr></thead><tbody>${r.subs.map(sub => `<tr><td>${h(sub)}</td>${D.exams.filter(e => e.published).map(e => `<td class="r num">${D.marks[e.id + "|" + s.id][sub]} / ${e.total}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div><button class="btn primary" data-report="${s.id}">${ic("receipt")}Open report card</button>`,
    fees: `<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Month</th><th>Challan</th><th class="r">Amount</th><th class="r">Paid</th><th>Status</th></tr></thead><tbody>${inv.map(i => `<tr class="click" data-challan="${i.id}"><td>${i.month}</td><td class="mono">${i.challan}</td><td class="r num">${rs(i.amount)}</td><td class="r num">${rs(i.paid)}</td><td>${feePill(i.status)}</td></tr>`).join("")}</tbody></table></div></div>`
  };
  $("#drawer").innerHTML = `<div class="drawer-h">${avS(s, "lg")}<div class="grow"><h2>${h(s.name)}</h2><small>Grade ${s.grade}-${s.section} · ${s.admNo}</small></div><button class="icon-btn" data-close aria-label="Close">${ic("x")}</button></div>
    <div class="tabs" role="tablist">${[["overview","Overview"],["attendance","Attendance"],["results","Results"],["fees","Fees"]].filter(t => t[0] !== "fees" || S.role !== "teacher").map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-dtab="${k}" data-sid="${id}">${l}</button>`).join("")}</div>
    <div class="drawer-b">${body[tab]}</div>`;
  $("#drawer").classList.add("on"); $("#scrim").classList.add("on");
}
function heat(s, faces) {
  const days = D.schoolDays; let cells = `${["Mon","Tue","Wed","Thu","Fri"].map(d => `<div class="hd">${d}</div>`).join("")}`;
  const firstDow = days[0].getDay(); for (let i = 1; i < firstDow; i++) cells += `<div></div>`;
  const dp = s.dayPhotos || {};
  days.forEach((d, i) => { const c = s.att[i]; const tp = `${fmtD(d)}: ${c === "P" ? "Present" : c === "A" ? "Absent" : c === "L" ? "Leave" : c === "T" ? "Late" : "Not marked"}`;
    cells += faces && "PT".includes(c) && dp[i] ? `<div class="cell ${c} fc" data-tip="${tp}"><img class="avatar fc-av" src="${h(dp[i])}" alt="${h(s.name)} on ${fmtD(d)}"><b>${d.getDate()}</b><i>${c === "T" ? "Late" : "✓"}</i></div>` : `<div class="cell ${c === "-" ? "x" : c}" data-tip="${tp}">${d.getDate()}</div>`; });
  return `<div class="heat">${cells}</div><div class="legend" style="margin-top:12px"><span><i style="background:var(--good)"></i>Present</span><span><i style="background:var(--warn)"></i>Late</span><span><i style="background:var(--info)"></i>Leave</span><span><i style="background:var(--bad)"></i>Absent</span></div>`;
}
const closeLayers = () => { $("#side") && $("#side").classList.remove("on"); $("#drawer").classList.remove("on"); $("#modal").classList.remove("on"); $("#scrim").classList.remove("on"); };

/* ================= TEACHERS ================= */
function vTeachers() {
  const q = S.tc.toLowerCase(); const l = D.teachers.filter(t => !q || t.name.toLowerCase().includes(q) || [t.subject, ...(t.extra || []).map(e => e.subject)].some(x => x.toLowerCase().includes(q)));
  return pageHead("Academics", "Teachers", `${D.teachers.length} teaching staff across ${D.sections.length} sections`, `<div class="toolbar" style="padding:0;border:0"><div class="grow">${ic("search")}<input class="input" id="tcQ" placeholder="Search name or subject" value="${h(S.tc)}"></div>${S.role === "admin" || S.role === "headmaster" ? `<button class="btn primary" data-tadd>${ic("plus")}Add teacher</button>` : ""}</div>`) + `
  <div class="people">${l.map(t => `<div class="card person"><div class="ph">${avS(t, "")}<div><b>${h(t.name)}</b><small>${h(t.empNo)} · ${h(t.qual)}</small></div></div>
    <div class="chips">${S.role !== "teacher" && Staff.person(t.id) ? Staff.typePill(Staff.person(t.id).type) : ""}<span class="tag" style="color:${D.SUBJ_COLOR[t.subject]}">${h(t.subject)}</span>${(t.extra || []).map(e => `<span class="tag" style="color:${D.SUBJ_COLOR[e.subject]}">${h(e.subject)} · ${e.sec}${S.role === "admin" || S.role === "headmaster" ? ` <button class="icon-btn" style="width:18px;height:18px;border:0;background:none" data-ts-del="${t.id}|${e.sec}|${h(e.subject)}" aria-label="Remove ${h(e.subject)}">×</button>` : ""}</span>`).join("")}${t.classes.slice(0, 4).map(c => `<span class="tag">${c.replace("Grade ", "")}</span>`).join("")}${t.classes.length > 4 ? `<span class="tag">+${t.classes.length - 4}</span>` : ""}</div>
    <div class="stats"><div><b>${t.classes.length}</b><span>Sections</span></div><div><b>${[...new Set(t.classes.map(c => +c.match(/\d+/)[0]))].sort((x, y) => x - y).filter((g, i, arr) => i === 0 || i === arr.length - 1).join("–") || "—"}</b><span>Grades</span></div><div><b>${2026 - t.joined}</b><span>Years</span></div></div>
    <div class="pf"><span class="mono">${t.phone}</span>${S.role === "admin" || S.role === "headmaster" ? `<button class="btn sm" data-ts-add="${t.id}">${ic("plus")}Assign subject</button>` : ""}<span class="pill ${t.classes.length > 8 ? "warn" : "good"}">${t.classes.length > 8 ? "Heavy load" : "Normal load"}</span></div></div>`).join("")}</div>`;
}

/* ================= ATTENDANCE ================= */
function vAttendance() {
  if (S.role === "student" || S.role === "parent") {
    const st = viewChild(), p = presentPct(st.att), months = {};
    D.schoolDays.forEach((d, i) => { const k = MON[d.getMonth()]; (months[k] = months[k] || []).push(st.att[i]); });
    return pageHead("Attendance", S.role === "parent" ? "Attendance" : "My Attendance", `${h(st.name)} · Grade ${st.grade}-${st.section}`, childSwitch()) + `
    <div class="grid g-2-1"><div class="card"><div class="card-h"><h3>Day by day</h3><span class="pill ${p >= 85 ? "good" : "warn"}">${p}% present</span></div><div class="card-b">${heat(st, true)}<p class="hint" style="margin-top:12px">The photo taken on that day shows on each date. Days marked by hand, without a photo, show only the date.</p></div></div>
    <div class="card"><div class="card-h"><h3>By month</h3></div><div class="card-b">${C.hbars(Object.entries(months).map(([m, a]) => { const v = Math.round(a.filter(c => "PT".includes(c)).length / a.length * 100); return { label: m + " 2026", value: v, color: v >= 85 ? "var(--good)" : v >= 75 ? "var(--warn)" : "var(--bad)" }; }), { max: 100, suffix: "%" })}<p class="hint" style="margin-top:16px">The school requires at least 75% attendance to appear in the annual examination.</p></div></div></div>`;
  }
  const secs = S.role === "teacher" ? myTeachSections() : D.sections;
  if (!S.att.sec || !secs.some(s => s.id === S.att.sec)) S.att.sec = secs[0].id;
  const sec = secById(S.att.sec), list = D.students.filter(s => s.secId === sec.id && s.status === "Active").sort((a, b) => a.roll - b.roll);
  list.forEach(s => { if (!(s.id in S.att.marks)) S.att.marks[s.id] = s.att[todayIdx] === "-" ? "P" : s.att[todayIdx]; });
  const cnt = k => list.filter(s => S.att.marks[s.id] === k).length;
  const pend = PENDING_SECS.includes(sec.id), subm = D.submitted[sec.id];
  return pageHead("Attendance", "Mark Attendance", `${fmtD(D.TODAY)} 2026 · Grade ${sec.grade}-${sec.name} · Room ${sec.room}`, `<select class="input" id="attSec" aria-label="Section" style="width:auto">${secs.map(s => `<option value="${s.id}" ${s.id === sec.id ? "selected" : ""}>${s.label}${PENDING_SECS.includes(s.id) && !S.att.saved?.[s.id] ? " · not marked" : ""}</option>`).join("")}</select>${S.role === "headmaster" ? "" : `<button class="btn" data-act="faceEnroll">${ic("users")}Enroll faces</button><button class="btn accent" data-act="faceAtt">${ic("camera")}Mark with photos</button><button class="btn" data-act="allP">${ic("ok")}All present</button><button class="btn primary" data-act="saveAtt">${ic("check")}Save attendance</button>`}`) + `
  <div class="att-sum">${[["P","Present","var(--good)"],["A","Absent","var(--bad)"],["L","Leave","var(--info)"],["T","Late","var(--warn)"]].map(([k, l, c]) => `<div class="chipc kpi-link" data-kpi="secAtt|${k}" role="button" tabindex="0" aria-label="Open ${l} list"><i style="width:10px;height:10px;border-radius:3px;background:${c}"></i>${l}<b class="num">${cnt(k)}</b></div>`).join("")}<div class="chipc kpi-link" data-kpi="secAtt|all" role="button" tabindex="0" aria-label="Open all students">Total<b class="num">${list.length}</b></div>${pend ? `<span class="pill warn" style="align-self:center">Not submitted yet</span>` : `<span class="pill good" style="align-self:center">Submitted ${subm ? h(subm.time) + (subm.method === "face" ? " · face recognition" : "") : ""}</span>`}</div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Roll</th><th>Student</th><th>Last 10 days</th><th class="r">8-week %</th><th>Today</th></tr></thead><tbody>
  ${list.map(s => `<tr><td class="mono">${String(s.roll).padStart(2, "0")}</td><td><div class="who">${avS(s, "sm")}<div><b>${h(s.name)}</b><small class="mono">${s.admNo}${s.faces ? ` · <span style="color:var(--good)" data-tip="${s.faces} face sample${s.faces > 1 ? "s" : ""} on file">face ✓</span>` : ""}</small></div></div></td><td><div class="streak">${[...s.att.slice(-11, -1)].map(c => `<i class="${c === "-" ? "x" : c}"></i>`).join("")}</div></td><td class="r num">${presentPct(s.att)}%</td><td><div class="mark" role="group" aria-label="Status for ${h(s.name)}">${["P","A","L","T"].map(v => `<button data-mark="${s.id}" data-v="${v}" ${S.role === "headmaster" ? "disabled" : ""} aria-pressed="${S.att.marks[s.id] === v}" title="${{P:"Present",A:"Absent",L:"Leave",T:"Late"}[v]}">${v === "T" ? "LT" : v}</button>`).join("")}</div></td></tr>`).join("")}
  </tbody></table></div></div>`;
}

/* ================= EXAMS ================= */
function feePill(st) { return st === "Paid" ? `<span class="pill good">Paid</span>` : st === "Partial" ? `<span class="pill warn">Partial</span>` : st === "Overdue" ? `<span class="pill bad">Overdue</span>` : `<span class="pill bad">Unpaid</span>`; }
const abbr = s => ({ "Mathematics": "Math", "General Science": "Sci", "Science": "Sci", "Social Studies": "SST", "History & Geography": "H&G", "Computer Science": "CS", "Pakistan Studies": "Pak St", "Computer": "Comp", "Islamiat": "Isl", "Chemistry": "Chem", "Biology": "Bio", "Physics": "Phy", "English": "Eng", "Urdu": "Urdu" }[s] || s);
function vExams() {
  if (S.role === "teacher") return marksEntry();
  if (S.role === "student" || S.role === "parent") {
    const st = viewChild(); return pageHead("Results", "Results", `${h(st.name)} · Grade ${st.grade}-${st.section}`, childSwitch()) + `<div class="grid g-1-1">${D.exams.filter(e => e.published).map(e => { const r = resultOf(e.id, st), pos = positions(e.id, st.secId); return `<div class="card"><div class="card-h"><div><h3>${h(e.name)}</h3><div class="sub">${e.date} · out of ${e.total} per subject</div></div><button class="btn sm" data-report="${st.id}" data-exam="${e.id}">${ic("receipt")}Report card</button></div><div class="card-b"><div style="display:flex;gap:24px;margin-bottom:16px;flex-wrap:wrap"><div><div class="hint">Percentage</div><div class="k-val" style="font-family:var(--f-display);font-size:28px;font-weight:700">${r.pct}%</div></div><div><div class="hint">Grade</div><div style="font-family:var(--f-display);font-size:28px;font-weight:700">${r.grade[1]}</div></div><div><div class="hint">Position</div><div style="font-family:var(--f-display);font-size:28px;font-weight:700">${ordinal(pos.pos[st.id])}<small style="font-size:14px;color:var(--ink-3)"> / ${pos.n}</small></div></div></div>${C.hbars(r.subs.map(s => ({ label: s, value: r.m[s], color: r.m[s] / e.total >= .8 ? "var(--good)" : r.m[s] / e.total >= .6 ? "var(--info)" : "var(--warn)" })), { max: e.total, labelW: "120px" })}</div></div>`; }).join("")}</div>
    <div class="card card-b" style="display:flex;gap:12px;align-items:center"><span class="pill info">Upcoming</span> Second Monthly Test results will be published after review on 6 November.</div>`;
  }
  const ex = D.exams.find(e => e.id === S.ex.exam), sec = secById(S.ex.sec), list = D.students.filter(s => s.secId === sec.id);
  const pos = positions(ex.id, sec.id), rows = list.map(s => ({ s, r: resultOf(ex.id, s) })).sort((a, b) => pos.pos[a.s.id] - pos.pos[b.s.id]);
  const subs = D.subjectsFor(sec.grade), avg = Math.round(rows.reduce((a, x) => a + x.r.pct, 0) / rows.length * 10) / 10, pass = rows.filter(x => x.r.pct >= 40).length;
  const dist = D.GRADES.map(g => ({ g: g[1], n: rows.filter(x => x.r.grade[1] === g[1]).length }));
  return pageHead("Academics", "Exams & Results", `${h(ex.name)} · ${ex.date}`, `<select class="input" id="exSel" style="width:auto" aria-label="Exam">${D.exams.map(e => `<option value="${e.id}" ${e.id === ex.id ? "selected" : ""}>${h(e.name)}${e.published ? "" : " (in review)"}</option>`).join("")}</select><select class="input" id="exSec" style="width:auto" aria-label="Section">${D.sections.map(s => `<option value="${s.id}" ${s.id === sec.id ? "selected" : ""}>${s.label}</option>`).join("")}</select>${ex.published || S.role !== "headmaster" ? "" : `<button class="btn accent" data-act="publish">${ic("ok")}Approve and publish</button>`}`) + `
  <div class="grid g-kpi">${kpi("Class average", `${avg}<small>%</small>`, "exam", "tone-brand", `${sec.label}`)}${kpi("Passed", `${pass}<small>/${rows.length}</small>`, "ok", "tone-info", `${Math.round(pass / rows.length * 100)}% pass rate`)}${kpi("Highest", `${rows[0].r.pct}<small>%</small>`, "trophy", "tone-accent", h(rows[0].s.name))}${kpi("Status", ex.published ? "Published" : "In review", "shield", ex.published ? "tone-good" : "tone-bad", ex.published ? "Visible to students and parents" : "Teachers are entering marks")}</div>
  <div class="grid g-2-1">
    <div class="card"><div class="card-h"><div><h3>Result sheet</h3><div class="sub">Click a student to open the report card</div></div></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th class="c">Pos</th><th>Student</th>${subs.map(s => `<th class="r" title="${h(s)}">${abbr(s)}</th>`).join("")}<th class="r">Total</th><th class="r">%</th><th class="c">Grade</th></tr></thead><tbody>${rows.map(x => `<tr class="click" data-report="${x.s.id}" data-exam="${ex.id}"><td class="c"><b class="mono">${pos.pos[x.s.id]}</b></td><td><div class="who" style="min-width:150px">${av(x.s.name, x.s.color, "sm")}<b>${h(x.s.name)}</b></div></td>${subs.map(s => `<td class="r num" style="${x.r.m[s] < ex.total * .4 ? "color:var(--bad);font-weight:700" : ""}">${x.r.m[s]}</td>`).join("")}<td class="r num"><b>${x.r.obt}</b><small style="color:var(--ink-3)">/${x.r.tot}</small></td><td class="r num">${x.r.pct}</td><td class="c"><span class="tag">${x.r.grade[1]}</span></td></tr>`).join("")}</tbody></table></div></div>
    <div class="card"><div class="card-h"><div><h3>Grade distribution</h3><div class="sub">${rows.length} students</div></div></div><div class="card-b">${C.bars(dist.map(d => d.g), [{ name: "Students", color: "var(--brand)", values: dist.map(d => d.n) }], { width: 360, height: 220, label: "Grade distribution" })}<div class="list" style="margin-top:12px">${D.GRADES.map(g => `<div class="li" style="padding:6px 0"><span class="tag" style="width:32px;text-align:center">${g[1]}</span><div class="grow"><small style="margin:0">${g[2]}</small></div><span class="mono" style="font-size:12px;color:var(--ink-3)">${g[0]}%+</span></div>`).join("")}</div></div></div>
  </div>`;
}
function marksEntry() {
  const secs = myTeachSections(); if (!secs.some(s => s.id === S.ex.sec)) S.ex.sec = secs[0].id;
  const sec = secById(S.ex.sec), ex = D.exams[2], list = D.students.filter(s => s.secId === sec.id).sort((a, b) => a.roll - b.roll);
  S.mk = S.mk || {}; list.forEach(s => { const k = ex.id + "|" + s.id; if (!(k in S.mk)) S.mk[k] = D.marks[k][mySubj(sec.id)] == null ? "" : String(D.marks[k][mySubj(sec.id)]); });
  const vals = list.map(s => parseFloat(S.mk[ex.id + "|" + s.id])).filter(v => !isNaN(v) && v <= ex.total);
  const filled = vals.length;
  return pageHead("My Work", "Marks Entry", `${h(ex.name)} · ${h(mySubj(sec.id))} · out of ${ex.total} · closes Wed 4 Nov`, `<select class="input" id="mkSec" style="width:auto" aria-label="Section">${secs.map(s => `<option value="${s.id}" ${s.id === sec.id ? "selected" : ""}>${s.label}</option>`).join("")}</select>${mySubjects(sec.id).length > 1 ? `<select class="input" id="mkSubj" style="width:auto" aria-label="Subject">${mySubjects(sec.id).map(x => `<option ${x === mySubj(sec.id) ? "selected" : ""}>${h(x)}</option>`).join("")}</select>` : ""}<button class="btn primary" data-act="saveMarks">${ic("check")}Save marks</button>`) + `
  <div class="grid g-kpi">${kpi("Entered", `${filled}<small>/${list.length}</small>`, "edit", filled === list.length ? "tone-brand" : "tone-accent", filled === list.length ? "All marks entered" : `${list.length - filled} left`)}${kpi("Class average", vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : "—", "exam", "tone-info", `out of ${ex.total}`)}${kpi("Highest", vals.length ? Math.max(...vals) : "—", "trophy", "tone-accent", "")}${kpi("Below pass (10)", vals.filter(v => v < 10).length, "alert", "tone-bad", "Pass mark is 40%")}</div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Roll</th><th>Student</th><th class="r">First Term (100)</th><th class="r">Monthly Test (25)</th><th>Note</th></tr></thead><tbody>${list.map(s => { const k = ex.id + "|" + s.id, v = S.mk[k], n = parseFloat(v), bad = v !== "" && (isNaN(n) || n < 0 || n > ex.total); return `<tr><td class="mono">${String(s.roll).padStart(2, "0")}</td><td><div class="who">${av(s.name, s.color, "sm")}<b>${h(s.name)}</b></div></td><td class="r num">${D.marks["2|" + s.id][mySubj(sec.id)] ?? "—"}</td><td class="r"><input class="input mk num ${bad ? "err" : ""}" data-mk="${k}" value="${h(v)}" inputmode="decimal" aria-label="Marks for ${h(s.name)}" placeholder="—"></td><td>${bad ? `<span class="err-msg">Enter 0 to ${ex.total}</span>` : v === "" ? `<span class="pill muted">Not entered</span>` : n < 10 ? `<span class="pill bad">Below pass</span>` : ""}</td></tr>`; }).join("")}</tbody></table></div></div>`;
}
function reportCard(sid, exId = 2) {
  const s = stById(sid), r = resultOf(exId, s), sec = secById(s.secId), pos = positions(exId, s.secId), p = presentPct(s.att);
  const ex = r.ex;
  openModal(`Report card · ${h(s.name)}`, `<div class="doc">
    <div class="doc-h"><span class="logo">IM</span><div style="flex:1"><h3>${h(D.SCHOOL.name)}</h3><small>${h(D.SCHOOL.campus)} · Progress Report · Session ${D.SCHOOL.year}</small></div><div style="text-align:right"><small>${h(ex.name)}</small><div class="grade">${r.grade[1]}</div></div></div>
    <div class="sum"><div><span>Student</span><b style="font-size:14px">${h(s.name)}</b></div><div><span>Class</span><b>${s.grade}-${s.section}</b></div><div><span>Roll / Adm.</span><b style="font-size:13px">${s.roll} · ${s.admNo}</b></div><div><span>Father</span><b style="font-size:13px">${h(s.father)}</b></div></div>
    <table><thead><tr><th>Subject</th><th class="r">Total</th><th class="r">Obtained</th><th class="r">%</th><th class="c">Grade</th><th>Teacher's remarks</th></tr></thead><tbody>${r.subs.map(sub => { const pc = Math.round(r.m[sub] / ex.total * 100), g = D.gradeOf(pc); return `<tr><td>${h(sub)}</td><td class="r">${ex.total}</td><td class="r"><b>${r.m[sub]}</b></td><td class="r">${pc}</td><td class="c">${g[1]}</td><td>${g[2]}</td></tr>`; }).join("")}<tr><th>Grand total</th><th class="r">${r.tot}</th><th class="r">${r.obt}</th><th class="r">${r.pct}</th><th class="c">${r.grade[1]}</th><th>${r.grade[2]}</th></tr></tbody></table>
    <div class="sum"><div><span>Percentage</span><b>${r.pct}%</b></div><div><span>Position</span><b>${ordinal(pos.pos[s.id])} of ${pos.n}</b></div><div><span>Attendance</span><b>${p}%</b></div><div><span>Result</span><b style="color:${r.pct >= 40 ? "#A60E22" : "#3D0A12"}">${r.pct >= 40 ? "PASS" : "FAIL"}</b></div></div>
    <p style="margin:0"><b>Class teacher's comment:</b> ${r.pct >= 80 ? `${h(s.name.split(" ")[0])} is a hard-working student with excellent results. Keep it up.` : r.pct >= 60 ? `${h(s.name.split(" ")[0])} is doing well. More practice in weaker subjects will improve the grade.` : `${h(s.name.split(" ")[0])} needs regular revision at home and extra attention in class.`}</p>
    <div class="sign"><div>${h(sec.classTeacher.name)}<br>Class Teacher</div><div>Principal</div><div>Parent / Guardian</div></div></div>`, `<span class="hint">Generated by Monitor on ${fmtD(D.TODAY)} 2026</span><button class="btn primary" data-close>Done</button>`, true);
}

/* ================= TIMETABLE ================= */
const ttSecId = () => S.role === "student" ? meStudent.secId : S.tt.sec;
const teacherSlot = (d, pi) => D.sections.map(sec => ({ sec, c: D.timetable[sec.id][d][pi] })).find(x => x.c && x.c !== "off" && x.c.teacher && x.c.teacher.id === meTeacher.id);

/* Download the timetable on screen as an A4 PDF (jsPDF + autotable, loaded only when asked for) */
const loadJs = src => new Promise((ok, no) => {
  if (document.querySelector(`script[src="${src}"]`)) return ok();
  const s = document.createElement("script"); s.src = src; s.onload = ok;
  s.onerror = () => { s.remove(); no(new Error("Could not load the PDF tool. Check the internet connection and try again.")); };
  document.head.appendChild(s);
});
async function ttPdf(btn) {
  const label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin"></span>Preparing PDF…`;
  try {
    await loadJs("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
    await loadJs("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js");
    const teacherMode = S.role === "teacher", secId = ttSecId(), sec = secById(secId);
    const doc = new window.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const RED = [213, 20, 45], INK = [27, 15, 17], MUTED = [142, 122, 126];
    const title = teacherMode ? `${meTeacher.name} - Timetable` : `Timetable - ${sec.label}`;
    const sub = teacherMode ? `${meTeacher.periods} periods a week  |  ${allMySubjects().join(", ")}` : `Room ${sec.room}  |  Class teacher ${sec.classTeacher.name}`;
    // header
    doc.setFillColor(...RED); doc.roundedRect(12, 10, 11, 11, 2.5, 2.5, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text("M", 17.5, 17.6, { align: "center" });
    doc.setTextColor(...INK); doc.setFontSize(17); doc.text(title, 27, 15.2);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...MUTED); doc.text(`${sub}  |  Session 2026-27  |  Iqra Model School`, 27, 20.6);
    doc.setTextColor(...RED); doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text("MONITOR", 285, 15.2, { align: "right" });
    // table
    const body = [];
    D.PERIODS.forEach((p, pi) => {
      if (p[0] === "BREAK") { body.push([{ content: "Break\n10:40", styles: { fontStyle: "bold" } }, { content: "RECESS  |  10:40 TO 11:10", colSpan: D.DAYS.length, styles: { halign: "center", fontStyle: "bold", textColor: MUTED, fillColor: [248, 240, 241] } }]); return; }
      body.push([`Period ${pi < 4 ? pi + 1 : pi}\n${p[0]} - ${p[1]}`, ...D.DAYS.map(d => {
        if (teacherMode) { const hit = teacherSlot(d, pi); return hit ? { content: `Grade ${hit.sec.grade}-${hit.sec.name}\n${hit.c.subject}  |  ${hit.sec.room}`, busy: true } : "Free"; }
        const c = D.timetable[secId][d][pi];
        if (c === "off") return "-";
        if (c.activity) return { content: `${c.subject}\nSaturday programme`, busy: true };
        return { content: `${c.subject}\n${c.teacher.name}`, busy: true };
      })]);
    });
    doc.autoTable({
      startY: 27, margin: { left: 12, right: 12, bottom: 14 }, theme: "grid",
      head: [["Time", ...D.DAYS]], body,
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2.4, valign: "middle", halign: "center", textColor: INK, lineColor: [237, 224, 226], lineWidth: 0.2, minCellHeight: 14 },
      headStyles: { fillColor: RED, textColor: 255, fontStyle: "bold", fontSize: 10, minCellHeight: 9 },
      columnStyles: Object.assign({ 0: { cellWidth: 30, halign: "left", fillColor: [251, 246, 246] } }, ...D.DAYS.map((d, i) => ({ [i + 1]: { cellWidth: (273 - 30) / D.DAYS.length } }))),
      didParseCell: x => {
        if (x.section !== "body" || x.column.index === 0) return;
        const raw = x.cell.raw;
        if (raw && raw.busy) { x.cell.styles.fillColor = [253, 230, 233]; x.cell.styles.textColor = [107, 10, 24]; x.cell.styles.fontStyle = "bold"; }
        else if (typeof raw === "string") x.cell.styles.textColor = MUTED;
      },
    });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...MUTED);
    doc.text(`Generated by Monitor on ${fmtD(D.TODAY)} 2026  |  wpl-monitor.originssolutions.com`, 12, 203);
    const file = (teacherMode ? `Timetable-${meTeacher.name}` : `Timetable-${sec.label}`).replace(/[^A-Za-z0-9-]+/g, "-").replace(/-+/g, "-") + ".pdf";
    doc.save(file);
    toast("Timetable downloaded as PDF", "check");
  } catch (er) { toast(er.message || "Could not make the PDF", "alert"); }
  btn.disabled = false; btn.innerHTML = label;
}

function vTimetable() {
  const teacherMode = S.role === "teacher";
  let secId = ttSecId();
  const today = "Fri", np = nowPeriod();
  const cell = (d, pi) => {
    if (teacherMode) { const hit = teacherSlot(d, pi); return hit ? `<div class="slot ${d === today && pi === np ? "now" : ""}" style="color:var(--c1)"><b>Grade ${hit.sec.grade}-${hit.sec.name}</b><small>${h(hit.c.subject)} · ${hit.sec.room}</small></div>` : `<div class="off">Free</div>`; }
    const c = D.timetable[secId][d][pi]; if (c === "off") return `<div class="off">—</div>`;
    if (c.activity) return `<div class="slot" style="color:var(--c8)"><b>${h(c.subject)}</b><small>Saturday programme</small></div>`;
    return `<div class="slot ${d === today && pi === np ? "now" : ""}" style="color:${D.SUBJ_COLOR[c.subject] || "var(--c1)"}"><b>${h(c.subject)}</b><small>${h(c.teacher.name)}</small></div>`;
  };
  let g = `<div class="h">Time</div>${D.DAYS.map(d => `<div class="h" style="${d === today ? "color:var(--brand)" : ""}">${d}${d === today ? " · today" : ""}</div>`).join("")}`;
  D.PERIODS.forEach((p, pi) => { if (p[0] === "BREAK") { g += `<div class="t"><b>Break</b>10:40</div><div class="brk">RECESS · 10:40 TO 11:10</div>`; return; } g += `<div class="t"><b>Period ${pi < 4 ? pi + 1 : pi}</b>${p[0]}–${p[1]}</div>` + D.DAYS.map(d => `<div>${cell(d, pi)}</div>`).join(""); });
  const sec = secById(secId);
  return pageHead("Academics", teacherMode ? "My Timetable" : "Timetable", teacherMode ? `${meTeacher.periods} periods a week · ${h(ME.role === "teacher" ? allMySubjects().join(", ") : meTeacher.subject)}` : `${sec.label} · Room ${sec.room} · Class teacher ${h(sec.classTeacher.name)}`, ((S.role === "admin" || S.role === "headmaster") ? `<select class="input" id="ttSec" style="width:auto" aria-label="Section">${D.sections.map(s => `<option value="${s.id}" ${s.id === secId ? "selected" : ""}>${s.label}</option>`).join("")}</select>` : "") + `<button class="btn primary" type="button" data-tt-pdf>${ic("download")}Download PDF</button>`) + `
  <div class="card"><div class="tbl-wrap"><div class="tt">${g}</div></div></div>
  <div class="legend">${teacherMode ? "" : [...new Set(D.subjectsFor(sec.grade))].map(s => `<span><i style="background:${D.SUBJ_COLOR[s]}"></i>${h(s)}</span>`).join("")}<span><i style="background:var(--accent)"></i>Current period (outline)</span></div>`;
}

/* ================= FEES ================= */
function vFees() {
  if (S.role === "student" || S.role === "parent") {
    const st = viewChild(), inv = D.invoices.filter(i => i.studentId === st.id), due = inv.reduce((a, i) => a + i.amount - i.paid, 0);
    return pageHead("Account", "Fees", `${h(st.name)} · Grade ${st.grade}-${st.section} · Monthly tuition ${rs(D.feeFor(st.grade))}`, childSwitch()) + `
    <div class="grid g-kpi">${kpi("Outstanding", due ? rs(due) : "Nil", "cash", due ? "tone-bad" : "tone-good", due ? "Please pay by the due date to avoid a late fine of Rs 500" : "All fees cleared")}${kpi("Paid this session", rs(inv.reduce((a, i) => a + i.paid, 0)), "ok", "tone-info", `${inv.filter(i => i.status === "Paid").length} of ${inv.length} challans`)}${kpi("Next challan", "Nov 2026", "cal", "tone-accent", "Due 10 November")}${kpi("Monthly fee", rs(D.feeFor(st.grade)), "receipt", "tone-brand", "Tuition, Grade " + st.grade)}</div>
    <div class="card"><div class="card-h"><h3>Fee challans</h3><span class="sub">Tap a challan to view it</span></div><div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Month</th><th>Challan no.</th><th>Due date</th><th class="r">Amount</th><th class="r">Paid</th><th>Status</th><th></th></tr></thead><tbody>${inv.slice().reverse().map(i => `<tr class="click" data-challan="${i.id}"><td><b>${i.month}</b></td><td class="mono">${i.challan}</td><td>${i.due}</td><td class="r num">${rs(i.amount)}</td><td class="r num">${rs(i.paid)}</td><td>${feePill(i.status)}</td><td class="r"><button class="btn sm">View</button></td></tr>`).join("")}</tbody></table></div></div>`;
  }
  const f = S.fee, q = f.q.toLowerCase();
  const monthInv = D.invoices.filter(i => i.month === f.month), billed = monthInv.reduce((a, i) => a + i.amount, 0), coll = monthInv.reduce((a, i) => a + i.paid, 0);
  let l = monthInv.filter(i => (f.status === "all" || (f.status === "due" ? i.status !== "Paid" : i.status === "Paid"))).map(i => ({ i, s: stById(i.studentId) })).filter(x => !q || x.s.name.toLowerCase().includes(q) || x.i.challan.toLowerCase().includes(q));
  l.sort((a, b) => (a.i.status === "Paid") - (b.i.status === "Paid") || a.s.grade - b.s.grade);
  const per = 12, pages = Math.max(1, Math.ceil(l.length / per)); f.page = Math.min(f.page, pages); const rows = l.slice((f.page - 1) * per, f.page * per);
  const byGrade = Array.from({ length: 10 }, (_, g) => { const li = monthInv.filter(i => stById(i.studentId).grade === g + 1); const b = li.reduce((a, i) => a + i.amount, 0); return { label: `Grade ${g + 1}`, value: Math.round(li.reduce((a, i) => a + i.paid, 0) / b * 100) }; });
  return pageHead("Finance", "Fees", `${f.month} · ${monthInv.length} challans issued`, `<select class="input" id="feeMonth" style="width:auto" aria-label="Month">${D.months.map(m => `<option ${m === f.month ? "selected" : ""}>${m}</option>`).join("")}</select>${S.role === "admin" ? `<button class="btn primary" data-act="genChallans">${ic("receipt")}Generate Nov challans</button>` : ""}`) + `
  <div class="grid g-kpi">${kpi("Billed", rsK(billed), "receipt", "tone-info", `${monthInv.length} challans`)}${kpi("Collected", rsK(coll), "cash", "tone-brand", `<span class="delta up">${Math.round(coll / billed * 100)}%</span> of billed`)}${kpi("Outstanding", rsK(billed - coll), "alert", "tone-bad", `${monthInv.filter(i => i.status !== "Paid").length} students`)}${kpi("Partially paid", monthInv.filter(i => i.status === "Partial").length, "cash", "tone-accent", "Balance carried to next challan")}</div>
  <div class="grid g-2-1">
    <div class="card"><div class="toolbar"><div class="grow">${ic("search")}<input class="input" id="feeQ" placeholder="Search student or challan no." value="${h(f.q)}"></div><div class="seg" role="group" aria-label="Status">${[["all","All"],["due","Unpaid"],["paid","Paid"]].map(([v, t]) => `<button data-fst="${v}" aria-pressed="${f.status === v}">${t}</button>`).join("")}</div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Challan</th><th>Student</th><th class="r">Amount</th><th class="r">Balance</th><th>Status</th><th class="r">Action</th></tr></thead><tbody>${rows.map(({ i, s }) => `<tr><td class="mono">${i.challan}</td><td><div class="who" style="min-width:160px">${av(s.name, s.color, "sm")}<div><b>${h(s.name)}</b><small>Grade ${s.grade}-${s.section}</small></div></div></td><td class="r num">${rs(i.amount)}</td><td class="r num" style="${i.amount - i.paid ? "color:var(--bad);font-weight:600" : "color:var(--ink-3)"}">${rs(i.amount - i.paid)}</td><td>${feePill(i.status)}</td><td class="r"><div style="display:inline-flex;gap:6px"><button class="btn sm ghost" data-challan="${i.id}">View</button>${i.status !== "Paid" ? `<button class="btn sm" data-pay="${i.id}">Record payment</button>` : ""}</div></td></tr>`).join("") || `<tr><td colspan="6"><div class="empty">No challans match.</div></td></tr>`}</tbody></table></div>
      <div class="pager"><span>${l.length} challans</span><div class="pg">${pagerBtns(f.page, pages, "fee-page")}</div></div></div>
    <div class="card"><div class="card-h"><div><h3>Collection by grade</h3><div class="sub">${f.month}, share of billed amount</div></div></div><div class="card-b">${C.hbars(byGrade.map(b => ({ ...b, color: b.value >= 85 ? "var(--good)" : b.value >= 75 ? "var(--warn)" : "var(--bad)" })), { max: 100, suffix: "%", labelW: "64px" })}</div></div>
  </div>`;
}
function challan(id) {
  const i = D.invoices.find(x => x.id === id), s = stById(i.studentId), tu = D.feeFor(s.grade);
  const lines = [["Tuition fee", tu]]; if (i.amount > tu) lines.push(["Annual charges (stationery, lab, sports)", i.amount - tu]);
  openModal(`Fee challan · ${i.month}`, `<div class="doc">
    <div class="doc-h"><span class="logo">IM</span><div style="flex:1"><h3>${h(D.SCHOOL.name)}</h3><small>Fee Challan · Meezan Bank, Gulshan Branch · A/C 0101-0123456789</small></div>${i.status === "Paid" ? `<span class="stamp paid">PAID</span>` : `<span class="stamp">${i.status.toUpperCase()}</span>`}</div>
    <div class="sum"><div><span>Challan no.</span><b style="font-size:13px" class="mono">${i.challan}</b></div><div><span>Student</span><b style="font-size:13px">${h(s.name)}</b></div><div><span>Class</span><b>${s.grade}-${s.section}</b></div><div><span>Due date</span><b style="font-size:13px">${i.due}</b></div></div>
    <table><thead><tr><th>Description</th><th class="r">Amount (Rs)</th></tr></thead><tbody>${lines.map(l => `<tr><td>${l[0]}</td><td class="r">${l[1].toLocaleString("en-US")}</td></tr>`).join("")}<tr><th>Total payable</th><th class="r">${i.amount.toLocaleString("en-US")}</th></tr><tr><td>Paid${i.paidOn ? " on " + i.paidOn : ""}${i.receipt ? " · Receipt " + i.receipt : ""}</td><td class="r">${i.paid.toLocaleString("en-US")}</td></tr><tr><th>Balance</th><th class="r">${(i.amount - i.paid).toLocaleString("en-US")}</th></tr></tbody></table>
    <p style="margin:0;font-size:12px;color:#5b6b62">A late fine of Rs 500 applies after the due date. Fee once paid is not refundable. Keep this challan as proof of payment.</p></div>`,
    `<span class="hint">Admission no. ${s.admNo}</span><div style="display:flex;gap:8px">${S.role === "admin" && i.status !== "Paid" ? `<button class="btn" data-pay="${i.id}">Record payment</button>` : ""}<button class="btn primary" data-close>Done</button></div>`, true);
}
function payModal(id) {
  const i = D.invoices.find(x => x.id === id), s = stById(i.studentId), bal = i.amount - i.paid;
  openModal("Record payment", `<div class="li" style="border:0;padding:0">${av(s.name, s.color)}<div class="grow"><b>${h(s.name)}</b><small>${i.challan} · Grade ${s.grade}-${s.section}</small></div><div style="text-align:right"><small class="hint">Balance</small><div class="num" style="font-weight:700;font-size:18px;color:var(--bad)">${rs(bal)}</div></div></div>
    <div class="form-grid"><div class="field"><label for="payAmt">Amount received (Rs)</label><input class="input num" id="payAmt" value="${bal}" inputmode="numeric"><span class="err-msg" id="payErr" hidden></span></div>
    <div class="field"><label for="payMethod">Method</label><select class="input" id="payMethod"><option>Cash at counter</option><option>Bank challan</option><option>Online transfer (IBFT)</option><option>Cheque</option></select></div>
    <div class="field full"><label for="payNote">Note (optional)</label><input class="input" id="payNote" placeholder="e.g. paid by father at counter"></div></div>`,
    `<button class="btn" data-close>Cancel</button><button class="btn primary" data-confirm-pay="${i.id}">${ic("ok")}Save and issue receipt</button>`);
}

/* ================= NOTICES ================= */
function vNotices() {
  const aud = S.role === "admin" || S.role === "headmaster" ? S.nt : null;
  const allowed = { admin: null, headmaster: null, teacher: ["Everyone","Teachers"], student: ["Everyone","Students"], parent: ["Everyone","Parents"] }[S.role];
  const l = D.notices.filter(n => (!allowed || allowed.includes(n.audience)) && (!aud || aud === "Everyone" ? true : n.audience === aud));
  return pageHead("Campus", "Notice Board", `${l.length} notices`, S.role === "admin" || S.role === "headmaster" ? `<button class="btn primary" data-act="compose">${ic("plus")}New notice</button>` : "") + `
  ${S.role === "admin" || S.role === "headmaster" ? `<div class="seg" role="group" aria-label="Audience" style="justify-self:start">${["Everyone","Parents","Students","Teachers"].map(a => `<button data-aud="${a}" aria-pressed="${S.nt === a}">${a === "Everyone" ? "All notices" : a}</button>`).join("")}</div>` : ""}
  <div class="grid g-1-1">${l.map(n => `<article class="card notice ${n.urgent ? "urgent" : ""}"><div class="meta"><span class="tag">${n.audience}</span>${n.urgent ? `<span class="pill warn">Important</span>` : ""}<span>${n.on}</span><span>· ${h(n.by)}</span></div><h4>${h(n.title)}</h4><p>${h(n.body)}</p></article>`).join("")}</div>`;
}
function composeModal() {
  openModal("New notice", `<div class="field"><label for="ntTitle">Title</label><input class="input" id="ntTitle" placeholder="e.g. Sports Day on 28 November"></div>
    <div class="field"><label for="ntBody">Message</label><textarea class="input" id="ntBody" rows="4" placeholder="Write the details parents, students or teachers need to know"></textarea></div>
    <div class="form-grid"><div class="field"><label for="ntAud">Send to</label><select class="input" id="ntAud"><option>Everyone</option><option>Parents</option><option>Students</option><option>Teachers</option></select></div>
    <div class="field"><label>&nbsp;</label><label style="display:flex;gap:8px;align-items:center;padding-top:8px"><input type="checkbox" class="chk" id="ntUrgent"> Mark as important</label></div></div><span class="err-msg" id="ntErr" hidden>Add a title and a message before publishing.</span>`,
    `<button class="btn" data-close>Cancel</button><button class="btn primary" data-act="postNotice">${ic("mega")}Publish notice</button>`);
}

/* ================= LIBRARY ================= */
function vLibrary() {
  const total = D.books.reduce((a, b) => a + b.total, 0), out = D.books.reduce((a, b) => a + b.out, 0);
  return pageHead("Campus", "Library", `${D.books.length} titles · ${total} copies`, "") + `
  <div class="grid g-kpi">${kpi("Copies", total, "book", "tone-brand", `${D.books.length} titles`)}${kpi("Issued", out, "arrow", "tone-info", `${Math.round(out / total * 100)}% of copies`)}${kpi("Available", total - out, "ok", "tone-brand", "On the shelves")}${kpi("Overdue", overdueIssues().length, "alert", "tone-bad", "Fine Rs 10 per day")}</div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Title</th><th>Author</th><th>Category</th><th>ISBN</th><th>Availability</th><th class="r"></th></tr></thead><tbody>${D.books.map(b => { const av_ = b.total - b.out; return `<tr><td><b>${h(b.title)}</b></td><td>${h(b.author)}</td><td><span class="tag">${b.cat}</span></td><td class="mono" style="font-size:12px">${b.isbn}</td><td><div style="display:flex;gap:8px;align-items:center"><div class="meter ${av_ === 0 ? "bad" : av_ < 2 ? "warn" : "good"}" style="width:80px"><i style="width:${av_ / b.total * 100}%"></i></div><span class="num" style="font-size:12.5px">${av_} of ${b.total}</span></div></td><td class="r">${S.role === "admin" ? `<button class="btn sm" data-issue="${b.id}" ${av_ ? "" : "disabled"}>Issue</button>` : av_ ? `<button class="btn sm" data-reserve="${b.id}">Reserve</button>` : `<span class="pill muted">All issued</span>`}</td></tr>`; }).join("")}</tbody></table></div></div>`;
}

/* ================= ADD STUDENT (3 steps) ================= */
let NS = null;
function addStudent(step = 1) {
  NS = NS || { first: "", last: "", gender: "M", dob: "", grade: "6", sec: "A", father: "", phone: "", cnic: "", address: "", errs: {} };
  const e = NS.errs, fld = (id, label, val, extra = "") => `<div class="field ${extra}"><label for="${id}">${label}</label><input class="input ${e[id] ? "err" : ""}" id="${id}" value="${h(val)}">${e[id] ? `<span class="err-msg">${e[id]}</span>` : ""}</div>`;
  const steps = `<div class="steps">${["Student","Guardian","Class"].map((t, i) => `<span class="${i + 1 === step ? "on" : i + 1 < step ? "done" : ""}"><i>${i + 1 < step ? "✓" : i + 1}</i>${t}</span>${i < 2 ? '<span class="sep"></span>' : ""}`).join("")}</div>`;
  const body = step === 1 ? `<div class="form-grid">${fld("nsFirst", "First name", NS.first)}${fld("nsLast", "Last name", NS.last)}<div class="field"><label for="nsGender">Gender</label><select class="input" id="nsGender"><option value="M" ${NS.gender === "M" ? "selected" : ""}>Male</option><option value="F" ${NS.gender === "F" ? "selected" : ""}>Female</option></select></div><div class="field"><label for="nsDob">Date of birth</label><input class="input ${e.nsDob ? "err" : ""}" id="nsDob" type="date" value="${NS.dob}" max="2022-12-31">${e.nsDob ? `<span class="err-msg">${e.nsDob}</span>` : ""}</div></div>`
    : step === 2 ? `<div class="form-grid">${fld("nsFather", "Father / guardian name", NS.father)}${fld("nsPhone", "Mobile number", NS.phone)}${fld("nsCnic", "Guardian CNIC", NS.cnic)}${fld("nsAddress", "Home address", NS.address, "full")}</div><p class="hint" style="margin:0">Mobile format 03XX-XXXXXXX. CNIC format 42101-1234567-1.</p>`
    : `<div class="form-grid"><div class="field"><label for="nsGrade">Grade</label><select class="input" id="nsGrade">${Array.from({ length: 10 }, (_, i) => `<option ${NS.grade == i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></div><div class="field"><label for="nsSec">Section</label><select class="input" id="nsSec"><option ${NS.sec === "A" ? "selected" : ""}>A</option><option ${NS.sec === "B" ? "selected" : ""}>B</option></select></div></div>
      <div class="card card-b" style="box-shadow:none;background:var(--surface-2)"><div class="kv"><div><span>Student</span><b>${h(NS.first + " " + NS.last)}</b></div><div><span>Guardian</span><b>${h(NS.father)}</b></div><div><span>Monthly fee</span><b>${rs(D.feeFor(+NS.grade))}</b></div><div><span>Admission no.</span><b class="mono">EM-2026-${String(adm()).padStart(4, "0")}</b></div></div></div>
      <p class="hint" style="margin:0">Saving creates the student, guardian, login account and enrollment in one database transaction.</p>`;
  openModal("New admission", steps + body, `<button class="btn" ${step === 1 ? "data-close" : `data-ns-back="${step}"`}>${step === 1 ? "Cancel" : "Back"}</button><button class="btn primary" data-ns-next="${step}">${step === 3 ? ic("ok") + "Save admission" : "Continue " + ic("arrow")}</button>`);
}
const adm = () => 101 + D.students.length + 1;
function nsCollect(step) {
  const v = id => ($("#" + id) || {}).value?.trim() ?? ""; const e = {};
  if (step === 1) { NS.first = v("nsFirst"); NS.last = v("nsLast"); NS.gender = v("nsGender"); NS.dob = v("nsDob");
    if (!/^[A-Za-z ]{2,}$/.test(NS.first)) e.nsFirst = "Enter at least 2 letters."; if (!/^[A-Za-z ]{2,}$/.test(NS.last)) e.nsLast = "Enter at least 2 letters."; if (!NS.dob) e.nsDob = "Pick the date of birth."; }
  if (step === 2) { NS.father = v("nsFather"); NS.phone = v("nsPhone"); NS.cnic = v("nsCnic"); NS.address = v("nsAddress");
    if (NS.father.length < 3) e.nsFather = "Enter the guardian's full name."; if (!/^03\d{2}-?\d{7}$/.test(NS.phone)) e.nsPhone = "Use the format 0300-1234567."; if (!/^\d{5}-?\d{7}-?\d$/.test(NS.cnic)) e.nsCnic = "Use the format 42101-1234567-1."; if (NS.address.length < 8) e.nsAddress = "Enter the full address."; }
  if (step === 3) { NS.grade = v("nsGrade"); NS.sec = v("nsSec"); }
  NS.errs = e; return !Object.keys(e).length;
}

/* ================= modal / palette / pops ================= */
function openModal(title, body, foot, wide = false) {
  const m = $("#modal"); m.className = "modal" + (wide ? " wide" : "");
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="${h(title)}"><div class="modal-h"><h3>${title}</h3><button class="icon-btn" data-close aria-label="Close">${ic("x")}</button></div><div class="modal-b">${body}</div><div class="modal-f">${foot}</div></div>`;
  requestAnimationFrame(() => { m.classList.add("on"); $("#scrim").classList.add("on"); const f = m.querySelector("input,select,textarea"); f && f.focus(); });
}
function openCmd() {
  if (!S.role) return; const c = $("#cmd"); c.classList.add("on"); c.innerHTML = `<div class="box"><div class="q">${ic("search")}<input id="cmdQ" placeholder="Type a name, admission no. or page" autocomplete="off"><kbd class="kbd">Esc</kbd></div><div class="res" id="cmdRes"></div></div>`;
  const q = $("#cmdQ"); q.focus(); let sel = 0, items = [];
  const draw = () => {
    const t = q.value.toLowerCase().trim();
    const pages = NAV[S.role].flatMap(g => g[1]).filter(p => !t || p[1].toLowerCase().includes(t)).map(p => ({ type: "Pages", label: p[1], icon: p[2], go: () => nav(p[0]) }));
    const studs = (S.role === "admin" || S.role === "teacher" || S.role === "headmaster") && t ? myStudents().filter(s => s.name.toLowerCase().includes(t) || s.admNo.toLowerCase().includes(t)).slice(0, 6).map(s => ({ type: "Students", label: s.name, sub: `${s.grade}-${s.section} · ${s.admNo}`, icon: "student", go: () => openStudent(s.id) })) : [];
    const tch = (S.role === "admin" || S.role === "headmaster") && t ? D.teachers.filter(x => x.name.toLowerCase().includes(t) || x.subject.toLowerCase().includes(t)).slice(0, 4).map(x => ({ type: "Teachers", label: x.name, sub: x.subject, icon: "teacher", go: () => { S.tc = x.name; nav("teachers"); } })) : [];
    const acts = [{ type: "Actions", label: isDark() ? "Switch to light mode" : "Switch to dark mode", icon: isDark() ? "sun" : "moon", go: toggleTheme }].filter(a => !t || a.label.toLowerCase().includes(t));
    if (S.role === "admin" && (!t || "new admission add student".includes(t))) acts.unshift({ type: "Actions", label: "New admission", icon: "plus", go: () => { NS = null; addStudent(1); } });
    items = [...studs, ...tch, ...pages, ...acts]; sel = Math.min(sel, Math.max(0, items.length - 1));
    let last = "", out = "";
    items.forEach((it, i) => { if (it.type !== last) { out += `<div class="grp">${it.type}</div>`; last = it.type; } out += `<div class="it ${i === sel ? "sel" : ""}" data-ci="${i}">${ic(it.icon)}<span>${h(it.label)}</span>${it.sub ? `<small>${h(it.sub)}</small>` : ""}</div>`; });
    $("#cmdRes").innerHTML = out || `<div class="empty">Nothing found for “${h(q.value)}”.</div>`;
  };
  const run = i => { const it = items[i]; if (!it) return; closeCmd(); it.go(); };
  q.oninput = () => { sel = 0; draw(); };
  q.onkeydown = e => { if (e.key === "ArrowDown") { sel = Math.min(sel + 1, items.length - 1); draw(); e.preventDefault(); } else if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); } else if (e.key === "Enter") run(sel); };
  $("#cmdRes").onclick = e => { const it = e.target.closest("[data-ci]"); if (it) run(+it.dataset.ci); };
  c.onclick = e => { if (e.target === c) closeCmd(); };
  draw();
}
const closeCmd = () => $("#cmd").classList.remove("on");
function bellPop() {
  const items = S.role === "admin" ? [["alert","tone-bad",`${PENDING_SECS.length} sections have not marked attendance`,"Today, 10:00 AM"],["cash","tone-brand","Rs 48,000 collected at the counter","Today, 9:45 AM"],["users","tone-info","3 new admission enquiries","Yesterday"],["exam","tone-accent","Second Monthly Test marks 64% entered","Yesterday"]]
    : S.role === "headmaster" ? [["exam","tone-bad","Second Monthly Test results are waiting for your approval","Exam Cell"],["alert","tone-accent",`${PENDING_SECS.length} sections have not marked attendance`,"Today, 10:00 AM"],["edit","tone-info","Teachers have posted new assignments","Learning"]]
    : S.role === "teacher" ? [["exam","tone-bad","Marks entry closes Wed 4 Nov","Exam Cell"],["mega","tone-accent","Winter uniform from 2 November","Principal Office"],["users","tone-info","Parent-Teacher Meeting on Saturday 7 Nov","Coordinator"]]
    : [["exam","tone-info","First Term results are published","Exam Cell"],["cash","tone-accent","November challan issued, due 10 Nov","Accounts"],["mega","tone-brand","School closed on 9 Nov for Iqbal Day","Admin Office"]];
  return `<div class="ph">Notifications <button class="btn sm ghost" data-act="readAll">Mark all read</button></div>${items.map(i => `<div class="pi"><span class="k-ic ${i[1]}">${ic(i[0])}</span><div><b style="font-weight:600">${i[2]}</b><small>${i[3]}</small></div></div>`).join("")}`;
}
function userPop() {
  return `<div class="ph" style="flex-direction:column;align-items:flex-start;gap:2px"><span>${h(USERS[S.role].name)}</span><small style="font-weight:400;color:var(--ink-3)">${h(USERS[S.role].title)}</small></div>
  <div class="nav-label" style="color:var(--ink-3)">Sign in with another role</div>${ROLE_ORDER.filter(r => r !== S.role).map(r => `<button class="menu-i" data-switch="${r}">${ic(roleIc(r))}Sign in as ${ROLE_LABEL[r]}</button>`).join("")}
  <hr style="border:0;border-top:1px solid var(--line);margin:6px 0"><button class="menu-i" data-act="theme">${ic(isDark() ? "sun" : "moon")}${isDark() ? "Light mode" : "Dark mode"}</button><button class="menu-i" data-act="logout" style="color:var(--bad)">${ic("logout")}Sign out</button>`;
}

/* ================= dashboard card lists (click any KPI card) ================= */
const ST_NAME = { P: "Present", A: "Absent", L: "Leave", T: "Late", "-": "Not marked" };
const ST_PILL = { P: "good", A: "bad", L: "info", T: "warn", "-": "muted" };
const classKey = s => s.grade * 1000 + (s.section === "B" ? 500 : 0) + s.roll;
const secKey = sec => sec.grade * 10 + (sec.name === "B" ? 1 : 0);
const who = s => `<div class="who">${avS(s, "sm")}<div><b>${h(s.name)}</b><small class="mono">${s.admNo}</small></div></div>`;
const grp = s => `Grade ${s.grade}-${s.section} <small style="color:var(--ink-3)">· Roll ${s.roll}</small>`;
const guardian = s => `${h(s.father)}<br><small class="mono" style="color:var(--ink-3)">${s.phone}</small>`;
const muted = t => `<span style="color:var(--ink-3)">${t}</span>`;
const money = (v, bad) => v ? `<span class="num"${bad ? ' style="color:var(--bad);font-weight:600"' : ""}>${rs(v)}</span>` : muted("Nil");
const HOMEWORK = [["Mathematics","Exercise 4.3, Q1 to Q10 (Matrices)","Mon 2 Nov",1],["English","Essay: My Favourite Personality (250 words)","Tue 3 Nov",2],["Physics","Numericals 1 to 6, Chapter 3","Wed 4 Nov",3]];
const ymdOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysLate = due => Math.round((D.TODAY - new Date(due + "T00:00:00")) / 864e5);
const overdueIssues = () => (D.issues || []).filter(i => i.dueOn < D.TODAY_ISO);

/* which list each card opens: role:view:label -> "listName|filter|sort" ("*" = any role) */
const KPI_MAP = {
  "teacher:dashboard:My sections": "mySections", "teacher:dashboard:Subjects taught": "mySubjects", "teacher:dashboard:Students taught": "students|mine",
  "teacher:dashboard:Periods this week": "myPeriods", "teacher:dashboard:Marks pending": "marksPending",
  "learner:dashboard:Attendance": "myAttendance", "learner:dashboard:First Term result": "myResult|2",
  "learner:dashboard:October fee": "myFees", "learner:dashboard:Homework due": "homework",
  "admin:exams:Class average": "exam|all", "admin:exams:Passed": "exam|pass", "admin:exams:Highest": "exam|all|pct", "admin:exams:Status": "exam|all",
  "teacher:exams:Entered": "marks|all|roll", "teacher:exams:Class average": "marks|entered", "teacher:exams:Highest": "marks|entered|val", "teacher:exams:Below pass (10)": "marks|below",
  "learner:fees:Outstanding": "myFees|bal", "learner:fees:Paid this session": "myFees|got", "learner:fees:Next challan": "myFees", "learner:fees:Monthly fee": "myFees",
  "admin:fees:Billed": "fees|all|amount", "admin:fees:Collected": "fees|got", "admin:fees:Outstanding": "fees|bal|bal", "admin:fees:Partially paid": "fees|Partial|bal",
  "*:library:Copies": "books", "*:library:Issued": "books|issued", "*:library:Available": "books|available", "*:library:Overdue": "issues|overdue"
};
function kpiKey(label) {
  const r = S.role === "student" || S.role === "parent" ? "learner" : S.role === "headmaster" ? "admin" : S.role;
  return KPI_MAP[`${r}:${S.view}:${label}`] || KPI_MAP[`*:${S.view}:${label}`] || "";
}

/* each list: title, rows(), cols [key, label, render, noSort, class], optional filters, default sort, click */
const LISTS = {
  active: () => LISTS.students("active"),
  students: (mode) => ({
    title: mode === "mine" ? "Students I teach" : "Active students", sort: "cls", desc: ["att", "due"],
    rows: () => (mode === "mine" ? myStudents() : D.students).filter(s => s.status === "Active").map(s => ({ s, name: s.name, cls: classKey(s), att: presentPct(s.att), due: feeDue(s.id) })),
    filters: [["all", "All"], ["low", "Below 80% attendance"], ["due", "Fee due"]],
    filter: (r, f) => f === "all" || (f === "low" ? r.att < 80 : r.due > 0),
    cols: [["name", "Student", r => who(r.s)], ["cls", "Class", r => grp(r.s)], ["father", "Guardian", r => guardian(r.s), true],
      ["att", "Attendance", r => `<span class="num" style="${r.att < 75 ? "color:var(--bad);font-weight:600" : ""}">${r.att}%</span>`, false, "r"], ["due", "Fee due", r => money(r.due, true), false, "r"]]
  }),
  secAtt: () => { const sec = secById(S.att.sec); return {
    title: `Attendance · Grade ${sec.grade}-${sec.name}`, sort: "roll", desc: ["att"],
    filters: [["all", "All"], ["P", "Present"], ["A", "Absent"], ["L", "Leave"], ["T", "Late"]],
    filter: (r, f) => f === "all" || r.code === f,
    rows: () => D.students.filter(s => s.secId === sec.id && s.status === "Active").map(s => ({ s, name: s.name, cls: s.roll, roll: s.roll, code: S.att.marks[s.id] || "P", att: presentPct(s.att) })),
    note: "Shows the marks currently selected on the page",
    cols: [["roll", "Roll", r => `<span class="mono">${String(r.roll).padStart(2, "0")}</span>`], ["name", "Student", r => who(r.s)], ["code", "Today", r => `<span class="pill ${ST_PILL[r.code]}">${ST_NAME[r.code]}</span>`], ["att", "8-week %", r => `<span class="num">${r.att}%</span>`, false, "r"]]
  }; },
  present: () => ({
    title: "Attendance today", sort: "st", desc: ["att"],
    filters: [["all", "All"], ["A", "Absent"], ["P", "Present"], ["T", "Late"], ["L", "Leave"], ["-", "Not marked"]],
    filter: (r, f) => f === "all" || r.code === f,
    rows: () => D.students.filter(s => s.status === "Active").map(s => { const c = s.att[todayIdx]; return { s, name: s.name, cls: classKey(s), code: c, st: "ALT-P".indexOf(c) * 100000 + classKey(s), att: presentPct(s.att) }; }),
    cols: [["name", "Student", r => who(r.s)], ["cls", "Class", r => grp(r.s)], ["st", "Today", r => `<span class="pill ${ST_PILL[r.code]}">${ST_NAME[r.code]}</span>`], ["att", "8-week %", r => `<span class="num">${r.att}%</span>`, false, "r"]]
  }),
  fees: (month) => ({
    title: `Fee challans · ${month}`, sort: "paid", desc: ["amount", "paid", "bal"],
    filters: [["all", "All"], ["got", "Payment received"], ["bal", "Balance due"], ["Partial", "Partial"]],
    filter: (r, f) => f === "all" || (f === "got" ? r.paid > 0 : f === "bal" ? r.bal > 0 : r.i.status === f),
    rows: () => D.invoices.filter(i => i.month === month).map(i => { const s = stById(i.studentId); return { s, i, name: s.name, cls: classKey(s), amount: i.amount, paid: i.paid, bal: i.amount - i.paid }; }),
    total: rows => `collected ${rs(rows.reduce((a, r) => a + r.paid, 0))} · balance ${rs(rows.reduce((a, r) => a + r.bal, 0))}`,
    click: r => `data-challan="${r.i.id}"`,
    cols: [["name", "Student", r => who(r.s)], ["cls", "Class", r => `${r.s.grade}-${r.s.section}`], ["amount", "Amount", r => money(r.amount), false, "r"], ["paid", "Paid", r => money(r.paid), false, "r"],
      ["bal", "Balance", r => money(r.bal, true), false, "r"], ["status", "Status", r => feePill(r.i.status) + (r.i.receipt ? ` <small class="mono" style="color:var(--ink-3)">${r.i.receipt}</small>` : ""), true]]
  }),
  defaulters: () => ({
    title: "Fee defaulters", sort: "due", desc: ["due", "months"],
    rows: () => { const m = new Map(); D.invoices.filter(i => i.status !== "Paid").forEach(i => { const x = m.get(i.studentId) || { s: stById(i.studentId), due: 0, list: [] }; x.due += i.amount - i.paid; x.list.push(i.month.slice(0, 3)); m.set(i.studentId, x); }); return [...m.values()].map(x => ({ ...x, name: x.s.name, cls: classKey(x.s), months: x.list.length })); },
    total: rows => `outstanding ${rs(rows.reduce((a, r) => a + r.due, 0))}`,
    cols: [["name", "Student", r => who(r.s)], ["cls", "Class", r => `${r.s.grade}-${r.s.section}`], ["father", "Guardian", r => guardian(r.s), true],
      ["months", "Months due", r => `${r.months} <small style="color:var(--ink-3)">(${r.list.join(", ")})</small>`], ["due", "Outstanding", r => money(r.due, true), false, "r"]]
  }),
  mySubjects: () => ({
    title: "Subjects I teach", sort: "subj", desc: ["students", "periods", "avg"], note: "Click a row to open that section's marks entry",
    rows: () => teachPairs().map(p => { const sec = secById(p.sec), l = D.students.filter(s => s.secId === p.sec); const per = Object.values(D.timetable[p.sec]).reduce((a, day) => a + day.filter(c => c && c !== "off" && c.teacher && c.teacher.id === meTeacher.id && c.subject === p.subject).length, 0); const vals = l.map(s => D.marks["2|" + s.id][p.subject]).filter(v => v != null); return { sec, subj: p.subject, label: sec.label, cls: secKey(sec), students: l.length, periods: per, avg: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 10) / 10 : 0 }; }),
    search: r => r.label + " " + r.subj,
    click: r => `data-km-go="exams:${r.sec.id}"`,
    cols: [["subj", "Subject", r => `<b>${h(r.subj)}</b>`], ["cls", "Section", r => r.label], ["students", "Students", r => r.students, false, "r"], ["periods", "Periods / week", r => r.periods || muted("extra"), false, "r"], ["avg", "First Term avg", r => `<span class="num">${r.avg}</span>`, false, "r"]]
  }),
  mySections: () => ({
    title: "My sections", sort: "cls", desc: ["students", "periods", "avg"],
    rows: () => myTeachSections().map(sec => { const l = D.students.filter(s => s.secId === sec.id), subj = mySubj(sec.id); const per = Object.values(D.timetable[sec.id]).reduce((a, day) => a + day.filter(c => c && c !== "off" && c.teacher && c.teacher.id === meTeacher.id).length, 0); const vals = l.map(s => D.marks["2|" + s.id][subj]).filter(v => v != null); return { sec, label: sec.label, cls: secKey(sec), students: l.length, subj, periods: per, avg: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 10) / 10 : 0 }; }),
    search: r => r.label + " " + r.subj,
    click: r => `data-km-go="attendance:${r.sec.id}"`,
    cols: [["cls", "Section", r => `<b>${r.label}</b><br><small style="color:var(--ink-3)">Room ${r.sec.room}</small>`], ["subj", "My subject", r => h(r.subj)], ["students", "Students", r => r.students, false, "r"], ["periods", "Periods / week", r => r.periods, false, "r"], ["avg", "First Term avg", r => `<span class="num">${r.avg}</span>`, false, "r"], ["ct", "Class teacher", r => h(r.sec.classTeacher.name), true]],
    note: "Click a section to mark its attendance"
  }),
  myPeriods: () => ({
    title: "My periods this week", sort: "when", desc: [],
    rows: () => D.DAYS.flatMap((d, di) => teacherDay(d).map(x => ({ ...x, day: d, when: di * 100 + x.pi, label: x.sec.label, subj: x.c.subject }))),
    filters: [["all", "All"], ...D.DAYS.map(d => [d, d])], filter: (r, f) => f === "all" || r.day === f,
    search: r => `${r.day} ${r.label} ${r.subj}`,
    click: r => `data-km-go="timetable:${r.sec.id}"`,
    cols: [["when", "Day", r => `<b>${r.day}</b>`], ["pi", "Time", r => `${fmt12(D.PERIODS[r.pi][0])} – ${fmt12(D.PERIODS[r.pi][1])}`], ["label", "Section", r => h(r.label)], ["subj", "Subject", r => h(r.subj)], ["room", "Room", r => r.sec.room, true]]
  }),
  marksPending: () => ({
    title: `${D.exams[2].name} · marks status`, sort: "left", desc: ["left", "entered"],
    rows: () => myTeachSections().map(sec => { const subj = mySubj(sec.id), l = D.students.filter(s => s.secId === sec.id); const entered = l.filter(s => D.marks[D.exams[2].id + "|" + s.id][subj] != null).length; return { sec, label: sec.label, cls: secKey(sec), subj, entered, total: l.length, left: l.length - entered }; }),
    search: r => r.label + " " + r.subj,
    click: r => `data-km-go="exams:${r.sec.id}"`,
    cols: [["cls", "Section", r => `<b>${r.label}</b>`], ["subj", "Subject", r => h(r.subj)], ["entered", "Entered", r => `${r.entered} / ${r.total}`, false, "r"], ["left", "Left", r => r.left ? `<span class="pill warn">${r.left} left</span>` : `<span class="pill good">Done</span>`, false, "r"]],
    note: "Click a section to enter its marks"
  }),
  myAttendance: () => { const st = viewChild(); return {
    title: `Attendance · ${st.name}`, sort: "date", desc: ["date"],
    filters: [["all", "All"], ["A", "Absent"], ["P", "Present"], ["T", "Late"], ["L", "Leave"]], filter: (r, f) => f === "all" || r.code === f,
    rows: () => D.schoolDays.map((d, i) => ({ d, date: i, code: st.att[i], day: fmtD(d) })),
    search: r => r.day + " " + ST_NAME[r.code],
    cols: [["date", "Date", r => `${r.day} ${r.d.getFullYear()}`], ["code", "Status", r => `<span class="pill ${ST_PILL[r.code]}">${ST_NAME[r.code]}</span>`]]
  }; },
  myResult: (exId) => { const st = viewChild(), r0 = resultOf(+exId || 2, st); return {
    title: `${r0.ex.name} · ${st.name}`, sort: "pct", desc: ["m", "pct", "avg", "diff"],
    rows: () => r0.subs.map((sub, i) => { const m = r0.m[sub] || 0, l = D.students.filter(x => x.secId === st.secId), avg = Math.round(l.reduce((a, x) => a + (D.marks[r0.ex.id + "|" + x.id][sub] || 0), 0) / l.length * 10) / 10; const pct = Math.round(m / r0.ex.total * 100); return { sub, order: i, m, pct, grade: D.gradeOf(pct), avg, diff: Math.round((m - avg) * 10) / 10 }; }),
    search: r => r.sub, total: () => `total ${r0.obt} / ${r0.tot} · ${r0.pct}% · grade ${r0.grade[1]}`,
    click: () => `data-report="${st.id}" data-exam="${r0.ex.id}"`,
    cols: [["sub", "Subject", r => `<b>${h(r.sub)}</b>`], ["m", "Marks", r => `<span class="num">${r.m} / ${r0.ex.total}</span>`, false, "r"], ["pct", "%", r => `<span class="num">${r.pct}%</span>`, false, "r"], ["g", "Grade", r => `<span class="tag">${r.grade[1]}</span>`, true], ["avg", "Class avg", r => `<span class="num">${r.avg}</span>`, false, "r"], ["diff", "vs avg", r => `<span class="num" style="color:${r.diff >= 0 ? "var(--good)" : "var(--bad)"}">${r.diff >= 0 ? "+" : ""}${r.diff}</span>`, false, "r"]],
    note: "Click a row to open the report card"
  }; },
  myFees: () => { const st = viewChild(); return {
    title: `Fee challans · ${st.name}`, sort: "order", desc: ["order", "amount", "paid", "bal"],
    filters: [["all", "All"], ["got", "Paid"], ["bal", "Balance due"]], filter: (r, f) => f === "all" || (f === "got" ? r.paid > 0 : r.bal > 0),
    rows: () => D.invoices.filter(i => i.studentId === st.id).map(i => ({ i, order: i.id, month: i.month, amount: i.amount, paid: i.paid, bal: i.amount - i.paid })),
    search: r => r.month + " " + r.i.challan + " " + r.i.status, total: rows => `paid ${rs(rows.reduce((a, r) => a + r.paid, 0))} · balance ${rs(rows.reduce((a, r) => a + r.bal, 0))}`,
    click: r => `data-challan="${r.i.id}"`,
    cols: [["order", "Month", r => `<b>${r.month}</b>`], ["challan", "Challan", r => `<span class="mono">${r.i.challan}</span>`, true], ["amount", "Amount", r => money(r.amount), false, "r"], ["paid", "Paid", r => money(r.paid), false, "r"], ["bal", "Balance", r => money(r.bal, true), false, "r"], ["status", "Status", r => feePill(r.i.status), true]],
    note: "Click a challan to view it"
  }; },
  homework: () => ({
    title: "Homework due", sort: "order", desc: [],
    rows: () => HOMEWORK.map(([sub, task, due, order]) => ({ sub, task, due, order })), search: r => r.sub + " " + r.task,
    cols: [["sub", "Subject", r => `<span class="tag" style="color:${D.SUBJ_COLOR[r.sub]}">${h(r.sub)}</span>`], ["task", "Task", r => h(r.task)], ["order", "Due", r => r.due]]
  }),
  exam: () => { const ex = D.exams.find(e => e.id === S.ex.exam), sec = secById(S.ex.sec), pos = positions(ex.id, sec.id); return {
    title: `${ex.name} · ${sec.label}`, sort: "pos", desc: ["obt", "pct"],
    filters: [["all", "All"], ["pass", "Passed"], ["fail", "Failed"]], filter: (r, f) => f === "all" || (f === "pass" ? r.pct >= 40 : r.pct < 40),
    rows: () => D.students.filter(s => s.secId === sec.id).map(s => { const r = resultOf(ex.id, s); return { s, name: s.name, cls: classKey(s), pos: pos.pos[s.id], obt: r.obt, tot: r.tot, pct: r.pct, grade: r.grade }; }),
    total: rows => rows.length ? `average ${Math.round(rows.reduce((a, r) => a + r.pct, 0) / rows.length * 10) / 10}%` : "",
    click: r => `data-report="${r.s.id}" data-exam="${ex.id}"`,
    cols: [["pos", "Pos", r => `<b class="mono">${r.pos}</b>`], ["name", "Student", r => who(r.s)], ["obt", "Total", r => `<span class="num">${r.obt}</span><small style="color:var(--ink-3)">/${r.tot}</small>`, false, "r"], ["pct", "%", r => `<span class="num">${r.pct}</span>`, false, "r"], ["g", "Grade", r => `<span class="tag">${r.grade[1]}</span>`, true], ["res", "Result", r => r.pct >= 40 ? `<span class="pill good">Pass</span>` : `<span class="pill bad">Fail</span>`, true]],
    note: "Click a student to open the report card"
  }; },
  marks: () => { const sec = secById(S.ex.sec), ex = D.exams[2], subj = mySubj(sec.id); return {
    title: `${ex.name} · ${subj} · ${sec.label}`, sort: "roll", desc: ["val", "first"],
    filters: [["all", "All"], ["entered", "Entered"], ["empty", "Not entered"], ["below", "Below pass"]],
    filter: (r, f) => f === "all" || (f === "entered" ? r.has : f === "empty" ? !r.has : r.has && r.val < ex.total * .4),
    rows: () => D.students.filter(s => s.secId === sec.id).map(s => { const v = (S.mk || {})[ex.id + "|" + s.id] ?? (D.marks[ex.id + "|" + s.id][subj] ?? ""); const n = parseFloat(v); return { s, name: s.name, cls: classKey(s), roll: s.roll, has: v !== "" && !isNaN(n), val: isNaN(n) ? -1 : n, first: D.marks["2|" + s.id][subj] ?? 0 }; }),
    cols: [["roll", "Roll", r => `<span class="mono">${String(r.roll).padStart(2, "0")}</span>`], ["name", "Student", r => who(r.s)], ["first", "First Term (100)", r => `<span class="num">${r.first}</span>`, false, "r"], ["val", `Monthly Test (${ex.total})`, r => r.has ? `<b class="num" style="${r.val < ex.total * .4 ? "color:var(--bad)" : ""}">${r.val}</b>` : `<span class="pill muted">Not entered</span>`, false, "r"]]
  }; },
  books: () => ({
    title: "Library books", sort: "title", desc: ["total", "out", "avail"],
    filters: [["all", "All"], ["issued", "Issued"], ["available", "Available"], ["none", "None left"]],
    filter: (r, f) => f === "all" || (f === "issued" ? r.out > 0 : f === "available" ? r.avail > 0 : r.avail === 0),
    rows: () => D.books.map(b => ({ b, title: b.title, author: b.author, cat: b.cat, total: b.total, out: b.out, avail: b.total - b.out })),
    search: r => `${r.title} ${r.author} ${r.cat} ${r.b.isbn}`, total: rows => `${rows.reduce((a, r) => a + r.out, 0)} issued · ${rows.reduce((a, r) => a + r.avail, 0)} on the shelves`,
    cols: [["title", "Title", r => `<b>${h(r.title)}</b><br><small class="mono" style="color:var(--ink-3)">${r.b.isbn}</small>`], ["author", "Author", r => h(r.author)], ["cat", "Category", r => `<span class="tag">${h(r.cat)}</span>`], ["total", "Copies", r => r.total, false, "r"], ["out", "Issued", r => r.out, false, "r"], ["avail", "Available", r => r.avail ? `<span class="num">${r.avail}</span>` : `<span class="pill bad">0</span>`, false, "r"]]
  }),
  issues: () => ({
    title: "Issued books", sort: "late", desc: ["late"],
    filters: [["all", "All issued"], ["overdue", "Overdue"]], filter: (r, f) => f === "all" || r.late > 0,
    rows: () => (D.issues || []).map(i => { const b = D.books.find(x => x.id === i.bookId), s = stById(i.studentId); return { i, b, s, name: s.name, cls: classKey(s), title: b.title, due: i.dueOn, late: daysLate(i.dueOn) }; }),
    search: r => `${r.title} ${r.s.name} ${r.s.admNo}`, total: rows => { const late = rows.filter(r => r.late > 0); return `fine due Rs ${late.reduce((a, r) => a + r.late * 10, 0).toLocaleString("en-US")} (Rs 10 per day)`; },
    empty: "No books issued through Monitor yet. Issue one from the library list.",
    cols: [["title", "Book", r => `<b>${h(r.title)}</b>`], ["name", "Student", r => who(r.s)], ["due", "Return by", r => r.due], ["late", "Late", r => r.late > 0 ? `<span class="pill bad">${r.late} days · Rs ${r.late * 10}</span>` : `<span class="pill good">On time</span>`, false, "r"]]
  })
};

function openKpi(key) {
  const [name, f, sort] = key.split("|");
  const arg = name === "fees" ? (S.view === "fees" ? S.fee.month : "Oct 2026") : f;
  const make = LISTS[name]; if (!make) return;
  const def = make(arg);
  S.km = { key, def, sort: sort || null, dir: 1, q: "", f: def.filters && def.filters.some(x => x[0] === f) ? f : "all" };
  if (sort) S.km.dir = def.desc.includes(sort) ? -1 : 1;
  kpiModal();
}
function kpiModal() {
  const k = S.km, def = k.def; if (!def) return;
  if (!k.sort) { k.sort = def.sort; k.dir = def.desc.includes(def.sort) ? -1 : 1; }
  const all = def.rows(), qq = k.q.toLowerCase().trim();
  const text = def.search || (r => `${r.s.name} ${r.s.admNo} ${r.s.grade}-${r.s.section}`);
  const rows = all.filter(r => (!def.filter || def.filter(r, k.f)) && (!qq || text(r).toLowerCase().includes(qq)));
  const key = k.sort, tie = r => r.cls ?? r.order ?? 0;
  rows.sort((a, b) => { const x = a[key], y = b[key]; return (typeof x === "string" ? x.localeCompare(y) : (x ?? 0) - (y ?? 0)) * k.dir || tie(a) - tie(b); });
  const counts = def.filters ? Object.fromEntries(def.filters.map(([v]) => [v, all.filter(r => def.filter(r, v)).length])) : null;
  const click = def.click || (r => r.s ? `data-km-student="${r.s.id}"` : "");
  const tip = def.note || (all[0] && all[0].s ? "Click a row to open the student" : "");
  const body = `<div class="km-bar"><div class="km-q">${ic("search")}<input class="input" id="kmQ" placeholder="Search…" value="${h(k.q)}" autocomplete="off"></div>
      ${def.filters ? `<div class="seg km-seg" role="group" aria-label="Filter">${def.filters.map(([v, l]) => `<button data-km-f="${h(v)}" aria-pressed="${k.f === v}">${l} <small>${counts[v]}</small></button>`).join("")}</div>` : ""}</div>
    <div class="hint">${rows.length} of ${all.length} shown${def.total && rows.length ? " · " + def.total(rows) : ""} · click a column to sort${tip ? " · " + tip.toLowerCase() : ""}</div>
    <div class="tbl-wrap km-tbl"><table class="tbl"><thead><tr>${def.cols.map(([c, l, , noSort, cls]) => noSort ? `<th class="${cls || ""}">${l}</th>` : `<th class="sortable ${cls || ""}" data-km-sort="${c}">${l}${k.sort === c ? (k.dir > 0 ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead>
    <tbody>${rows.length ? rows.map(r => { const c = click(r); return `<tr class="${c ? "click" : ""}" ${c}>${def.cols.map(([, , fmt, , cls]) => `<td class="${cls || ""}">${fmt(r)}</td>`).join("")}</tr>`; }).join("") : `<tr><td colspan="${def.cols.length}"><div class="empty">${all.length ? "Nothing matches." : def.empty || "No records yet."}</div></td></tr>`}</tbody></table></div>`;
  const wasOpen = $("#modal").classList.contains("on"), old = $("#modal .km-tbl"), keep = wasOpen && old ? old.scrollTop : 0;
  openModal(h(def.title), body, `<span class="hint">Live data from the database</span><button class="btn primary" data-close>Close</button>`, true);
  const nt = $("#modal .km-tbl"); if (nt) nt.scrollTop = keep;
}

/* ================= saving attendance / sign out ================= */
async function saveAttendance(secId, method = "manual") {
  const sec = secById(secId), list = D.students.filter(s => s.secId === sec.id && s.status === "Active");
  const marks = {}; list.forEach(s => { marks[s.id] = S.att.marks[s.id] || "P"; });
  try {
    const r = await API.post("attendance_save", { sec_id: sec.id, marks, method });
    list.forEach(s => { s.att = s.att.slice(0, todayIdx) + marks[s.id] + s.att.slice(todayIdx + 1); });
    const i = PENDING_SECS.indexOf(sec.id); if (i >= 0) PENDING_SECS.splice(i, 1);
    D.submitted[sec.id] = { method, time: r.time };
    render(); toast(`Attendance saved for ${sec.label}: ${r.present} present, ${r.absent} absent`, "check");
    return r;
  } catch (e) { toast(e.message, "alert"); return null; }
}
function signOut() { API.post("logout", {}).catch(() => {}).finally(() => { location.hash = ""; location.reload(); }); }
const Face = window.FaceUI({ D, S, API, toast, openModal, closeLayers, render: () => render(), h, ic, av, avS, secById, saveAttendance });

/* ================= ROUTER / RENDER ================= */
const Lms = window.LMS({ D, S, API, ME, toast, openModal, closeLayers, render: () => render(), h, ic, av, avS, pageHead, kpi, C, secById, stById, presentPct, resultOf, rsK, fmtD, MON, abbr, who, classKey, secKey,
  viewChild, childSwitch, myTeachSections, meTeacher, mySubjects, allMySubjects, PENDING_SECS: () => PENDING_SECS, dailyRate });
Object.assign(LISTS, Lms.lists);
const Staff = window.STAFF({ D, S, API, ME, toast, openModal, closeLayers, render: () => render(), h, ic, av, pageHead, kpi, rs, rsK, fmtD, MON, ymd: ymdOf });
Object.assign(LISTS, Staff.lists);
const VIEWS = { staff: () => Staff.view(), lms: () => Lms.view(), roles: () => Lms.roles(), dashboard: vDashboard, students: vStudents, teachers: vTeachers, attendance: vAttendance, exams: vExams, timetable: vTimetable, fees: vFees, notices: vNotices, library: vLibrary };
function allowed(v) { return NAV[S.role].some(g => g[1].some(i => i[0] === v)); }
function nav(v) { if (location.hash !== "#" + v) location.hash = v; else { S.view = v; render(); } }
function render() {
  if (!S.role) { renderLogin(); return; }
  const want = location.hash.slice(1), prev = S.view; if (prev) scrollOf[prev] = scrollY; S.view = VIEWS[want] && allowed(want) ? want : "dashboard";
  loadTabs(); if (!S.tabs.includes(S.view)) { S.tabs.push(S.view); saveTabs(); }
  const y = scrollY, same = render.last === S.view + S.role; render.last = S.view + S.role;
  $("#root").innerHTML = shell(VIEWS[S.view]());
  document.title = "Monitor";
  if (same) scrollTo(0, y); else { scrollTo(0, scrollOf[S.view] || 0); const ct = $("#content"); if (ct) ct.classList.add("fresh"); }
  document.dispatchEvent(new CustomEvent("monitor:render", { detail: { fresh: !same, view: S.view } }));
}
addEventListener("hashchange", () => { $("#side") && $("#side").classList.remove("on"); render(); });

/* ================= EVENTS ================= */
document.addEventListener("click", e => {
  const t = e.target, q = sel => t.closest(sel);
  let el;
  if (q("[data-close]") || t.id === "scrim") { closeLayers(); return; }
  { const m = $("#tabMenu"); if (m && !m.hidden && !q("[data-tab-new]")) m.hidden = true; }
  if ((el = q("[data-tab-x]"))) { e.stopPropagation(); closeTab(el.dataset.tabX); return; }
  if ((el = q("[data-tab-new]"))) { const m = $("#tabMenu"); if (m) { m.hidden = !m.hidden; const r = el.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(r.left, innerWidth - 240)) + "px"; m.style.top = (r.bottom + 6) + "px"; } else toast("All pages are already open", "check"); return; }
  if ((el = q("[data-tt-pdf]"))) { if (!el.disabled) ttPdf(el); return; }
  if ((el = q("[data-tab-open]"))) { nav(el.dataset.tabOpen); return; }
  if ((el = q("[data-tab]"))) { nav(el.dataset.tab); return; }
  if ((el = q("[data-nav]"))) { closeLayers(); return; }
  if (q("#menuBtn")) { if (innerWidth > 900) { const a = $(".app"), on = a.classList.toggle("collapsed"); try { localStorage.setItem("monitor.collapsed", on ? "1" : "0"); } catch {} return; } $("#side").classList.toggle("on"); $("#scrim").classList.toggle("on"); return; }
  if (q("#openCmd")) { openCmd(); return; }
  if (q("#themeBtn")) { toggleTheme(); return; }
  if (q("#bellBtn")) { const p = $("#bellPop"); p.innerHTML = bellPop(); p.hidden = !p.hidden; $("#userPop").hidden = true; return; }
  if (q("#userBtn")) { const p = $("#userPop"); p.innerHTML = userPop(); p.hidden = !p.hidden; $("#bellPop").hidden = true; return; }
  if (!q(".pop")) { $$(".pop").forEach(p => p.hidden = true); }
  if ((el = q("[data-switch]"))) { sessionStorage.setItem("edumanage.loginRole", el.dataset.switch); signOut(); return; }
  if ((el = q("[data-go]"))) { nav(el.dataset.go); return; }
  if ((el = q("[data-child]"))) { S.child = +el.dataset.child; render(); return; }
  if ((el = q("[data-report]"))) { reportCard(+el.dataset.report, +(el.dataset.exam || 2)); return; }
  if ((el = q("[data-challan]")) && !q("[data-pay]")) { challan(+el.dataset.challan); return; }
  if ((el = q("[data-pay]"))) { payModal(+el.dataset.pay); return; }
  if ((el = q("[data-confirm-pay]"))) {
    const i = D.invoices.find(x => x.id === +el.dataset.confirmPay), amt = +($("#payAmt").value.replace(/,/g, "")), bal = i.amount - i.paid, er = $("#payErr");
    if (!amt || amt <= 0 || amt > bal) { er.hidden = false; er.textContent = `Enter an amount between 1 and ${bal.toLocaleString("en-US")}.`; $("#payAmt").classList.add("err"); return; }
    el.disabled = true;
    API.post("payment_record", { invoice_id: i.id, amount: amt, method: $("#payMethod").value, note: $("#payNote").value })
      .then(r => { i.paid = r.paid; i.status = r.status; i.paidOn = r.paidOn; i.receipt = r.receipt; closeLayers(); render(); toast(`Receipt ${i.receipt} issued for ${rs(amt)}`, "receipt"); })
      .catch(ex => { el.disabled = false; er.hidden = false; er.textContent = ex.message; });
    return;
  }
  if (q("[data-tadd]")) {
    const subs = Object.keys(D.SUBJ_COLOR);
    openModal("Add a teacher", `<div class="form-grid">
      <div class="field" style="grid-column:1/-1"><label for="taName">Full name</label><input class="input" id="taName" placeholder="e.g. Ayesha Siddiqui" autocomplete="off"></div>
      <div class="field"><label for="taSubj">Subject</label><select class="input" id="taSubj">${subs.map(x => `<option>${h(x)}</option>`).join("")}</select></div>
      <div class="field"><label for="taType">Staff type</label><select class="input" id="taType"><option value="Permanent">Permanent</option><option value="Visiting">Visiting</option></select></div>
      <div class="field"><label for="taPay" id="taPayL">Total monthly salary (Rs)</label><input class="input" id="taPay" type="number" min="1" placeholder="60000"></div>
      <div class="field"><label for="taGender">Gender</label><select class="input" id="taGender"><option value="F">Female</option><option value="M">Male</option></select></div>
      <div class="field"><label for="taQual">Qualification</label><input class="input" id="taQual" placeholder="M.Sc. Physics"></div>
      <div class="field"><label for="taPhone">Phone</label><input class="input" id="taPhone" placeholder="0300-1234567"></div>
      <div class="field" style="grid-column:1/-1"><label for="taImg">Photo</label><div style="display:flex;gap:12px;align-items:center"><span id="taPrev" class="avatar" style="display:grid;place-items:center;background:var(--surface-2);color:var(--ink-3)">${ic("teacher")}</span><input class="input" id="taImg" type="file" accept="image/jpeg,image/png,image/webp"></div></div>
      </div><p class="err" id="taErr" hidden style="color:var(--bad);margin:10px 0 0"></p><p class="hint" style="margin:10px 0 0">Login is created automatically: user name is the employee number (shown after saving), password 1234.</p>`,
      `<button class="btn" data-close>Cancel</button><button class="btn primary" data-ta-save>${ic("ok")}Add teacher</button>`);
    return;
  }
  if ((el = q("[data-ta-save]"))) {
    const er = $("#taErr"), name = $("#taName").value.trim(), pay = $("#taPay").value, file = $("#taImg").files[0];
    const bad = m => { er.hidden = false; er.textContent = m; };
    if (name.length < 3) return bad("Enter the teacher's full name.");
    if (!(+pay > 0)) return bad($("#taType").value === "Visiting" ? "Enter the rate per day." : "Enter the total monthly salary.");
    if (file && file.size > 8 * 1024 * 1024) return bad("Photo is larger than 8 MB.");
    const fd = new FormData(); fd.append("name", name); fd.append("subject", $("#taSubj").value); fd.append("type", $("#taType").value); fd.append("pay", pay);
    fd.append("gender", $("#taGender").value); fd.append("qual", $("#taQual").value); fd.append("phone", $("#taPhone").value); if (file) fd.append("image", file);
    el.disabled = true;
    API.upload("teacher_add", fd).then(r => {
      D.teachers.push({ id: r.id, empNo: r.empNo, name: r.name, subject: r.subject, gender: r.gender, qual: r.qual, phone: r.phone, joined: r.joined, color: r.color, photo: r.photo, extra: [], classes: [], periods: 0 });
      D.staff = D.staff || { people: {}, paid: [] };
      D.staff.people[String(r.id)] = { type: r.type, pay: r.pay, att: "-".repeat(D.schoolDays.length) };
      closeLayers(); render(); toast(`${r.name} added. Login: ${r.username} / 1234`, "check");
    }).catch(ex => { el.disabled = false; bad(ex.message); });
    return;
  }
  if ((el = q("[data-ts-add]"))) {
    const t = D.teachers.find(x => x.id === +el.dataset.tsAdd), g0 = D.sections[0].grade;
    openModal("Assign a subject", `<p class="hint" style="margin:0 0 12px"><b>${h(t.name)}</b> usually teaches ${h(t.subject)}. Give them another subject in any section. It appears in their marks entry and assignments.</p>
      <div class="form-grid"><div class="field"><label for="tsSec">Section</label><select class="input" id="tsSec">${D.sections.map(s => `<option value="${s.id}">${s.label}</option>`).join("")}</select></div>
      <div class="field"><label for="tsSubj">Subject</label><select class="input" id="tsSubj">${[...new Set(D.subjectsFor(g0))].map(x => `<option>${h(x)}</option>`).join("")}</select></div></div>`,
      `<button class="btn" data-close>Cancel</button><button class="btn primary" data-ts-save="${t.id}">${ic("ok")}Assign</button>`);
    return;
  }
  if ((el = q("[data-ts-save]"))) {
    const t = D.teachers.find(x => x.id === +el.dataset.tsSave), sec = $("#tsSec").value, subject = $("#tsSubj").value; el.disabled = true;
    API.post("teacher_subject", { teacher_id: t.id, sec_id: sec, subject }).then(() => { (t.extra = t.extra || []); if (!t.extra.some(e => e.sec === sec && e.subject === subject)) t.extra.push({ sec, subject }); closeLayers(); render(); toast(`${subject} assigned to ${t.name} for ${secById(sec).label}`, "check"); }).catch(ex => { el.disabled = false; toast(ex.message, "alert"); });
    return;
  }
  if ((el = q("[data-ts-del]"))) {
    const [id, sec, subject] = el.dataset.tsDel.split("|"), t = D.teachers.find(x => x.id === +id);
    API.post("teacher_subject", { teacher_id: t.id, sec_id: sec, subject, remove: 1 }).then(() => { t.extra = t.extra.filter(e => !(e.sec === sec && e.subject === subject)); render(); toast("Subject removed", "trash"); }).catch(ex => toast(ex.message, "alert"));
    return;
  }
  if ((el = q("[data-kpi]"))) { openKpi(el.dataset.kpi); return; }
  if ((el = q("[data-km-go]"))) { const [v, id] = el.dataset.kmGo.split(":"); closeLayers(); if (v === "attendance") S.att.sec = id; else if (v === "exams") S.ex.sec = id; else if (v === "timetable") S.tt.sec = id; nav(v); return; }
  if ((el = q("[data-km-sort]"))) { const k = el.dataset.kmSort; S.km.dir = S.km.sort === k ? -S.km.dir : (S.km.def.desc.includes(k) ? -1 : 1); S.km.sort = k; kpiModal(); return; }
  if ((el = q("[data-km-f]"))) { S.km.f = el.dataset.kmF; kpiModal(); return; }
  if ((el = q("[data-km-student]"))) { $("#modal").classList.remove("on"); openStudent(+el.dataset.kmStudent); return; }
  if ((el = q("[data-dtab]"))) { openStudent(+el.dataset.sid, el.dataset.dtab); return; }
  if (q("[data-stop]")) { return; }
  if ((el = q("[data-student]"))) { openStudent(+el.dataset.student); return; }
  if ((el = q("[data-sort]"))) { const k = el.dataset.sort; S.st.dir = S.st.sort === k ? -S.st.dir : 1; S.st.sort = k; render(); return; }
  if ((el = q("[data-gender]"))) { S.st.gender = el.dataset.gender; S.st.page = 1; render(); return; }
  if ((el = q("[data-st-page]"))) { S.st.page = +el.dataset.stPage; render(); return; }
  if ((el = q("[data-fee-page]"))) { S.fee.page = +el.dataset.feePage; render(); return; }
  if ((el = q("[data-fst]"))) { S.fee.status = el.dataset.fst; S.fee.page = 1; render(); return; }
  if ((el = q("[data-aud]"))) { S.nt = el.dataset.aud; render(); return; }
  if ((el = q("[data-mark]"))) { S.att.marks[+el.dataset.mark] = el.dataset.v; render(); return; }
  if ((el = q("[data-remind]"))) { toast(`Reminder sent to ${el.dataset.remind}`, "bell"); el.disabled = true; el.textContent = "Sent"; return; }
  if ((el = q("[data-issue]"))) { const b = D.books.find(x => x.id === +el.dataset.issue); openModal("Issue book", `<div><b>${h(b.title)}</b><div class="hint">${h(b.author)} · ${b.total - b.out} available</div></div><div class="field"><label for="isSt">Admission no. of student</label><input class="input mono" id="isSt" value="${meStudent.admNo}"></div><div class="form-grid"><div class="field"><label>Issue date</label><input class="input" value="30 Oct 2026" disabled></div><div class="field"><label>Return by</label><input class="input" value="13 Nov 2026" disabled></div></div>`, `<button class="btn" data-close>Cancel</button><button class="btn primary" data-confirm-issue="${b.id}">Issue book</button>`); return; }
  if ((el = q("[data-confirm-issue]"))) { const b = D.books.find(x => x.id === +el.dataset.confirmIssue); el.disabled = true; API.post("book_issue", { book_id: b.id, adm_no: $("#isSt").value }).then(r => { b.out++; if (r.issue) (D.issues = D.issues || []).push(r.issue); closeLayers(); render(); toast(`Issued to ${r.student}, return by ${r.due}`, "book"); }).catch(ex => { el.disabled = false; $("#isSt").classList.add("err"); toast(ex.message, "alert"); }); return; }
  if ((el = q("[data-reserve]"))) { toast("Reserved. Collect from the library within 2 days.", "book"); el.disabled = true; el.textContent = "Reserved"; return; }
  if ((el = q("[data-ns-next]"))) { const st = +el.dataset.nsNext; if (!nsCollect(st)) { addStudent(st); return; } if (st < 3) addStudent(st + 1); else {
      const sec = secById(NS.grade + NS.sec); el.disabled = true;
      API.post("student_add", { first: NS.first, last: NS.last, gender: NS.gender, dob: NS.dob, grade: NS.grade, sec: NS.sec, father: NS.father, phone: NS.phone, cnic: NS.cnic, address: NS.address })
        .then(r => { sessionStorage.setItem("edumanage.flash", `${NS.first} ${NS.last} admitted to ${sec.label} · ${r.admNo} (login: ${r.admNo.toLowerCase()} / demo1234)`); NS = null; location.hash = "students"; location.reload(); })
        .catch(ex => { el.disabled = false; toast(ex.message, "alert"); }); } return; }
  if ((el = q("[data-ns-back]"))) { const st = +el.dataset.nsBack; nsCollect(st); NS.errs = {}; addStudent(st - 1); return; }
  if ((el = q("[data-act]"))) {
    const a = el.dataset.act;
    if (a === "addStudent") { NS = null; addStudent(1); }
    else if (a === "logout") signOut();
    else if (a === "theme") toggleTheme();
    else if (a === "readAll") { $(".icon-btn .dot")?.remove(); $("#bellPop").hidden = true; toast("All notifications marked as read"); }
    else if (a === "allP") { D.students.filter(s => s.secId === S.att.sec && s.status === "Active").forEach(s => S.att.marks[s.id] = "P"); render(); }
    else if (a === "saveAtt") { el.disabled = true; saveAttendance(S.att.sec, "manual").finally(() => { el.disabled = false; }); }
    else if (a === "faceAtt") Face.attendance(S.att.sec);
    else if (a === "faceEnroll") Face.enroll(S.att.sec);
    else if (a === "saveMarks") { const bad = $$(".mk.err").length; if (bad) { toast(`Fix ${bad} invalid ${bad > 1 ? "entries" : "entry"} before saving`, "alert"); return; } const sec = secById(S.ex.sec), ex = D.exams[2], subj = mySubj(sec.id), vals = {}; D.students.filter(s => s.secId === sec.id).forEach(s => { vals[s.id] = S.mk[ex.id + "|" + s.id] ?? ""; });
      API.post("marks_save", { exam_id: ex.id, sec_id: sec.id, subject: subj, marks: vals }).then(r => { Object.entries(vals).forEach(([id, v]) => { D.marks[ex.id + "|" + id][subj] = v === "" ? null : +v; }); toast(`${r.saved} marks saved for ${sec.label}. You can edit them until 4 November.`, "check"); }).catch(ex => toast(ex.message, "alert")); }
    else if (a === "publish") { const ex = D.exams.find(x => x.id === S.ex.exam); API.post("exam_publish", { exam_id: ex.id }).then(() => { ex.published = true; render(); toast("Results published to students and parents", "mega"); }).catch(e2 => toast(e2.message, "alert")); }
    else if (a === "genChallans") { el.disabled = true; API.post("challans_generate", {}).then(r => { sessionStorage.setItem("edumanage.flash", `${r.count} November challans generated, due 10 Nov`); location.reload(); }).catch(e2 => { el.disabled = false; toast(e2.message, "alert"); }); }
    else if (a === "compose") composeModal();
    else if (a === "postNotice") { const t = $("#ntTitle").value.trim(), b = $("#ntBody").value.trim(); if (!t || !b) { $("#ntErr").hidden = false; return; } const n = { title: t, body: b, audience: $("#ntAud").value, urgent: $("#ntUrgent").checked }; el.disabled = true; API.post("notice_add", n).then(r => { D.notices.unshift({ ...n, id: r.id, by: "Admin Office", on: r.on }); closeLayers(); S.nt = "Everyone"; render(); toast("Notice published", "mega"); }).catch(e2 => { el.disabled = false; toast(e2.message, "alert"); }); }
    else if (a === "bulkNotice") { toast(`Notice queued for ${S.st.sel.size} guardians`, "mega"); S.st.sel.clear(); render(); }
    else if (a === "clearSel") { S.st.sel.clear(); render(); }
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.id === "taType") { $("#taPayL").textContent = t.value === "Visiting" ? "Rate per day (Rs)" : "Total monthly salary (Rs)"; $("#taPay").placeholder = t.value === "Visiting" ? "3000" : "60000"; }
  else if (t.id === "taImg") { const p = $("#taPrev"), fl = t.files[0]; if (fl) { p.innerHTML = ""; p.style.background = "center/cover url(" + URL.createObjectURL(fl) + ")"; } }
  else if (t.id === "stGrade") { S.st.grade = t.value; S.st.page = 1; render(); }
  else if (t.id === "stSec") { S.st.sec = t.value; S.st.page = 1; render(); }
  else if (t.id === "attSec") { S.att.sec = t.value; render(); }
  else if (t.id === "exSel") { S.ex.exam = +t.value; render(); }
  else if (t.id === "exSec") { S.ex.sec = t.value; render(); }
  else if (t.id === "mkSec") { S.ex.sec = t.value; render(); }
  else if (t.id === "mkSubj") { S.subj[S.ex.sec] = t.value; S.mk = {}; render(); }
  else if (t.id === "tsSec") { const g = secById(t.value).grade; $("#tsSubj").innerHTML = [...new Set(D.subjectsFor(g))].map(x => `<option>${h(x)}</option>`).join(""); }
  else if (t.id === "ttSec") { S.tt.sec = t.value; render(); }
  else if (t.id === "feeMonth") { S.fee.month = t.value; S.fee.page = 1; render(); }
  else if (t.dataset.sel) { const id = +t.dataset.sel; t.checked ? S.st.sel.add(id) : S.st.sel.delete(id); render(); }
  else if (t.id === "selAll") { const ids = $$("[data-sel]").map(x => +x.dataset.sel); ids.forEach(id => t.checked ? S.st.sel.add(id) : S.st.sel.delete(id)); render(); }
});
let deb; document.addEventListener("input", e => {
  const t = e.target;
  const live = (fn) => { clearTimeout(deb); deb = setTimeout(() => { const pos = t.selectionStart, id = t.id; fn(); render(); const n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }, 180); };
  if (t.id === "stQ") live(() => { S.st.q = t.value; S.st.page = 1; });
  else if (t.id === "feeQ") live(() => { S.fee.q = t.value; S.fee.page = 1; });
  else if (t.id === "tcQ") live(() => { S.tc = t.value; });
  else if (t.id === "kmQ") { clearTimeout(deb); deb = setTimeout(() => { const pos = t.selectionStart; S.km.q = t.value; kpiModal(); const n = $("#kmQ"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }, 150); }
  else if (t.dataset.mk) { S.mk[t.dataset.mk] = t.value.trim(); const n = parseFloat(t.value); t.classList.toggle("err", t.value.trim() !== "" && (isNaN(n) || n < 0 || n > 25)); }
  else if (t.classList.contains("err")) t.classList.remove("err");
});
document.addEventListener("focusout", e => { if (e.target.dataset && e.target.dataset.mk) { const id = e.target.dataset.mk; setTimeout(() => { if (!document.activeElement || !document.activeElement.dataset.mk) { render(); } }, 0); } });
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.dataset && e.target.dataset.kpi) { e.target.click(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCmd(); }
  else if (e.key === "Escape") { closeCmd(); closeLayers(); $$(".pop").forEach(p => p.hidden = true); }
  else if (e.key === "Enter" && e.target.dataset && e.target.dataset.mk) { const all = $$("[data-mk]"), i = all.indexOf(e.target); if (all[i + 1]) all[i + 1].focus(); }
});

render();
const flash = sessionStorage.getItem("edumanage.flash");
if (flash) { sessionStorage.removeItem("edumanage.flash"); toast(flash); }
});
