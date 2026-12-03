/* Monitor FX: the small things that make the interface feel alive.
   Page progress bar, animated numbers, staggered entrance, card spotlight, button ripple,
   top bar shadow, keyboard shortcuts and the shortcut sheet. app.js fires "monitor:render" after every render. */
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = s => document.querySelector(s);

  /* ---------- top progress bar ---------- */
  let bar = null, started = false, t1 = 0, t2 = 0;
  const getBar = () => bar || (bar = document.getElementById("nprog"));
  function barStart() {
    const b = getBar(); if (!b) return;
    clearTimeout(t1); clearTimeout(t2); started = true;
    b.style.transition = "none"; b.style.width = "0"; b.classList.add("on");
    requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transition = ""; b.style.width = "72%"; }));
  }
  function barDone() {
    const b = getBar(); if (!b || !started) return; started = false;
    b.style.width = "100%";
    t1 = setTimeout(() => { b.classList.remove("on"); t2 = setTimeout(() => { b.style.width = "0"; }, 350); }, 320);
  }
  addEventListener("hashchange", barStart);

  /* ---------- animated numbers ---------- */
  function countUp(el) {
    if (reduce || el.dataset.counted) return;
    el.dataset.counted = "1";
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const m = n.nodeValue.match(/(\d[\d,]*)(\.\d+)?/);
      if (!m) continue;
      const num = m[0], dec = m[2] ? m[2].length - 1 : 0, target = parseFloat(num.replace(/,/g, ""));
      if (!isFinite(target) || target === 0 || target > 1e9) return;
      const comma = num.includes(","), pre = n.nodeValue.slice(0, m.index), post = n.nodeValue.slice(m.index + num.length), full = n.nodeValue;
      const fmt = v => v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: comma });
      const dur = 900 + Math.min(700, Math.log10(target + 1) * 160), t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        n.nodeValue = p >= 1 ? full : pre + fmt(target * e) + post;
        if (p < 1) requestAnimationFrame(tick);
      };
      n.nodeValue = pre + fmt(0) + post;
      requestAnimationFrame(tick);
      return;
    }
  }

  /* ---------- staggered entrance ---------- */
  function stagger(c) {
    let i = 0;
    c.querySelectorAll(":scope > :not(.grid):not(.people), .grid > .card, .people > .card").forEach(el => el.style.setProperty("--i", Math.min(i++, 14)));
    c.querySelectorAll(".chart").forEach(svg => svg.querySelectorAll("rect.bar").forEach((r, k) => r.style.setProperty("--bi", k % 24)));
  }

  /* ---------- top bar shadow ---------- */
  const scrolled = () => { const t = $(".topwrap"); if (t) t.classList.toggle("scrolled", scrollY > 6); };
  addEventListener("scroll", scrolled, { passive: true });

  /* ---------- render hook ---------- */
  document.addEventListener("monitor:render", e => {
    const c = document.getElementById("content"), fresh = !!(e.detail && e.detail.fresh);
    scrolled();
    if (c && fresh) {
      stagger(c);
      c.querySelectorAll(".k-val").forEach(countUp);
      setTimeout(() => c.classList.remove("fresh"), 2400);
    }
    barDone();
  });
  document.addEventListener("monitor:login", () => document.querySelectorAll(".login-stats b").forEach(countUp));

  /* ---------- splash screen: leaves once the first screen is drawn ---------- */
  const splash = () => document.getElementById("splash");
  let splashGone = false;
  function hideSplash() { if (splashGone) return; splashGone = true; const s = splash(); if (s) { s.classList.add("off"); setTimeout(() => s.remove(), 700); } }
  document.addEventListener("monitor:render", hideSplash, { once: true });
  document.addEventListener("monitor:login", hideSplash, { once: true });
  setTimeout(hideSplash, 7000);

  /* ---------- card spotlight ---------- */
  let raf = 0, last = null;
  document.addEventListener("pointermove", e => {
    last = e; if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const hr = last.target.closest && last.target.closest(".hero");
      if (hr) { const r = hr.getBoundingClientRect(); hr.style.setProperty("--hx", (last.clientX - r.left) + "px"); hr.style.setProperty("--hy", (last.clientY - r.top) + "px"); }
      const c = last.target.closest && last.target.closest(".card");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", (last.clientX - r.left) + "px");
      c.style.setProperty("--my", (last.clientY - r.top) + "px");
    });
  }, { passive: true });

  /* ---------- ripple ---------- */
  document.addEventListener("pointerdown", e => {
    if (reduce || e.button) return;
    const b = e.target.closest && e.target.closest(".btn,.role,.seg button,.icon-btn");
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, s = document.createElement("span");
    s.className = "rip"; s.style.width = s.style.height = d + "px";
    s.style.left = (e.clientX - r.left - d / 2) + "px"; s.style.top = (e.clientY - r.top - d / 2) + "px";
    b.appendChild(s); s.addEventListener("animationend", () => s.remove());
  }, { passive: true });

  /* ---------- theme switch fades instead of snapping ---------- */
  document.addEventListener("click", e => {
    if (e.target.closest && e.target.closest("#themeBtn")) {
      document.documentElement.classList.add("theme-anim");
      setTimeout(() => document.documentElement.classList.remove("theme-anim"), 600);
    }
  }, true);

  /* ---------- quick actions button ---------- */
  document.addEventListener("click", e => {
    const f = document.getElementById("fab"); if (!f) return;
    if (e.target.closest(".fab-main")) { const on = f.classList.toggle("open"); e.target.closest(".fab-main").setAttribute("aria-expanded", on); }
    else f.classList.remove("open");
  });

  /* ---------- guided tour ---------- */
  const STEPS = [
    ["#side", "Your navigation", "Every page for your role lives here. Press g and then a letter to jump straight to a page.", "right"],
    [".ptabs", "Pages open as tabs", "Open as many pages as you like and switch between them like browser tabs. Use [ and ] to move, w to close.", "bottom"],
    ["#openCmd", "Search anything", "Students, teachers, pages and actions. Press Ctrl K, or just / from anywhere.", "bottom"],
    ["#themeBtn", "Light or dark", "Switch the whole interface in one click. Press m.", "bottom"],
    [".hero", "Your day at a glance", "Every number below is clickable. Open one to see the full list, then sort, search and filter it.", "bottom"],
    ["#fab", "Quick actions", "The red button keeps your most common jobs one click away, on every page.", "left"]
  ];
  let tour = null;
  function tourEnd() { if (tour) { tour.el.remove(); document.removeEventListener("keydown", tour.key, true); tour = null; } try { localStorage.setItem("monitor.toured", "1"); } catch {} }
  function tourShow(i) {
    const list = tour.steps; if (i < 0) i = 0; if (i >= list.length) { tourEnd(); return; }
    tour.i = i; const [sel, title, text, place] = list[i], t = document.querySelector(sel);
    if (!t) { tourShow(i + 1); return; }
    const r = t.getBoundingClientRect(), pad = 8, hole = tour.el.querySelector(".tour-hole"), card = tour.el.querySelector(".tour-card");
    hole.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
    card.innerHTML = `<div class="tour-n">Step ${i + 1} of ${list.length}</div><h4>${title}</h4><p>${text}</p><div class="tour-f"><div class="tour-dots">${list.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>${i ? '<button class="btn sm ghost" data-tour-back>Back</button>' : '<button class="btn sm ghost" data-tour-skip>Skip</button>'}<button class="btn sm primary" data-tour-next>${i === list.length - 1 ? "Done" : "Next"}</button></div>`;
    const w = Math.min(340, innerWidth - 24), h = card.offsetHeight || 190;
    let x, y;
    if (place === "right") { x = r.right + 22; y = r.top + 40; }
    else if (place === "left") { x = r.left - w - 22; y = r.top - h + r.height; }
    else { x = r.left; y = r.bottom + 22; }
    x = Math.max(12, Math.min(x, innerWidth - w - 12)); y = Math.max(12, Math.min(y, innerHeight - h - 12));
    card.style.left = x + "px"; card.style.top = y + "px";
  }
  function tourStart() {
    if (tour || !$(".app") || innerWidth < 900) return;
    const steps = STEPS.filter(s => document.querySelector(s[0])); if (!steps.length) return;
    const el = document.createElement("div"); el.className = "tour";
    el.innerHTML = '<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-label="Guided tour"></div>';
    document.body.appendChild(el);
    const key = e => { if (e.key === "Escape") { e.preventDefault(); tourEnd(); } else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); tourShow(tour.i + 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); tourShow(tour.i - 1); } };
    tour = { el, steps, i: 0, key }; document.addEventListener("keydown", key, true);
    el.addEventListener("click", e => { if (e.target.closest("[data-tour-next]")) tourShow(tour.i + 1); else if (e.target.closest("[data-tour-back]")) tourShow(tour.i - 1); else if (e.target.closest("[data-tour-skip]")) tourEnd(); });
    tourShow(0);
  }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-tour]")) { e.preventDefault(); const s = document.getElementById("side"); if (s) s.classList.remove("on"); tourStart(); } });
  window.MonitorTour = { start: tourStart };
  // first visit on a computer: offer the tour once, a moment after the first dashboard appears
  document.addEventListener("monitor:render", e => {
    let seen = true; try { seen = !!localStorage.getItem("monitor.toured"); } catch {}
    if (!seen && e.detail && e.detail.view === "dashboard" && innerWidth >= 900) setTimeout(() => { if (!tour && !document.querySelector(".modal.on")) tourStart(); }, 1800);
  }, { once: true });

  /* ---------- keyboard shortcuts ---------- */
  const NAVKEYS = { d: "dashboard", s: "students", t: "teachers", a: "attendance", e: "exams", x: "timetable", f: "fees", n: "notices", l: "lms", p: "staff", b: "library", r: "roles" };
  const HELP = [
    ["Go to a page", [["Dashboard", ["g", "d"]], ["Students", ["g", "s"]], ["Teachers", ["g", "t"]], ["Attendance", ["g", "a"]], ["Exams and results", ["g", "e"]], ["Timetable", ["g", "x"]], ["Fees", ["g", "f"]], ["Notices", ["g", "n"]], ["Assignments", ["g", "l"]], ["Staff and payroll", ["g", "p"]]]],
    ["Tabs and layout", [["Next tab", ["]"]], ["Previous tab", ["["]], ["Close this tab", ["w"]], ["Collapse the sidebar", ["\\"]]]],
    ["Tools", [["Search anything", ["Ctrl", "K"]], ["Search (quick)", ["/"]], ["Light or dark", ["m"]], ["This sheet", ["?"]]]]
  ];
  let help = null, gPending = 0, gTimer = 0;
  function buildHelp() {
    help = document.createElement("div"); help.className = "kbhelp"; help.setAttribute("role", "dialog"); help.setAttribute("aria-label", "Keyboard shortcuts");
    help.innerHTML = `<div class="kb-box"><header><h3>Keyboard shortcuts</h3><button type="button" aria-label="Close" data-kb-x>&#10005;</button></header><div class="kb-grid">${HELP.map(([t, rows]) => `<h4>${t}</h4>${rows.map(([l, keys]) => `<div class="kb-row"><span>${l}</span><span>${keys.map(k => `<kbd>${k}</kbd>`).join("")}</span></div>`).join("")}`).join("")}</div></div>`;
    help.addEventListener("click", e => { if (e.target === help || e.target.closest("[data-kb-x]")) toggleHelp(false); });
    document.body.appendChild(help);
  }
  function toggleHelp(on) { if (!help) buildHelp(); help.classList.toggle("on", on === undefined ? !help.classList.contains("on") : on); }

  document.addEventListener("keydown", e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || tour) return;
    const t = e.target;
    if (t && t.closest && t.closest("input,textarea,select,[contenteditable='true']")) return;
    if (help && help.classList.contains("on")) { if (e.key === "Escape" || e.key === "?") { e.preventDefault(); toggleHelp(false); } return; }
    if (!$(".app")) return;
    const k = e.key;
    if (gPending) {
      gPending = 0; clearTimeout(gTimer);
      const a = NAVKEYS[k.toLowerCase()] && $(`[data-nav="${NAVKEYS[k.toLowerCase()]}"]`);
      if (a) { e.preventDefault(); a.click(); }
      return;
    }
    if (k === "g") { gPending = 1; gTimer = setTimeout(() => { gPending = 0; }, 1200); return; }
    if (k === "?") { e.preventDefault(); toggleHelp(true); }
    else if (k === "/") { e.preventDefault(); const b = $("#openCmd"); if (b) b.click(); }
    else if (k === "[" || k === "]") {
      const tabs = [...document.querySelectorAll(".ptabs .ptab")], i = tabs.findIndex(x => x.classList.contains("on"));
      if (tabs.length > 1 && i >= 0) { e.preventDefault(); tabs[(i + (k === "]" ? 1 : tabs.length - 1)) % tabs.length].click(); }
    }
    else if (k === "w") { const x = $(".ptab.on .ptab-x"); if (x) { e.preventDefault(); x.click(); } }
    else if (k === "m") { const b = $("#themeBtn"); if (b) b.click(); }
    else if (k === "\\") { const b = $("#menuBtn"); if (b) b.click(); }
  });
})();
