/* EduManage staff: teacher attendance and salary.
   Permanent staff: monthly salary / working days of the month x paid days.
   Visiting staff: day rate x days attended. */
window.STAFF = function (X) {
  const { D, S, API, toast, openModal, closeLayers, render, h, ic, av, pageHead, kpi, rs, rsK, fmtD, MON } = X;
  const $ = s => document.querySelector(s);
  const ST = D.staff = D.staff || { people: {}, paid: [] };
  S.sf = { tab: "payroll", month: null, day: null, marks: {}, markDay: null };
  const role = () => S.role;
  const canEdit = () => role() === "admin";
  const ico = (n, t) => `<span class="k-ic ${t}" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center">${ic(n)}</span>`;
  const muted = t => `<span style="color:var(--ink-3)">${t}</span>`;

  /* ---------- month and pay maths ---------- */
  const monthOf = d => `${MON[d.getMonth()]} ${d.getFullYear()}`;
  const months = () => [...new Set(D.schoolDays.map(monthOf))];
  const curMonth = () => { if (!S.sf.month || !months().includes(S.sf.month)) S.sf.month = months()[months().length - 1]; return S.sf.month; };
  const dayIdx = month => D.schoolDays.map((d, i) => monthOf(d) === month ? i : -1).filter(i => i >= 0);
  const person = tid => ST.people[String(tid)];
  const paidRec = (tid, month) => ST.paid.find(p => p.tid === tid && p.month === month);
  function calc(tid, month) {
    const p = person(tid); if (!p) return null;
    const ix = dayIdx(month), st = ix.map(i => p.att[i]);
    const n = c => st.filter(x => x === c).length, work = ix.length;
    const P = n("P"), T = n("T"), L = n("L"), A = n("A"), U = n("-");
    const perm = p.type === "Permanent", paidDays = perm ? P + T + L : P + T;
    const perDay = perm ? (work ? p.pay / work : 0) : p.pay;
    const payable = perm ? Math.round(perDay * paidDays) : p.pay * paidDays;
    const rec = paidRec(tid, month);
    return { type: p.type, pay: p.pay, work, P, T, L, A, U, paidDays, perDay, payable, rec, st, ix, perm };
  }
  const money = v => `Rs ${Math.round(v).toLocaleString("en-US")}`;
  const basis = p => p.type === "Permanent" ? `${money(p.pay)} / month` : `${money(p.pay)} / day`;
  const typePill = t => `<span class="pill ${t === "Visiting" ? "info" : "muted"}">${t}</span>`;
  const teachers = () => (role() === "teacher" ? D.teachers.filter(t => t.id === X.ME.ref_id) : D.teachers);
  const formula = c => c.perm
    ? `${money(c.pay)} ÷ ${c.work} working days = <b>${money(c.perDay)}</b> per day × ${c.paidDays} paid days = <b>${money(c.payable)}</b>`
    : `${money(c.pay)} per day × ${c.paidDays} days attended = <b>${money(c.payable)}</b>`;
  const rule = `<b>How it is worked out.</b> Permanent staff: monthly salary ÷ working days of the month = pay per day. Paid days are Present, Late and approved Leave. Absent days are cut. Visiting staff: a fixed rate for each day they attend (Present or Late). Leave and Absent are not paid.`;

  /* ---------- office / head master ---------- */
  function view() {
    if (role() === "teacher") return selfView();
    const month = curMonth(), tab = S.sf.tab;
    return pageHead("Staff", "Staff Attendance & Payroll", `${D.teachers.length} teachers · ${D.teachers.filter(t => person(t.id).type === "Visiting").length} visiting`,
      `<div class="seg" role="group" aria-label="Tab">${[["payroll", "Payroll"], ["attendance", "Attendance"]].map(([v, l]) => `<button data-sf-tab="${v}" aria-pressed="${tab === v}">${l}</button>`).join("")}</div>`) + (tab === "attendance" ? attendance() : payroll(month));
  }
  function payroll(month) {
    const rows = D.teachers.map(t => ({ t, c: calc(t.id, month) })).filter(x => x.c);
    const sum = f => rows.filter(f).reduce((a, x) => a + x.c.payable, 0);
    const toPay = sum(x => !x.c.rec), unmarked = rows.reduce((a, x) => a + x.c.U, 0);
    return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><select class="input" id="sfMonth" style="width:auto" aria-label="Month">${months().map(m => `<option ${m === month ? "selected" : ""}>${m}</option>`).join("")}</select>
      <span class="hint">${rows[0] ? rows[0].c.work : 0} working days in ${month}${unmarked ? ` · <b style="color:var(--bad)">${unmarked} attendance entries still not marked</b>` : ""}</span></div>
    <div class="grid g-kpi">
      ${kpi("Total payable", rsK(sum(() => true)), "cash", "tone-brand", `${rows.length} teachers for ${month}`, "", "payroll|all")}
      ${kpi("Permanent staff", rsK(sum(x => x.c.perm)), "teacher", "tone-info", `${rows.filter(x => x.c.perm).length} teachers`, "", "payroll|Permanent")}
      ${kpi("Visiting staff", rsK(sum(x => !x.c.perm)), "users", "tone-accent", `${rows.filter(x => !x.c.perm).length} teachers, paid per day`, "", "payroll|Visiting")}
      ${kpi("Still to pay", rsK(toPay), "alert", toPay ? "tone-bad" : "tone-good", `${rows.filter(x => !x.c.rec).length} salaries pending`, "", "payroll|unpaid")}
    </div>
    <div class="card"><div class="card-h"><div><h3>Salary sheet · ${month}</h3><div class="sub">Click a teacher to open the salary slip</div></div></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Teacher</th><th>Type</th><th>Pay</th><th class="r">Working</th><th class="r">Present</th><th class="r">Leave</th><th class="r">Absent</th><th class="r">Per day</th><th class="r">Payable</th><th>Status</th>${canEdit() ? "<th></th>" : ""}</tr></thead><tbody>
      ${rows.map(({ t, c }) => `<tr class="click" data-sf-slip="${t.id}" tabindex="0"><td><div class="who">${av(t.name, t.color, "sm")}<div><b>${h(t.name)}</b><small class="mono">${h(t.empNo)}</small></div></div></td><td>${typePill(c.type)}</td><td>${basis(person(t.id))}</td><td class="r num">${c.work}</td><td class="r num">${c.P + c.T}</td><td class="r num">${c.L}</td><td class="r num">${c.A}</td><td class="r num">${money(c.perDay)}</td><td class="r"><b class="num">${money(c.payable)}</b></td><td>${c.rec ? `<span class="pill good">Paid ${c.rec.on.slice(5)}</span>` : `<span class="pill warn">Pending</span>`}</td>${canEdit() ? `<td class="r"><button class="btn sm" data-sf-edit="${t.id}">${ic("edit")}Pay</button></td>` : ""}</tr>`).join("")}</tbody></table></div></div>
    <div class="card card-b" style="font-size:13px;line-height:1.6">${rule}</div>`;
  }
  function attendance() {
    const days = D.schoolDays.map((d, i) => ({ d, i })).filter(x => x.i < D.schoolDays.length).reverse().slice(0, 15);
    if (!S.sf.day || !days.some(x => x.i === S.sf.day)) S.sf.day = D.schoolDays.length - 1;
    const di = S.sf.day;
    if (S.sf.markDay !== di) { S.sf.markDay = di; S.sf.marks = {}; D.teachers.forEach(t => { const c = person(t.id).att[di]; S.sf.marks[t.id] = c !== "-" ? c : person(t.id).type === "Visiting" ? "A" : "P"; }); }
    const cnt = k => D.teachers.filter(t => S.sf.marks[t.id] === k).length, ro = !canEdit(), notDone = D.teachers.filter(t => person(t.id).att[di] === "-").length;
    return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><select class="input" id="sfDay" style="width:auto" aria-label="Day">${days.map(x => `<option value="${x.i}" ${x.i === di ? "selected" : ""}>${fmtD(x.d)}${x.i === D.schoolDays.length - 1 ? " (today)" : ""}</option>`).join("")}</select>
      ${ro ? `<span class="hint">Read-only. The school office marks staff attendance.</span>` : `<button class="btn" data-sf-allp>${ic("ok")}All present</button><button class="btn primary" data-sf-save>${ic("check")}Save attendance</button>`}
      ${notDone ? `<span class="pill warn">${notDone} not marked for this day</span>` : `<span class="pill good">Marked</span>`}</div>
    <div class="att-sum">${[["P", "Present", "var(--good)"], ["A", "Absent", "var(--bad)"], ["L", "Leave", "var(--info)"], ["T", "Late", "var(--warn)"]].map(([k, l, c]) => `<div class="chipc"><i style="width:10px;height:10px;border-radius:3px;background:${c}"></i>${l}<b class="num">${cnt(k)}</b></div>`).join("")}<div class="chipc">Total<b class="num">${D.teachers.length}</b></div></div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Teacher</th><th>Type</th><th>Last 10 days</th><th class="r">Attendance</th><th>${fmtD(D.schoolDays[di])}</th></tr></thead><tbody>
      ${D.teachers.map(t => { const p = person(t.id), pr = [...p.att].filter(c => c !== "-"), pc = pr.length ? Math.round(pr.filter(c => "PT".includes(c)).length / pr.length * 100) : 0;
        return `<tr><td><div class="who">${av(t.name, t.color, "sm")}<div><b>${h(t.name)}</b><small class="mono">${h(t.empNo)}</small></div></div></td><td>${typePill(p.type)}</td><td><div class="streak">${[...p.att.slice(-11, -1)].map(c => `<i class="${c === "-" ? "x" : c}"></i>`).join("")}</div></td><td class="r num">${pc}%</td>
        <td><div class="mark" role="group" aria-label="Status for ${h(t.name)}">${["P", "A", "L", "T"].map(v => `<button data-sf-mark="${t.id}" data-v="${v}" ${ro ? "disabled" : ""} aria-pressed="${S.sf.marks[t.id] === v}" title="${{ P: "Present", A: "Absent", L: "Leave", T: "Late" }[v]}">${v === "T" ? "LT" : v}</button>`).join("")}</div></td></tr>`; }).join("")}</tbody></table></div></div>`;
  }

  /* ---------- a teacher's own page ---------- */
  function selfView() {
    const tid = X.ME.ref_id, month = curMonth(), c = calc(tid, month); if (!c) return pageHead("Staff", "My Attendance & Pay", "No staff record found.");
    let cells = ["Mon", "Tue", "Wed", "Thu", "Fri"].map(d => `<div class="hd">${d}</div>`).join("");
    const first = D.schoolDays[c.ix[0]].getDay(); for (let i = 1; i < first; i++) cells += `<div></div>`;
    c.ix.forEach((di, k) => { const d = D.schoolDays[di], v = c.st[k]; cells += `<div class="cell ${v === "-" ? "x" : v}" data-tip="${fmtD(d)}: ${{ P: "Present", A: "Absent", L: "Leave", T: "Late", "-": "Not marked" }[v]}">${d.getDate()}</div>`; });
    return pageHead("My Work", "My Attendance & Pay", `${h(X.ME.name)} · ${typePill(c.type)}`, `<select class="input" id="sfMonth" style="width:auto" aria-label="Month">${months().map(m => `<option ${m === month ? "selected" : ""}>${m}</option>`).join("")}</select>`) + `
    <div class="grid g-kpi">
      ${kpi("Days present", c.P + c.T, "check", "tone-brand", `of ${c.work} working days${c.T ? ` · ${c.T} late` : ""}`)}
      ${kpi("Leave / absent", `${c.L} / ${c.A}`, "alert", c.A ? "tone-bad" : "tone-info", c.perm ? "Leave is paid, absent is cut" : "Not paid for these days")}
      ${kpi("Pay per day", money(c.perDay), "cash", "tone-accent", basis(person(tid)))}
      ${kpi("Payable for " + month.split(" ")[0], money(c.payable), "receipt", c.rec ? "tone-brand" : "tone-info", c.rec ? `Paid on ${c.rec.on}` : "Not paid yet")}
    </div>
    <div class="grid g-2-1">
      <div class="card"><div class="card-h"><h3>${month}</h3><div class="legend"><span><i style="background:var(--good)"></i>Present</span><span><i style="background:var(--warn)"></i>Late</span><span><i style="background:var(--info)"></i>Leave</span><span><i style="background:var(--bad)"></i>Absent</span></div></div><div class="card-b"><div class="heat">${cells}</div></div></div>
      <div class="card"><div class="card-h"><h3>Salary slip</h3>${c.rec ? `<span class="pill good">Paid</span>` : `<span class="pill warn">Pending</span>`}</div><div class="card-b" style="font-size:13.5px;line-height:1.7">${formula(c)}${c.U ? `<p class="hint">${c.U} day${c.U > 1 ? "s are" : " is"} not marked yet, so the amount can still change.</p>` : ""}<hr style="border:0;border-top:1px solid var(--line);margin:12px 0"><p class="hint" style="margin:0">${rule}</p></div></div>
    </div>`;
  }

  /* ---------- salary slip and pay settings ---------- */
  function slip(tid, month) {
    const t = D.teachers.find(x => x.id === tid), c = calc(tid, month);
    openModal(`Salary slip · ${month}`, `<div class="li" style="border:0;padding:0">${av(t.name, t.color)}<div class="grow"><b>${h(t.name)}</b><small>${h(t.empNo)} · ${h(t.subject)}</small></div>${typePill(c.type)}</div>
      <div class="kv" style="margin-top:14px"><div><span>Pay basis</span><b>${basis(person(tid))}</b></div><div><span>Working days</span><b>${c.work}</b></div><div><span>Present / Late</span><b>${c.P} / ${c.T}</b></div><div><span>Leave</span><b>${c.L}${c.perm ? "" : " (unpaid)"}</b></div><div><span>Absent</span><b>${c.A}</b></div><div><span>Paid days</span><b>${c.paidDays}</b></div></div>
      <div class="card card-b" style="margin-top:14px;line-height:1.7">${formula(c)}</div>
      ${c.U ? `<p class="hint" style="color:var(--bad)">${c.U} day${c.U > 1 ? "s are" : " is"} not marked in the attendance yet. Mark them first, then pay.</p>` : ""}
      <p class="hint">${rule}</p>`,
      `${c.rec ? `<span class="pill good">Paid ${c.rec.on} · ${money(c.rec.amount)}</span>` : canEdit() ? `<button class="btn" data-sf-edit="${tid}">${ic("edit")}Change pay</button>` : `<span class="pill warn">Pending</span>`}<div style="display:flex;gap:8px">${!c.rec && canEdit() ? `<button class="btn primary" data-sf-pay="${tid}|${month}">${ic("ok")}Mark as paid · ${money(c.payable)}</button>` : ""}<button class="btn" data-close>Close</button></div>`);
  }
  function editModal(tid) {
    const t = D.teachers.find(x => x.id === tid), p = person(tid);
    openModal("Salary and staff type", `<p class="hint" style="margin:0 0 12px"><b>${h(t.name)}</b></p><div class="form-grid">
      <div class="field"><label for="spType">Staff type</label><select class="input" id="spType"><option ${p.type === "Permanent" ? "selected" : ""}>Permanent</option><option ${p.type === "Visiting" ? "selected" : ""}>Visiting</option></select></div>
      <div class="field"><label for="spPay" id="spLbl">${p.type === "Permanent" ? "Total monthly salary (Rs)" : "Rate per day (Rs)"}</label><input class="input num" id="spPay" value="${p.pay}" inputmode="numeric"></div></div>
      <p class="hint" id="spHint">${p.type === "Permanent" ? "The monthly salary is divided by the working days of each month to get the pay per day." : "A visiting teacher is paid this amount for every day they attend."}</p><span class="err-msg" id="spErr" hidden></span>`,
      `<button class="btn" data-close>Cancel</button><button class="btn primary" data-sf-setpay="${tid}">${ic("ok")}Save</button>`);
  }

  /* ---------- KPI list ---------- */
  function payrollList(mode) {
    return {
      title: `Payroll · ${curMonth()}`, sort: "payable", desc: ["payable", "present", "perDay"], note: "Click a row to open the salary slip",
      filters: [["all", "All"], ["Permanent", "Permanent"], ["Visiting", "Visiting"], ["unpaid", "Pending"], ["paid", "Paid"]],
      filter: (r, f) => f === "all" || (f === "unpaid" ? !r.c.rec : f === "paid" ? !!r.c.rec : r.c.type === f),
      search: r => `${r.t.name} ${r.t.empNo} ${r.t.subject} ${r.c.type}`,
      rows: () => D.teachers.map(t => ({ t, c: calc(t.id, curMonth()), name: t.name, cls: t.id })).filter(r => r.c).map(r => ({ ...r, payable: r.c.payable, present: r.c.P + r.c.T, perDay: r.c.perDay, type: r.c.type })),
      total: rows => `total ${money(rows.reduce((a, r) => a + r.payable, 0))}`,
      click: r => `data-sf-slip="${r.t.id}"`,
      cols: [["name", "Teacher", r => `<div class="who">${av(r.t.name, r.t.color, "sm")}<div><b>${h(r.t.name)}</b><small class="mono">${h(r.t.empNo)}</small></div></div>`], ["type", "Type", r => typePill(r.type)],
        ["present", "Present", r => `<span class="num">${r.present}</span><small style="color:var(--ink-3)">/${r.c.work}</small>`, false, "r"], ["perDay", "Per day", r => `<span class="num">${money(r.perDay)}</span>`, false, "r"],
        ["payable", "Payable", r => `<b class="num">${money(r.payable)}</b>`, false, "r"], ["st", "Status", r => r.c.rec ? `<span class="pill good">Paid</span>` : `<span class="pill warn">Pending</span>`, true]]
    };
  }

  /* ---------- actions ---------- */
  document.addEventListener("click", e => {
    const t = e.target, q = s => t.closest(s); let el;
    if ((el = q("[data-sf-edit]"))) { e.stopPropagation(); editModal(+el.dataset.sfEdit); return; }
    if ((el = q("[data-sf-slip]"))) { slip(+el.dataset.sfSlip, curMonth()); return; }
    if ((el = q("[data-sf-tab]"))) { S.sf.tab = el.dataset.sfTab; render(); return; }
    if ((el = q("[data-sf-mark]"))) { S.sf.marks[+el.dataset.sfMark] = el.dataset.v; render(); return; }
    if (q("[data-sf-allp]")) { D.teachers.forEach(x => { if (person(x.id).type !== "Visiting") S.sf.marks[x.id] = "P"; }); render(); return; }
    if ((el = q("[data-sf-save]"))) {
      el.disabled = true; const di = S.sf.day, day = X.ymd(D.schoolDays[di]);
      API.post("staff_att_save", { day, marks: S.sf.marks }).then(r => { D.teachers.forEach(x => { const p = person(x.id), a = [...p.att]; a[di] = S.sf.marks[x.id]; p.att = a.join(""); }); render(); toast(`Staff attendance saved for ${fmtD(D.schoolDays[di])}`, "check"); })
        .catch(er => { el.disabled = false; toast(er.message, "alert"); }); return;
    }
    if ((el = q("[data-sf-setpay]"))) {
      const tid = +el.dataset.sfSetpay, type = $("#spType").value, pay = $("#spPay").value.replace(/,/g, ""); el.disabled = true;
      API.post("staff_pay_set", { teacher_id: tid, type, pay }).then(r => { const p = person(tid); p.type = r.type; p.pay = r.pay; closeLayers(); render(); toast("Pay updated", "check"); })
        .catch(er => { el.disabled = false; const x = $("#spErr"); x.hidden = false; x.textContent = er.message; }); return;
    }
    if ((el = q("[data-sf-pay]"))) {
      const [tid, month] = el.dataset.sfPay.split("|"); el.disabled = true;
      API.post("salary_pay", { teacher_id: +tid, month }).then(r => { ST.paid.push({ tid: +tid, month, amount: r.amount, on: r.on }); closeLayers(); render(); toast(`Salary of ${money(r.amount)} marked as paid`, "cash"); })
        .catch(er => { el.disabled = false; toast(er.message, "alert"); }); return;
    }
  });
  document.addEventListener("change", e => {
    const t = e.target;
    if (t.id === "sfMonth") { S.sf.month = t.value; render(); }
    else if (t.id === "sfDay") { S.sf.day = +t.value; render(); }
    else if (t.id === "spType") { const v = t.value === "Permanent"; $("#spLbl").textContent = v ? "Total monthly salary (Rs)" : "Rate per day (Rs)"; $("#spHint").textContent = v ? "The monthly salary is divided by the working days of each month to get the pay per day." : "A visiting teacher is paid this amount for every day they attend."; }
  });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.sfSlip !== undefined) e.target.click(); });

  return { view, lists: { payroll: payrollList }, person, typePill };
};
