/* EduManage LMS: assignments, class materials, grading, and the head master's dashboards.
   window.LMS(X) is created once from app.js and returns the views and KPI lists it provides. */
window.LMS = function (X) {
  const { D, S, API, toast, openModal, closeLayers, render, h, ic, av, avS, pageHead, kpi, C, secById, stById, presentPct, resultOf, rsK, fmtD, MON, abbr, who, classKey } = X;
  const $ = s => document.querySelector(s);
  const L = D.lms = D.lms || { assignments: [], submissions: [] };
  S.lm = { f: "all", sec: null };

  /* ---------- small helpers ---------- */
  const today = () => D.TODAY_ISO;
  const dayDiff = (a, b) => Math.round((new Date(a + "T00:00:00") - new Date(b + "T00:00:00")) / 864e5);
  const nice = iso => { const d = new Date(iso + "T00:00:00"); return `${d.getDate()} ${MON[d.getMonth()]}`; };
  const dueTxt = iso => { const d = dayDiff(iso, today()); return d === 0 ? "Due today" : d === 1 ? "Due tomorrow" : d > 0 ? `Due in ${d} days` : `${-d} day${d === -1 ? "" : "s"} overdue`; };
  const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const asgn = id => L.assignments.find(a => a.id === id);
  const teacherOf = id => D.teachers.find(t => t.id === id);
  const subjTag = s => `<span class="tag" style="color:${D.SUBJ_COLOR[s] || "inherit"}">${h(abbr(s))}</span>`;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  let idx = null, idxN = -1;
  const sidx = () => { if (!idx || idxN !== L.submissions.length) { idx = new Map(L.submissions.map(s => [s.aid + "|" + s.sid, s])); idxN = L.submissions.length; } return idx; };
  const sub = (aid, sid) => sidx().get(aid + "|" + sid);
  const secStudents = secId => D.students.filter(s => s.secId === secId && s.status === "Active");
  const works = () => L.assignments.filter(a => a.kind === "assignment");
  const state = (a, s) => s ? (s.marks != null ? "graded" : s.on > a.due ? "late" : "submitted") : (a.due < today() ? "missing" : "todo");
  const STATE = { todo: ["To do", "info"], missing: ["Missing", "bad"], submitted: ["Submitted", "good"], late: ["Submitted late", "warn"], graded: ["Graded", "good"] };
  const pillS = st => `<span class="pill ${STATE[st][1]}">${STATE[st][0]}</span>`;
  const stats = a => {
    const l = secStudents(a.secId); let n = 0, g = 0, late = 0;
    l.forEach(st => { const s = sub(a.id, st.id); if (s) { n++; if (s.marks != null) g++; if (s.on > a.due) late++; } });
    return { total: l.length, n, g, wait: n - g, late, rate: pct(n, l.length) };
  };
  const role = () => S.role;
  const staff = () => role() === "teacher" || role() === "headmaster" || role() === "admin";
  const meter = (p, bad) => `<div class="meter ${p < (bad || 60) ? "bad" : p < 80 ? "warn" : "good"}" style="width:90px"><i style="width:${p}%"></i></div>`;
  const ico = (n, t) => `<span class="k-ic ${t}" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${ic(n)}</span>`;

  /* ---------- hand-in files: Word first, PDF and photos are accepted too ---------- */
  const OK_EXT = ["docx", "doc", "pdf", "jpg", "jpeg", "png", "webp"], MAX_FILE = 10 * 1024 * 1024;
  const ACCEPT = ".docx,.doc,.pdf,.jpg,.jpeg,.png,.webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/pdf,image/jpeg,image/png,image/webp";
  const fext = n => (String(n || "").split(".").pop() || "").toLowerCase();
  const fsize = b => b < 1024 ? b + " B" : b < 1048576 ? Math.round(b / 1024) + " KB" : (b / 1048576).toFixed(1) + " MB";
  const FT = { docx: "W", doc: "W", pdf: "PDF", jpg: "IMG", jpeg: "IMG", png: "IMG", webp: "IMG" };
  const fileIco = n => '<span class="ft ft-' + fext(n) + '" aria-hidden="true">' + (FT[fext(n)] || "F") + '</span>';
  const isWord = n => ["doc", "docx"].includes(fext(n));
  const fileAttrs = n => isWord(n) ? " download" : ' target="_blank" rel="noopener noreferrer"';
  const fileLink = s => s && s.fileName ? '<a class="lm-file" href="lms/file/' + s.id + '"' + fileAttrs(s.fileName) + ' title="Download ' + h(s.fileName) + '">' + fileIco(s.fileName) + '<span><b>' + h(s.fileName) + '</b><small>' + fsize(s.fileSize) + '</small></span></a>' : "";
  let pend = { file: null, drop: false, sub: null };
  function fileBox() {
    const s = pend.sub, f = pend.file, have = s && s.fileName && !pend.drop;
    if (f) return '<div class="lm-chip">' + fileIco(f.name) + '<div class="grow"><b>' + h(f.name) + '</b><small>' + fsize(f.size) + ' · ready to hand in</small></div><label class="btn sm" for="lmFile">Change</label><button type="button" class="btn sm ghost" data-lm-fx>Remove</button></div>';
    if (have) return '<div class="lm-chip">' + fileIco(s.fileName) + '<div class="grow"><b>' + h(s.fileName) + '</b><small>' + fsize(s.fileSize) + ' · handed in ' + nice(s.on) + '</small></div><a class="btn sm ghost" href="lms/file/' + s.id + '"' + fileAttrs(s.fileName) + '>' + (isWord(s.fileName) ? "Download" : "Open") + '</a><label class="btn sm" for="lmFile">Replace</label><button type="button" class="btn sm ghost" data-lm-fx>Remove</button></div>';
    return '<label class="drop lm-drop" for="lmFile"><span class="ft ft-docx big" aria-hidden="true">W</span><span><b>Upload your assignment as a Word file</b><small>Click to choose a .docx or .doc file, or drop it here. A PDF or a photo also works. Up to 10 MB.</small></span></label>';
  }
  const paintFile = () => { const box = $("#lmFileBox"); if (box) box.innerHTML = fileBox(); };
  function pickFile(f) {
    if (!OK_EXT.includes(fext(f.name))) { errMsg("Please choose a Word file (.docx or .doc). A PDF or a photo also works."); return; }
    if (!f.size) { errMsg("That file is empty."); return; }
    if (f.size > MAX_FILE) { errMsg("That file is larger than 10 MB."); return; }
    const e = $("#lmErr"); if (e) e.hidden = true;
    pend.file = f; pend.drop = false; paintFile();
  }

  /* ---------- learner (student / parent) ---------- */
  const learnerList = st => L.assignments.filter(a => a.secId === st.secId);
  const todo = st => works().filter(a => a.secId === st.secId && state(a, sub(a.id, st.id)) === "todo").sort((x, y) => x.due.localeCompare(y.due));
  function learnerView() {
    const st = X.viewChild(), all = learnerList(st), w = all.filter(a => a.kind === "assignment"), mats = all.filter(a => a.kind === "material");
    const sOf = a => state(a, sub(a.id, st.id));
    const c = k => w.filter(a => sOf(a) === k).length, wait = c("submitted") + c("late");
    const graded = w.map(a => ({ a, s: sub(a.id, st.id) })).filter(x => x.s && x.s.marks != null);
    const avg = graded.length ? Math.round(graded.reduce((t, x) => t + x.s.marks / x.a.max, 0) / graded.length * 100) : null;
    const f = S.lm.f;
    const prio = { todo: 0, missing: 1, late: 2, submitted: 2, graded: 3 };
    let items = f === "material" ? mats : w.filter(a => f === "all" || (f === "wait" ? ["submitted", "late"].includes(sOf(a)) : sOf(a) === f));
    items = items.slice().sort((x, y) => f === "material" ? y.posted.localeCompare(x.posted) : (prio[sOf(x)] - prio[sOf(y)]) || (prio[sOf(x)] === 0 || prio[sOf(x)] === 1 ? x.due.localeCompare(y.due) : y.due.localeCompare(x.due)));
    const row = a => {
      const stt = a.kind === "assignment" ? sOf(a) : "", s = sub(a.id, st.id);
      return `<div class="li click" data-lm-open="${a.id}" tabindex="0" style="cursor:pointer">${subjTag(a.subject)}<div class="grow"><b>${h(a.title)}</b><small>${h(a.subject)} · ${h((teacherOf(a.teacherId) || {}).name || "")} · ${a.kind === "material" ? "Posted " + nice(a.posted) : (stt === "todo" || stt === "missing" ? dueTxt(a.due) + " · " : "") + "due " + nice(a.due)}</small></div>
        ${a.kind === "material" ? `<span class="pill muted">Material</span>` : (stt === "graded" ? `<b class="num">${s.marks}/${a.max}</b>` : "") + pillS(stt)}</div>`;
    };
    const bySub = {}; graded.forEach(x => { (bySub[x.a.subject] = bySub[x.a.subject] || []).push(x.s.marks / x.a.max * 100); });
    const subj = Object.entries(bySub).map(([k, v]) => ({ label: k, value: Math.round(v.reduce((p, q) => p + q, 0) / v.length), color: "var(--info)" })).map(x => ({ ...x, color: x.value >= 70 ? "var(--good)" : x.value >= 55 ? "var(--info)" : "var(--warn)" }));
    const seg = [["all", "All"], ["todo", "To do"], ["missing", "Missing"], ["wait", "Awaiting marks"], ["graded", "Graded"], ["material", "Class materials"]];
    return pageHead("Learning", role() === "parent" ? "Assignments" : "My Assignments", `${h(st.name)} · Grade ${st.grade}-${st.section}`, X.childSwitch()) + `
    <div class="grid g-kpi k5">
      ${kpi("Total subjects", D.subjectsFor(st.grade).length, "book", "tone-accent", "Tap to see all of them", "", "lmsSubj|all")}
      ${kpi("To do", c("todo"), "edit", "tone-info", c("todo") ? "Next: " + h(todo(st)[0].title) : "Nothing waiting", "", "lmsA|todo")}
      ${kpi("Missing", c("missing"), "alert", c("missing") ? "tone-bad" : "tone-good", c("missing") ? "Past the due date" : "All handed in", "", "lmsA|missing")}
      ${kpi("Awaiting marks", wait, "clock", "tone-accent", "Handed in, teacher is checking", "", "lmsA|wait")}
      ${kpi("Average score", avg == null ? "—" : `${avg}<small>%</small>`, "exam", "tone-brand", `${graded.length} graded`, "", "lmsA|graded")}
    </div>
    <div class="grid g-2-1">
      <div class="card"><div class="card-h"><div><h3>${f === "material" ? "Class materials" : "Assignments"}</h3><div class="sub">${items.length} shown · click one to open</div></div></div>
        <div class="toolbar" style="padding:12px 16px"><div class="seg km-seg" role="group" aria-label="Filter">${seg.map(([v, l]) => `<button data-lm-f="${v}" aria-pressed="${f === v}">${l}</button>`).join("")}</div></div>
        <div class="card-b list">${items.length ? items.map(row).join("") : `<div class="empty">Nothing here.</div>`}</div></div>
      <div class="card"><div class="card-h"><div><h3>Score by subject</h3><div class="sub">Graded assignments only</div></div></div><div class="card-b">${subj.length ? C.hbars(subj, { max: 100, suffix: "%", labelW: "120px" }) : `<div class="empty">No graded work yet.</div>`}</div></div>
    </div>`;
  }
  function learnerOpen(a) {
    const st = X.viewChild(), s = sub(a.id, st.id), stt = a.kind === "assignment" ? state(a, s) : "", me = role() === "student";
    const head = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">${subjTag(a.subject)}<span class="hint">${h((teacherOf(a.teacherId) || {}).name || "")}</span>${a.kind === "assignment" ? `<span class="pill info">${a.max} marks</span><span class="pill ${stt === "missing" ? "bad" : "muted"}">${dueTxt(a.due)} · ${nice(a.due)}</span>` : `<span class="pill muted">Material · ${nice(a.posted)}</span>`}</div>
      <p style="margin:0 0 12px;white-space:pre-wrap">${h(a.instr) || "<span class='hint'>No extra instructions.</span>"}</p>
      ${a.link ? `<p style="margin:0 0 12px"><a class="btn sm" href="${h(a.link)}" target="_blank" rel="noopener noreferrer">${ic("arrow")}Open material link</a></p>` : ""}`;
    let mid = "", foot = `<button class="btn primary" data-close>Close</button>`;
    if (a.kind === "assignment") {
      if (stt === "graded") mid = `<div class="card card-b" style="margin-top:8px"><div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div><div class="hint">Your marks</div><div class="k-val" style="font-family:var(--f-display);font-size:30px;font-weight:700">${s.marks}<small style="font-size:15px;color:var(--ink-3)">/${a.max}</small></div></div><div class="grow"><div class="hint">Teacher's feedback</div><div>${h(s.feedback) || "—"}</div></div></div></div>
        ${fileLink(s) ? `<div style="margin-top:12px">${fileLink(s)}</div>` : ""}
        <p class="hint" style="margin-top:10px">Handed in ${nice(s.on)}${s.on > a.due ? " (late)" : ""}. Graded work is locked.</p>`;
      else if (me) {
        pend = { file: null, drop: false, sub: s };
        mid = `<div class="field"><label>Your work</label><div id="lmFileBox">${fileBox()}</div><input type="file" id="lmFile" hidden accept="${ACCEPT}"></div>
          <div class="field"><label for="lmAns">Your answer (optional when you upload a file)</label><textarea class="input" id="lmAns" rows="5" maxlength="4000" placeholder="Type your answer, or describe the work in your copy">${h(s ? s.answer : "")}</textarea></div>
          <div class="field"><label for="lmLink">Link to your work (optional)</label><input class="input" id="lmLink" placeholder="https://… photo or document of your copy" value="${h(s ? s.link : "")}"></div><span class="err-msg" id="lmErr" hidden></span>
          ${s ? `<p class="hint">Handed in ${nice(s.on)}. You can change it until it is graded.</p>` : a.due < today() ? `<p class="hint" style="color:var(--bad)">The due date has passed, so this will be marked late.</p>` : ""}`;
        foot = `<button class="btn" data-close>Cancel</button><button class="btn primary" data-lm-submit="${a.id}">${ic("upload")}${s ? "Update submission" : "Hand in"}</button>`;
      } else mid = s ? `<div class="card card-b"><div class="hint">Handed in ${nice(s.on)}${s.on > a.due ? " (late)" : ""}</div>${fileLink(s) ? `<div style="margin:8px 0">${fileLink(s)}</div>` : ""}<div style="white-space:pre-wrap">${h(s.answer)}</div>${s.link ? `<a href="${h(s.link)}" target="_blank" rel="noopener noreferrer">${h(s.link)}</a>` : ""}</div>` : `<p class="hint">${h(st.name)} has not handed this in yet.</p>`;
    }
    openModal(h(a.title), head + mid, foot);
  }

  /* ---------- teacher ---------- */
  const mine = () => L.assignments.filter(a => a.teacherId === X.meTeacher.id);
  function teacherView() {
    const secs = X.myTeachSections(); if (!S.lm.sec || !secs.some(s => s.id === S.lm.sec)) S.lm.sec = secs[0].id;
    const sec = secById(S.lm.sec), all = mine().filter(a => a.kind === "assignment"), st = all.map(a => ({ a, s: stats(a) }));
    const open = st.filter(x => x.a.due >= today()), closed = st.filter(x => x.a.due < today());
    const toGrade = st.reduce((t, x) => t + x.s.wait, 0), rate = closed.length ? pct(closed.reduce((t, x) => t + x.s.n, 0), closed.reduce((t, x) => t + x.s.total, 0)) : 0;
    const inSec = st.filter(x => x.a.secId === sec.id).sort((x, y) => y.a.due.localeCompare(x.a.due));
    const mats = mine().filter(a => a.kind === "material" && a.secId === sec.id).sort((x, y) => y.posted.localeCompare(x.posted));
    return pageHead("My Work", "Assignments & Materials", `${h(X.allMySubjects().join(", "))} · ${secs.length} sections`,
      `<select class="input" id="lmSec" aria-label="Section" style="width:auto">${secs.map(s => `<option value="${s.id}" ${s.id === sec.id ? "selected" : ""}>${s.label}</option>`).join("")}</select><button class="btn" data-lm-new="material">${ic("book")}Post material</button><button class="btn primary" data-lm-new="assignment">${ic("plus")}New assignment</button>`) + `
    <div class="grid g-kpi">
      ${kpi("Open assignments", open.length, "edit", "tone-info", "Still accepting work", "", "lmsA|open")}
      ${kpi("To grade", toGrade, "check", toGrade ? "tone-bad" : "tone-good", toGrade ? "Handed in, no marks yet" : "All caught up", "", "lmsA|grade")}
      ${kpi("Hand-in rate", `${rate}<small>%</small>`, "users", rate >= 80 ? "tone-brand" : "tone-accent", `Across ${closed.length} closed assignments`, "", "lmsA|low")}
      ${kpi("Posted so far", all.length, "book", "tone-accent", `${mine().length - all.length} materials shared`, "", "lmsA|all")}
    </div>
    <div class="card"><div class="card-h"><div><h3>${sec.label}: assignments</h3><div class="sub">Click an assignment to see and grade the work</div></div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Title</th><th>Due</th><th>Handed in</th><th class="r">To grade</th><th class="r">Marks</th></tr></thead><tbody>
      ${inSec.length ? inSec.map(({ a, s }) => `<tr class="click" data-lm-open="${a.id}" tabindex="0"><td><b>${h(a.title)}</b></td><td>${nice(a.due)}<br><small style="color:var(--ink-3)">${dueTxt(a.due)}</small></td><td><div style="display:flex;gap:8px;align-items:center">${meter(s.rate, a.due < today() ? 60 : 0)}<span class="num" style="font-size:12.5px">${s.n} of ${s.total}</span></div></td><td class="r">${s.wait ? `<span class="pill warn">${s.wait}</span>` : `<span style="color:var(--ink-3)">0</span>`}</td><td class="r num">${a.max}</td></tr>`).join("") : `<tr><td colspan="5"><div class="empty">No assignments for ${sec.label} yet. Use “New assignment”.</div></td></tr>`}
      </tbody></table></div></div>
    <div class="card"><div class="card-h"><div><h3>${sec.label}: class materials</h3><div class="sub">Notes and links visible to students and parents</div></div></div><div class="card-b list">
      ${mats.length ? mats.map(a => `<div class="li click" data-lm-open="${a.id}" style="cursor:pointer">${ico("book", "tone-brand")}<div class="grow"><b>${h(a.title)}</b><small>Posted ${nice(a.posted)}${a.link ? " · has link" : ""}</small></div><button class="btn sm ghost" data-lm-delmat="${a.id}" aria-label="Delete">${ic("trash")}</button></div>`).join("") : `<div class="empty">No materials posted for this section.</div>`}</div></div>`;
  }
  function gradeModal(a, ro) {
    const l = secStudents(a.secId).sort((x, y) => x.roll - y.roll), s = stats(a), sec = secById(a.secId);
    if (a.kind === "material") {
      openModal(h(a.title), `<div style="display:flex;gap:8px;margin-bottom:10px">${subjTag(a.subject)}<span class="hint">${sec.label} · posted ${nice(a.posted)}</span></div><p style="white-space:pre-wrap">${h(a.instr) || ""}</p>${a.link ? `<a class="btn sm" href="${h(a.link)}" target="_blank" rel="noopener noreferrer">${ic("arrow")}Open link</a>` : ""}`,
        `${ro ? "" : `<button class="btn" data-lm-delmat="${a.id}">${ic("trash")}Delete</button>`}<button class="btn primary" data-close>Close</button>`); return;
    }
    const rows = l.map(stu => {
      const b = sub(a.id, stu.id), stt = state(a, b);
      return `<tr><td class="mono">${String(stu.roll).padStart(2, "0")}</td><td>${who(stu)}</td><td>${pillS(stt)}${b ? `<br><small style="color:var(--ink-3)">${nice(b.on)}</small>` : ""}</td>
        <td class="lm-ans">${b ? `${fileLink(b)}${h(b.answer).slice(0, 220) || ""}${b.link ? `<br><a href="${h(b.link)}" target="_blank" rel="noopener noreferrer">${ic("arrow")} link</a>` : ""}` : ""}</td>
        <td class="r">${b ? (ro ? `<b class="num">${b.marks ?? "—"}</b>` : `<input class="input num" data-lm-mk="${stu.id}" value="${b.marks ?? ""}" inputmode="decimal" aria-label="Marks for ${h(stu.name)}" style="width:64px;text-align:right">`) + `<small style="color:var(--ink-3)"> /${a.max}</small>` : "—"}</td>
        <td>${b ? (ro ? h(b.feedback) : `<input class="input" data-lm-fb="${stu.id}" value="${h(b.feedback)}" maxlength="400" placeholder="Feedback" aria-label="Feedback for ${h(stu.name)}" style="min-width:150px">`) : ""}</td></tr>`;
    }).join("");
    openModal(h(a.title), `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px">${subjTag(a.subject)}<span class="hint">${sec.label} · ${dueTxt(a.due)} (${nice(a.due)}) · ${a.max} marks</span></div>
      <p class="hint" style="margin:0 0 10px">${s.n} of ${s.total} handed in · ${s.wait} waiting for marks${s.late ? ` · ${s.late} late` : ""}</p>
      <div class="tbl-wrap km-tbl"><table class="tbl"><thead><tr><th>Roll</th><th>Student</th><th>Status</th><th>Answer</th><th class="r">Marks</th><th>Feedback</th></tr></thead><tbody>${rows}</tbody></table></div><span class="err-msg" id="lmErr" hidden></span>`,
      ro ? `<span class="hint">Read-only view</span><button class="btn primary" data-close>Close</button>` : `<button class="btn" data-lm-del="${a.id}">${ic("trash")}Delete</button><button class="btn" data-close>Cancel</button><button class="btn primary" data-lm-save="${a.id}">${ic("check")}Save marks</button>`, true);
  }
  function newModal(kind) {
    const secs = X.myTeachSections(), isA = kind === "assignment";
    openModal(isA ? "New assignment" : "Post class material", `<div class="form-grid">
      <div class="field"><label for="lnSec">Section</label><select class="input" id="lnSec">${secs.map(s => `<option value="${s.id}" ${s.id === S.lm.sec ? "selected" : ""}>${s.label}</option>`).join("")}</select></div>
      ${isA ? `<div class="field"><label for="lnDue">Due date</label><input class="input" type="date" id="lnDue" min="${today()}" value="${addDays(today(), 7)}"></div>` : `<div class="field"><label>&nbsp;</label><span class="hint" style="padding-top:10px">Visible to the section's students and parents</span></div>`}
      <div class="field full"><label for="lnSubj">Subject</label><select class="input" id="lnSubj">${X.mySubjects(S.lm.sec || secs[0].id).map(x => `<option>${h(x)}</option>`).join("")}</select></div>
      <div class="field full"><label for="lnTitle">Title</label><input class="input" id="lnTitle" maxlength="160" placeholder="${isA ? "e.g. Exercise 4.3, questions 1 to 10" : "e.g. Chapter 5 notes"}"></div>
      <div class="field full"><label for="lnInstr">${isA ? "Instructions" : "Notes"}</label><textarea class="input" id="lnInstr" rows="4" placeholder="${isA ? "What should the student do? Mention marks for method." : "Anything the class should know"}"></textarea></div>
      ${isA ? `<div class="field"><label for="lnMax">Maximum marks</label><input class="input num" id="lnMax" value="10" inputmode="numeric"></div>` : ""}
      <div class="field ${isA ? "" : "full"}"><label for="lnLink">Link (optional)</label><input class="input" id="lnLink" placeholder="https://"></div></div><span class="err-msg" id="lmErr" hidden></span>`,
      `<button class="btn" data-close>Cancel</button><button class="btn primary" data-lm-post="${kind}">${ic("ok")}${isA ? "Publish assignment" : "Post material"}</button>`);
  }

  /* ---------- head master: academic monitor ---------- */
  const closedStats = () => works().filter(a => a.due < today()).map(a => ({ a, s: stats(a) }));
  function secRows() {
    return D.sections.map(sec => {
      const l = secStudents(sec.id), cl = closedStats().filter(x => x.a.secId === sec.id), pr = L.assignments.filter(a => a.secId === sec.id && a.kind === "assignment");
      const expected = cl.reduce((t, x) => t + x.s.total, 0), got = cl.reduce((t, x) => t + x.s.n, 0);
      const avg = l.length ? Math.round(l.reduce((t, s) => t + resultOf(2, s).pct, 0) / l.length * 10) / 10 : 0;
      return { sec, att: l.length ? Math.round(l.reduce((t, s) => t + presentPct(s.att), 0) / l.length * 10) / 10 : 0, avg, posted: pr.length, rate: pct(got, expected), wait: pr.reduce((t, a) => t + stats(a).wait, 0), pending: X.PENDING_SECS().includes(sec.id) };
    });
  }
  function teacherRows() {
    return D.teachers.map(t => {
      const a = L.assignments.filter(x => x.teacherId === t.id), w = a.filter(x => x.kind === "assignment"), cl = w.filter(x => x.due < today());
      let subs = 0, graded = 0, days = 0, dn = 0;
      cl.forEach(x => secStudents(x.secId).forEach(s => { const b = sub(x.id, s.id); if (b) { subs++; if (b.marks != null) { graded++; if (b.gradedOn) { days += Math.max(0, dayDiff(b.gradedOn, b.on)); dn++; } } } }));
      const open = w.filter(x => x.due >= today()).reduce((n, x) => n + stats(x).wait, 0);
      return { t, posted: w.length, mats: a.length - w.length, subs, graded, gr: pct(graded, subs), turn: dn ? Math.round(days / dn * 10) / 10 : 0, wait: subs - graded + open };
    });
  }
  function monitorView() {
    const rows = secRows().sort((a, b) => a.rate - b.rate), tr = teacherRows().sort((a, b) => a.gr - b.gr);
    const cl = closedStats(), rate = pct(cl.reduce((t, x) => t + x.s.n, 0), cl.reduce((t, x) => t + x.s.total, 0));
    const wait = works().reduce((t, a) => t + stats(a).wait, 0), flagged = tr.filter(r => r.subs >= 10 && r.gr < 60).length;
    return pageHead("Academics", "Academic Monitor", `Assignments, hand-in and grading across ${D.sections.length} sections and ${D.teachers.length} teachers`, "") + `
    <div class="grid g-kpi">
      ${kpi("Assignments posted", works().length, "edit", "tone-info", `${L.assignments.length - works().length} class materials shared`, "", "lmsA|all")}
      ${kpi("School hand-in rate", `${rate}<small>%</small>`, "users", rate >= 80 ? "tone-brand" : "tone-accent", "Of closed assignments", "", "lmsA|low")}
      ${kpi("Waiting for marks", wait, "clock", "tone-accent", "Handed in, not yet graded", "", "lmsA|grade")}
      ${kpi("Teachers to follow up", flagged, "alert", flagged ? "tone-bad" : "tone-good", "Graded under 60% of work", "")}
    </div>
    <div class="card"><div class="card-h"><div><h3>Sections</h3><div class="sub">Lowest hand-in first · click a section to open its results</div></div></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Section</th><th>Class teacher</th><th class="r">Attendance</th><th class="r">Avg result</th><th class="r">Assignments</th><th>Hand-in</th><th class="r">To grade</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="click" data-km-go="exams:${r.sec.id}"><td><b>${r.sec.label}</b>${r.pending ? ` <span class="pill warn">Attendance not marked</span>` : ""}</td><td>${h(r.sec.classTeacher.name)}</td><td class="r num">${r.att}%</td><td class="r num">${r.avg}%</td><td class="r num">${r.posted}</td><td><div style="display:flex;gap:8px;align-items:center">${meter(r.rate)}<span class="num" style="font-size:12.5px">${r.rate}%</span></div></td><td class="r num">${r.wait}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="card"><div class="card-h"><div><h3>Teachers</h3><div class="sub">Lowest grading rate first</div></div></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Teacher</th><th>Subject</th><th class="r">Assignments</th><th class="r">Materials</th><th class="r">Handed in</th><th>Graded</th><th class="r">Days to grade</th></tr></thead><tbody>
      ${tr.map(r => `<tr><td><div class="who">${av(r.t.name, r.t.color, "sm")}<div><b>${h(r.t.name)}</b><small class="mono">${h(r.t.empNo)}</small></div></div></td><td>${h(r.t.subject)}</td><td class="r num">${r.posted}</td><td class="r num">${r.mats}</td><td class="r num">${r.subs}</td><td><div style="display:flex;gap:8px;align-items:center">${meter(r.gr)}<span class="num" style="font-size:12.5px">${r.gr}%</span></div></td><td class="r num">${r.turn || "—"}</td></tr>`).join("")}</tbody></table></div></div>`;
  }

  /* ---------- head master dashboard ---------- */
  function headDash() {
    const act = D.students.filter(s => s.status === "Active"), todayIdx = D.schoolDays.length - 1;
    const rate = X.dailyRate(todayIdx), yRate = X.dailyRate(todayIdx - 1);
    const trend = D.schoolDays.slice(-20).map((d, k) => ({ label: `${d.getDate()} ${MON[d.getMonth()]}`, value: X.dailyRate(D.schoolDays.length - 20 + k) }));
    const res = act.map(s => ({ s, r: resultOf(2, s) })), passN = res.filter(x => x.r.pct >= 40).length, passRate = pct(passN, res.length);
    const byGrade = Array.from({ length: 10 }, (_, i) => { const l = res.filter(x => x.s.grade === i + 1); return { label: `Grade ${i + 1}`, value: l.length ? Math.round(l.reduce((t, x) => t + x.r.pct, 0) / l.length) : 0, color: "var(--brand)" }; }).map(x => ({ ...x, color: x.value >= 70 ? "var(--good)" : x.value >= 60 ? "var(--info)" : "var(--warn)" }));
    const review = D.exams.filter(e => !e.published);
    const filled = e => { let n = 0, t = 0; D.students.forEach(s => Object.values(D.marks[e.id + "|" + s.id]).forEach(v => { t++; if (v != null) n++; })); return pct(n, t); };
    const tr = teacherRows().filter(r => r.subs >= 10).sort((a, b) => a.gr - b.gr).slice(0, 4);
    const pend = X.PENDING_SECS();
    const low = act.map(s => ({ s, p: presentPct(s.att) })).filter(x => x.p < 75).sort((a, b) => a.p - b.p).slice(0, 5);
    const oct = D.invoices.filter(i => i.month === "Oct 2026"), billed = oct.reduce((t, i) => t + i.amount, 0), coll = oct.reduce((t, i) => t + i.paid, 0);
    const first = X.ME.name.replace(/^(Mrs?\.|Dr\.|Ms\.)\s*/, "").split(" ")[0];
    return pageHead("Overview", `Welcome, ${h(first)}`, `${fmtD(D.TODAY)} 2026 · Academic oversight for ${h(D.SCHOOL.name)}`, `<button class="btn" data-go="lms">${ic("exam")}Academic monitor</button><button class="btn primary" data-act="compose">${ic("mega")}New notice</button>`) + `
    <div class="grid g-kpi">
      ${kpi("Enrolled students", act.length, "users", "tone-brand", `${D.sections.length} sections · ${D.teachers.length} teachers`, "", "students")}
      ${kpi("Present today", `${rate}<small>%</small>`, "check", "tone-info", `<span class="delta ${rate >= yRate ? "up" : "down"}">${rate >= yRate ? "+" : ""}${(rate - yRate).toFixed(1)}</span> vs yesterday · ${pend.length} sections not marked`, C.spark(trend.slice(-8).map(t => t.value), "var(--info)"), "present")}
      ${kpi("First Term pass rate", `${passRate}<small>%</small>`, "exam", passRate >= 90 ? "tone-brand" : "tone-accent", `${res.length - passN} students below 40%`, "", "resultAll|all|pct")}
      ${kpi("Work handed in", `${pct(closedStats().reduce((t, x) => t + x.s.n, 0), closedStats().reduce((t, x) => t + x.s.total, 0))}<small>%</small>`, "edit", "tone-accent", "Of closed assignments", "", "lmsA|low")}
    </div>
    ${review.length ? `<div class="card"><div class="card-h"><div><h3>Waiting for your approval</h3><div class="sub">Results stay hidden from students and parents until you publish them</div></div><span class="pill warn">${review.length}</span></div><div class="card-b list">
      ${review.map(e => `<div class="li">${ico("exam", "tone-bad")}<div class="grow"><b>${h(e.name)}</b><small>${e.date} · marks entered ${filled(e)}%</small></div><button class="btn sm" data-go="exams">Review</button><button class="btn sm primary" data-lm-publish="${e.id}" ${filled(e) < 100 ? `data-tip="Some marks are still missing"` : ""}>${ic("mega")}Approve and publish</button></div>`).join("")}</div></div>` : ""}
    <div class="grid g-2-1">
      <div class="card"><div class="card-h"><div><h3>Daily attendance, last 4 weeks</h3><div class="sub">Share of active students marked present or late</div></div></div><div class="card-b">${C.area(trend, { min: 80, max: 100, suffix: "%", target: 90, targetLabel: "Target 90%", label: "Attendance trend" })}</div></div>
      <div class="card"><div class="card-h"><div><h3>Attendance not marked</h3><div class="sub">Today</div></div><span class="pill ${pend.length ? "warn" : "good"}">${pend.length} sections</span></div><div class="card-b list">
        ${pend.length ? pend.map(id => { const sec = secById(id); return `<div class="li">${av(sec.classTeacher.name, sec.classTeacher.color, "sm")}<div class="grow"><b>Grade ${sec.grade}-${sec.name}</b><small>${h(sec.classTeacher.name)}</small></div><button class="btn sm" data-remind="${h(sec.classTeacher.name)}">Remind</button></div>`; }).join("") : `<div class="empty">Every section has marked attendance.</div>`}</div></div>
    </div>
    <div class="grid g-3">
      <div class="card"><div class="card-h"><div><h3>First Term average by grade</h3><div class="sub">All sections, out of 100</div></div></div><div class="card-b">${C.hbars(byGrade, { max: 100, suffix: "%", labelW: "64px" })}</div></div>
      <div class="card"><div class="card-h"><div><h3>Teachers to follow up</h3><div class="sub">Lowest grading rate</div></div><button class="btn sm ghost" data-go="lms">All ${ic("arrow")}</button></div><div class="card-b list">
        ${tr.map(r => `<div class="li">${av(r.t.name, r.t.color, "sm")}<div class="grow"><b>${h(r.t.name)}</b><small>${h(r.t.subject)} · ${r.subs - r.graded} to grade</small></div><span class="pill ${r.gr < 60 ? "bad" : "warn"}">${r.gr}%</span></div>`).join("") || `<div class="empty">Nothing to follow up.</div>`}</div></div>
      <div class="card"><div class="card-h"><div><h3>Low attendance</h3><div class="sub">Below 75% over 8 weeks</div></div></div><div class="card-b list">
        ${low.map(x => `<div class="li click" data-student="${x.s.id}" style="cursor:pointer">${av(x.s.name, x.s.color, "sm")}<div class="grow"><b>${h(x.s.name)}</b><small>Grade ${x.s.grade}-${x.s.section}</small></div><b class="num" style="color:var(--bad)">${x.p}%</b></div>`).join("") || `<div class="empty">No one is below 75%.</div>`}</div></div>
    </div>
    <div class="card card-b" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${ico("cash", "tone-brand")}<div class="grow"><b>October fee collection: ${rsK(coll)} of ${rsK(billed)} (${pct(coll, billed)}%)</b><div class="hint">Read-only summary. Recording payments is done by the school office.</div></div><button class="btn sm" data-go="fees">Open fees</button></div>`;
  }

  /* ---------- roles & access ---------- */
  const ROLES = [
    ["Head Master", "shield", "tone-brand", "Runs academics for the whole school.",
      ["School-wide dashboard: attendance, results, hand-in and grading", "Approves and publishes exam results", "Sees every student, teacher, timetable and fee summary", "Posts notices to any audience", "Follows up teachers on grading and sections on attendance"],
      ["Cannot mark attendance or enter marks", "Cannot record fee payments or admit students"]],
    ["Teacher", "teacher", "tone-info", "Teaches their own sections.",
      ["Marks attendance, by hand or with class photos", "Enters marks for their subject", "Posts assignments and class materials", "Grades hand-ins and writes feedback", "Sees only their own students, with guardian contact"],
      ["Cannot see fees or other teachers' sections", "Cannot publish results"]],
    ["Student", "student", "tone-accent", "Learns and hands in work.",
      ["Sees assignments, class materials, marks and feedback", "Hands in answers until they are graded", "Own attendance, timetable, results and fee status", "Classmates appear by name only"],
      ["Cannot see classmates' contact details, marks or fees", "Cannot change graded work"]],
    ["Parent", "parent", "tone-brand", "Follows their children.",
      ["Switches between their own children", "Attendance, results, assignments and fee challans", "Notices for parents"],
      ["Read-only: cannot hand in work", "Cannot see other students' details"]],
    ["Admin (Office)", "admin", "tone-bad", "Runs the school office.",
      ["Admissions and student records", "Fee challans and payments", "Library issue and returns", "Face enrolment and attendance monitoring", "Notices"],
      ["Cannot publish results or grade work"]]
  ];
  function rolesView() {
    return pageHead("Administration", "Roles & Access", "What each person can see and do in Monitor. The server enforces these rules, not just the screens.", "") + `
    <div class="people">${ROLES.map(([n, i, t, d, can, no]) => `<div class="card person"><div class="ph">${ico(i, t)}<div><b>${n}</b><small>${d}</small></div></div>
      <div class="card-b" style="padding:0"><div class="hint" style="margin-bottom:6px">Can</div><ul style="margin:0 0 12px;padding-left:18px;display:grid;gap:4px;font-size:13px">${can.map(x => `<li>${x}</li>`).join("")}</ul>
      <div class="hint" style="margin-bottom:6px">Cannot</div><ul style="margin:0;padding-left:18px;display:grid;gap:4px;font-size:13px;color:var(--ink-3)">${no.map(x => `<li>${x}</li>`).join("")}</ul></div></div>`).join("")}</div>`;
  }

  /* ---------- KPI lists ---------- */
  function lmsA(mode) {
    const r = role();
    if (r === "student" || r === "parent") {
      const st = X.viewChild(), sOf = a => state(a, sub(a.id, st.id));
      return {
        title: "My assignments", sort: "due", desc: [], note: "Click a row to open it",
        filters: [["all", "All"], ["todo", "To do"], ["missing", "Missing"], ["wait", "Awaiting marks"], ["graded", "Graded"]],
        filter: (x, f) => f === "all" || (f === "wait" ? ["submitted", "late"].includes(x.st) : x.st === f),
        search: x => `${x.title} ${x.subject}`,
        rows: () => works().filter(a => a.secId === st.secId).map(a => { const s = sub(a.id, st.id); return { a, title: a.title, subject: a.subject, due: a.due, st: sOf(a), score: s && s.marks != null ? Math.round(s.marks / a.max * 100) : -1, s }; }),
        click: x => `data-lm-open="${x.a.id}"`,
        cols: [["title", "Assignment", x => `<b>${h(x.title)}</b>`], ["subject", "Subject", x => subjTag(x.subject)], ["due", "Due", x => `${nice(x.due)}<br><small style="color:var(--ink-3)">${dueTxt(x.due)}</small>`],
          ["st", "Status", x => pillS(x.st)], ["score", "Marks", x => x.s && x.s.marks != null ? `<b class="num">${x.s.marks}/${x.a.max}</b>` : muted("—"), false, "r"]]
      };
    }
    const base = r === "teacher" ? mine().filter(a => a.kind === "assignment") : works();
    return {
      title: r === "teacher" ? "My assignments" : "Assignments, whole school", sort: "due", desc: ["due", "wait", "n"], note: "Click a row to open it",
      filters: [["all", "All"], ["open", "Open now"], ["grade", "Needs grading"], ["low", "Low hand-in (<75%)"]],
      filter: (x, f) => f === "all" || (f === "open" ? x.a.due >= today() : f === "grade" ? x.wait > 0 : x.a.due < today() && x.rate < 75),
      search: x => `${x.title} ${x.sec.label} ${x.subject} ${x.teacher}`,
      rows: () => base.map(a => { const s = stats(a), sec = secById(a.secId); return { a, title: a.title, sec, secK: X.secKey(sec), subject: a.subject, teacher: (teacherOf(a.teacherId) || {}).name || "", due: a.due, n: s.n, total: s.total, wait: s.wait, rate: s.rate, cls: X.secKey(sec) }; }),
      click: x => `data-lm-open="${x.a.id}"`,
      cols: [["title", "Assignment", x => `<b>${h(x.title)}</b>`], ["secK", "Section", x => x.sec.label], ["subject", "Subject", x => subjTag(x.subject)], ...(r === "teacher" ? [] : [["teacher", "Teacher", x => h(x.teacher)]]),
        ["due", "Due", x => nice(x.due), false], ["n", "Handed in", x => `<span class="num">${x.n}/${x.total}</span> <small style="color:var(--ink-3)">${x.rate}%</small>`, false, "r"], ["wait", "To grade", x => x.wait ? `<span class="pill warn">${x.wait}</span>` : muted("0"), false, "r"]]
    };
  }
  const muted = t => `<span style="color:var(--ink-3)">${t}</span>`;
  function lmsSubj() {
    const st = X.viewChild(), tt = D.timetable[st.secId] || {}, teach = {};
    Object.values(tt).forEach(day => Object.values(day).forEach(c => { if (c && c !== "off" && c.subject && c.teacher && !c.activity && !teach[c.subject]) teach[c.subject] = c.teacher.name; }));
    const subs = D.subjectsFor(st.grade);
    return {
      title: `Subjects · Grade ${st.grade}-${st.section} (${subs.length})`, sort: "subject", desc: ["todo", "n"], note: "All subjects of this class",
      filters: [["all", "All"], ["todo", "With work to do"]],
      filter: (x, f) => f === "all" || x.todo > 0,
      search: x => `${x.subject} ${x.teacher}`,
      rows: () => subs.map(sj => { const w = works().filter(a => a.secId === st.secId && a.subject === sj); return { subject: sj, teacher: teach[sj] || "—", n: w.length, todo: w.filter(a => state(a, sub(a.id, st.id)) === "todo").length }; }),
      click: () => "",
      cols: [["subject", "Subject", x => subjTag(x.subject) + " <b>" + h(x.subject) + "</b>"], ["teacher", "Teacher", x => h(x.teacher)], ["n", "Assignments", x => '<span class="num">' + x.n + "</span>", false, "r"], ["todo", "To do", x => x.todo ? '<span class="pill warn">' + x.todo + "</span>" : muted("0"), false, "r"]]
    };
  }
  function resultAll(mode) {
    return {
      title: "First Term results, whole school", sort: "pct", desc: ["pct", "obt"], note: "Click a student to open the report card",
      filters: [["all", "All"], ["pass", "Passed"], ["fail", "Failed"]], filter: (x, f) => f === "all" || (f === "pass" ? x.pct >= 40 : x.pct < 40),
      rows: () => D.students.filter(s => s.status === "Active").map(s => { const r = resultOf(2, s); return { s, name: s.name, cls: classKey(s), pct: r.pct, obt: r.obt, tot: r.tot, grade: r.grade }; }),
      total: rows => rows.length ? `average ${Math.round(rows.reduce((t, x) => t + x.pct, 0) / rows.length * 10) / 10}%` : "",
      click: x => `data-report="${x.s.id}" data-exam="2"`,
      cols: [["name", "Student", x => who(x.s)], ["cls", "Class", x => `${x.s.grade}-${x.s.section}`], ["obt", "Total", x => `<span class="num">${x.obt}</span><small style="color:var(--ink-3)">/${x.tot}</small>`, false, "r"], ["pct", "%", x => `<b class="num">${x.pct}%</b>`, false, "r"], ["grade", "Grade", x => `<span class="tag">${x.grade[1]}</span>`, true]]
    };
  }

  /* ---------- actions ---------- */
  const errMsg = t => { const e = $("#lmErr"); if (e) { e.hidden = false; e.textContent = t; } else toast(t, "alert"); };
  document.addEventListener("click", e => {
    const t = e.target, q = s => t.closest(s); let el;
    if ((el = q("[data-lm-open]"))) { const a = asgn(+el.dataset.lmOpen); if (!a) return; if (role() === "student" || role() === "parent") learnerOpen(a); else gradeModal(a, role() !== "teacher"); return; }
    if ((el = q("[data-lm-f]"))) { S.lm.f = el.dataset.lmF; render(); return; }
    if ((el = q("[data-lm-new]"))) { newModal(el.dataset.lmNew); return; }
    if ((el = q("[data-lm-publish]"))) {
      const ex = D.exams.find(x => x.id === +el.dataset.lmPublish); el.disabled = true;
      API.post("exam_publish", { exam_id: ex.id }).then(() => { ex.published = true; render(); toast(`${ex.name} published to students and parents`, "mega"); }).catch(er => { el.disabled = false; toast(er.message, "alert"); }); return;
    }
    if ((el = q("[data-lm-post]"))) {
      const kind = el.dataset.lmPost, body = { kind, sec_id: $("#lnSec").value, subject: $("#lnSubj").value, title: $("#lnTitle").value, instr: $("#lnInstr").value, link: $("#lnLink").value };
      if (kind === "assignment") { body.due = $("#lnDue").value; body.max = $("#lnMax").value; }
      el.disabled = true;
      API.post("lms_post", body).then(r => { L.assignments.unshift(r.item); S.lm.sec = r.item.secId; closeLayers(); render(); toast(kind === "assignment" ? "Assignment published. Students can see it now." : "Material posted", "check"); })
        .catch(er => { el.disabled = false; errMsg(er.message); }); return;
    }
    if ((el = q("[data-lm-fx]"))) { if (pend.file) pend.file = null; else pend.drop = true; paintFile(); return; }
    if ((el = q("[data-lm-submit]"))) {
      const a = asgn(+el.dataset.lmSubmit), ans = $("#lmAns").value.trim(), lnk = $("#lmLink").value.trim(), keeps = pend.file || (pend.sub && pend.sub.fileName && !pend.drop);
      if (!ans && !lnk && !keeps) { errMsg("Upload your work, write your answer or paste a link."); return; }
      const fd = new FormData(); fd.append("id", a.id); fd.append("answer", $("#lmAns").value); fd.append("link", $("#lmLink").value);
      if (pend.file) fd.append("file", pend.file, pend.file.name); else if (pend.drop) fd.append("remove_file", "1");
      const label = el.innerHTML; el.disabled = true; if (pend.file) el.innerHTML = '<span class="spin"></span>Uploading…';
      API.upload("lms_submit", fd).then(r => {
        const old = sub(a.id, r.sub.sid); if (old) Object.assign(old, r.sub); else L.submissions.push(r.sub);
        pend = { file: null, drop: false, sub: null };
        closeLayers(); render(); toast(r.late ? "Handed in (marked late)" : "Handed in. Your teacher will check it.", "check");
      }).catch(er => { el.disabled = false; el.innerHTML = label; errMsg(er.message); }); return;
    }
    if ((el = q("[data-lm-save]"))) {
      const a = asgn(+el.dataset.lmSave), grades = {}; let bad = 0;
      document.querySelectorAll("[data-lm-mk]").forEach(inp => {
        const sid = +inp.dataset.lmMk, b = sub(a.id, sid), v = inp.value.trim(), fb = (document.querySelector(`[data-lm-fb="${sid}"]`) || {}).value || "", n = parseFloat(v);
        inp.classList.remove("err");
        if (v === "" || (b.marks != null && n === b.marks && fb === b.feedback)) return;
        if (isNaN(n) || n < 0 || n > a.max) { inp.classList.add("err"); bad++; return; }
        grades[sid] = { marks: n, feedback: fb };
      });
      if (bad) { errMsg(`Marks must be between 0 and ${a.max}. Fix the ${bad} red ${bad > 1 ? "entries" : "entry"}.`); return; }
      if (!Object.keys(grades).length) { toast("Nothing to save yet"); return; }
      el.disabled = true;
      API.post("lms_grade", { id: a.id, grades }).then(r => {
        r.graded.forEach(sid => { const b = sub(a.id, sid), g = grades[sid]; b.marks = g.marks; b.feedback = g.feedback; b.gradedOn = r.on; });
        render(); toast(`${r.graded.length} graded`, "check"); gradeModal(a, false);
      }).catch(er => { el.disabled = false; errMsg(er.message); }); return;
    }
    if ((el = q("[data-lm-del],[data-lm-delmat]"))) {
      const id = +(el.dataset.lmDel || el.dataset.lmDelmat);
      if (el.dataset.arm !== "1") { el.dataset.arm = "1"; el.innerHTML = `${ic("trash")}Click again to delete`; el.classList.add("danger"); setTimeout(() => { if (el.isConnected) { el.dataset.arm = ""; el.classList.remove("danger"); } }, 4000); return; }
      API.post("lms_delete", { id }).then(() => { L.assignments = L.assignments.filter(a => a.id !== id); L.submissions = L.submissions.filter(s => s.aid !== id); idx = null; closeLayers(); render(); toast("Deleted", "trash"); }).catch(er => toast(er.message, "alert")); return;
    }
  });
  document.addEventListener("change", e => { if (e.target.id === "lmFile") { const f = e.target.files[0]; e.target.value = ""; if (f) pickFile(f); return; } if (e.target.id === "lnSec") { $("#lnSubj").innerHTML = X.mySubjects(e.target.value).map(x => `<option>${h(x)}</option>`).join(""); } if (e.target.id === "lmSec") { S.lm.sec = e.target.value; render(); } });
  const dz = e => e.target.closest && e.target.closest("#lmFileBox");
  document.addEventListener("dragover", e => { const z = dz(e); if (z) { e.preventDefault(); z.classList.add("over"); } });
  document.addEventListener("dragleave", e => { const z = dz(e); if (z) z.classList.remove("over"); });
  document.addEventListener("drop", e => { const z = dz(e); if (!z) return; e.preventDefault(); z.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) pickFile(f); });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.lmOpen !== undefined) e.target.click(); });

  return {
    view: () => role() === "teacher" ? teacherView() : role() === "headmaster" ? monitorView() : learnerView(),
    roles: rolesView, headDash, todo, nice, lists: { lmsA, lmsSubj, resultAll }, teacherToGrade: () => mine().filter(a => a.kind === "assignment").reduce((t, a) => t + stats(a).wait, 0)
  };
};
