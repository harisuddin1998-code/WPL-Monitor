/* EduManage face attendance.
   - Enroll: store one or more face samples per student (from a single photo, many photos at once, or by tagging a face in a class photo).
   - Attendance: upload one or more class photos, every face is detected and matched against the section's enrolled students,
     matched students are marked Present and the rest Absent, then the register is saved through the API.
   Face detection and matching run in the browser with face-api.js (TensorFlow.js). Only the 128-number face descriptor,
   a small face thumbnail and the class photo are sent to the PHP server. */
window.FaceUI = function (X) {
  const { D, S, API, toast, openModal, closeLayers, render, h, ic, av, avS, secById, saveAttendance } = X;
  const VER = "1.7.13";
  const CDN = `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@${VER}/`;
  const LOCAL = "js/vendor/face-api/";   // optional offline copy: put face-api.js and the model/ folder here
  const MATCH = 0.5;                       // max face distance counted as the same person (lower = stricter)
  const MAX_SIDE = 1800;                   // photos are scaled down to this size before detection
  const modal = document.getElementById("modal");
  const q = s => modal.querySelector(s);

  /* ---------- engine ---------- */
  let loading = null;
  const loadScript = src => new Promise((res, rej) => { const el = document.createElement("script"); el.src = src; el.onload = res; el.onerror = () => rej(new Error("Could not load the face recognition engine. Check the internet connection.")); document.head.appendChild(el); });
  const exists = async url => { try { return (await fetch(url, { method: "HEAD" })).ok; } catch { return false; } };
  function ready(status) {
    if (loading) return loading;
    loading = (async () => {
      const local = await exists(LOCAL + "face-api.js");
      const lib = local ? LOCAL + "face-api.js" : CDN + "dist/face-api.js", models = local ? LOCAL + "model/" : CDN + "model/";
      status("Loading the face recognition engine…");
      if (!window.faceapi) await loadScript(lib);
      // fast GPU (WebGL) when the computer has it, otherwise plain CPU (slower but works everywhere)
      let ok = false;
      try { ok = await faceapi.tf.setBackend("webgl"); } catch { ok = false; }
      if (!ok) { await faceapi.tf.setBackend("cpu"); status("This computer has no graphics acceleration, so photos take a little longer…"); }
      await faceapi.tf.ready();
      status("Loading face models (first time only, about 12 MB)…");
      await Promise.all([faceapi.nets.ssdMobilenetv1.loadFromUri(models), faceapi.nets.faceLandmark68Net.loadFromUri(models), faceapi.nets.faceRecognitionNet.loadFromUri(models)]);
    })();
    loading.catch(() => { loading = null; });
    return loading;
  }
  const detect = c => faceapi.detectAllFaces(c, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4, maxResults: 150 })).withFaceLandmarks().withFaceDescriptors();

  function readImage(file) {
    return new Promise((res, rej) => {
      if (!/^image\//.test(file.type)) { rej(new Error(`${file.name} is not an image`)); return; }
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(`${file.name} could not be opened`)); };
      img.src = url;
    });
  }
  function crop(c, box, size = 200) {
    const m = box.width * 0.35, x = Math.max(0, box.x - m), y = Math.max(0, box.y - m * 1.2);
    const w = Math.min(c.width - x, box.width + 2 * m), hh = Math.min(c.height - y, box.height + 2.2 * m), side = Math.max(w, hh), k = size / side;
    const o = document.createElement("canvas"); o.width = o.height = size;
    const g = o.getContext("2d"); g.fillStyle = "#d9dfdb"; g.fillRect(0, 0, size, size);
    g.drawImage(c, x, y, w, hh, (size - w * k) / 2, (size - hh * k) / 2, w * k, hh * k);
    return o;
  }
  const toBlob = (c, quality = .86) => new Promise(r => c.toBlob(r, "image/jpeg", quality));
  const dist = (a, b) => { let s = 0; for (let i = 0; i < 128; i++) { const t = a[i] - b[i]; s += t * t; } return Math.sqrt(s); };
  const largest = dets => dets.slice().sort((a, b) => b.detection.box.width * b.detection.box.height - a.detection.box.width * a.detection.box.height)[0];
  const stById = id => D.students.find(s => s.id === id);

  /* ---------- enrolled faces ---------- */
  const cache = {};
  async function sectionFaces(secId) {
    if (!cache[secId]) { const r = await API.get("face_list", { sec_id: secId }); cache[secId] = r.faces.map(f => ({ studentId: f.studentId, d: Float32Array.from(f.descriptor) })); }
    return cache[secId];
  }
  async function enrollOne(st, descriptor, faceCanvas) {
    const fd = new FormData();
    fd.append("student_id", st.id); fd.append("descriptor", JSON.stringify(Array.from(descriptor, v => Math.round(v * 1e6) / 1e6)));
    if (faceCanvas) fd.append("image", await toBlob(faceCanvas), "face.jpg");
    const r = await API.upload("face_enroll", fd);
    st.faces = r.faces; if (r.photo) st.photo = r.photo;
    if (cache[st.secId]) cache[st.secId].push({ studentId: st.id, d: Float32Array.from(descriptor) });
    return r;
  }

  /* each face goes to the closest enrolled student, one student per face per photo */
  function match(faces, known, ids) {
    const pairs = [];
    faces.forEach((f, fi) => {
      const best = new Map();
      for (const k of known) { if (!ids.has(k.studentId)) continue; const d = dist(f.descriptor, k.d); if (!best.has(k.studentId) || d < best.get(k.studentId)) best.set(k.studentId, d); }
      best.forEach((d, sid) => { if (d <= MATCH) pairs.push({ fi, sid, d }); });
    });
    pairs.sort((a, b) => a.d - b.d);
    const out = new Map(), used = new Set();
    for (const p of pairs) { if (out.has(p.fi) || used.has(p.sid)) continue; out.set(p.fi, p); used.add(p.sid); }
    return out;
  }
  const confidence = d => Math.max(0, Math.min(99, Math.round((1 - d / 1.2) * 100)));

  /* ================= ATTENDANCE FROM CLASS PHOTOS ================= */
  let A = null;
  function attendance(secId) {
    const sec = secById(secId);
    A = { sec, list: D.students.filter(s => s.secId === secId && s.status === "Active").sort((a, b) => a.roll - b.roll), images: [], manual: new Set(), busy: false, status: "" };
    drawAtt();
  }
  function presentIds() {
    const p = new Set(A.manual);
    A.images.forEach(img => img.faces.forEach(f => { if (f.sid) p.add(f.sid); }));
    return p;
  }
  function annotate(img) {
    const c = document.createElement("canvas"); c.width = img.canvas.width; c.height = img.canvas.height;
    const g = c.getContext("2d"); g.drawImage(img.canvas, 0, 0);
    const lw = Math.max(2, c.width / 400), fs = Math.max(12, Math.round(c.width / 70));
    img.faces.forEach((f, i) => {
      const b = f.box, col = f.sid ? "#1D8A59" : "#E0A100";
      g.lineWidth = lw; g.strokeStyle = col; g.strokeRect(b.x, b.y, b.width, b.height);
      const label = f.sid ? stById(f.sid).name.split(" ")[0] : `? ${i + 1}`;
      g.font = `600 ${fs}px Figtree, sans-serif`;
      const tw = g.measureText(label).width + fs * .6, ty = Math.max(0, b.y - fs * 1.4);
      g.fillStyle = col; g.fillRect(b.x - lw / 2, ty, tw, fs * 1.4);
      g.fillStyle = "#fff"; g.fillText(label, b.x + fs * .3, ty + fs * 1.05);
    });
    return c.toDataURL("image/jpeg", .85);
  }
  function rematch() {
    const ids = new Set(A.list.map(s => s.id));
    A.images.forEach(img => {
      const free = img.faces.map((f, fi) => ({ f, fi })).filter(x => !x.f.locked);
      const taken = new Set(img.faces.filter(f => f.locked && f.sid).map(f => f.sid));
      const m = match(free.map(x => x.f), A.known.filter(k => !taken.has(k.studentId)), ids);
      free.forEach((x, j) => { const p = m.get(j); x.f.sid = p && !(x.f.rejected || []).includes(p.sid) ? p.sid : null; x.f.d = p ? p.d : null; });
      img.url = annotate(img);
    });
  }
  async function addImages(files) {
    if (!files || !files.length || A.busy) return;
    A.busy = true;
    const st = msg => { A.status = msg; const el = q("#faStatus"); if (el) el.innerHTML = msg ? `<span class="spin"></span>${h(msg)}` : ""; };
    try {
      await ready(st);
      st(`Loading saved faces for ${A.sec.label}…`);
      A.known = await sectionFaces(A.sec.id);
      const list = [...files];
      for (let i = 0; i < list.length; i++) {
        st(`Finding faces in photo ${i + 1} of ${list.length}…`);
        const c = await readImage(list[i]);
        const dets = await detect(c);
        A.images.push({ name: list[i].name, canvas: c, faces: dets.map(d => ({ box: d.detection.box, descriptor: d.descriptor, thumb: crop(c, d.detection.box, 160).toDataURL("image/jpeg", .85), sid: null, d: null })) });
        if (!dets.length) toast(`No faces found in ${list[i].name}`, "alert");
      }
      rematch();
    } catch (e) { toast(e.message, "alert"); }
    A.busy = false; A.status = ""; drawAtt();
  }
  function drawAtt() {
    const enrolled = A.list.filter(s => s.faces).length, missing = A.list.filter(s => !s.faces);
    const present = presentIds(), absent = A.list.filter(s => !present.has(s.id));
    const nFaces = A.images.reduce((a, i) => a + i.faces.length, 0);
    const recog = [], unknown = [];
    A.images.forEach((img, ii) => img.faces.forEach((f, fi) => (f.sid ? recog : unknown).push({ f, key: `${ii}:${fi}`, n: fi + 1, img: ii + 1 })));
    const options = A.list.filter(s => !present.has(s.id)).map(s => `<option value="${s.id}">${String(s.roll).padStart(2, "0")} · ${h(s.name)}${s.faces ? "" : " (no face yet)"}</option>`).join("");

    const body = `
      <div class="fa-top">
        <div><b>${h(A.sec.label)}</b> · ${A.list.length} students · <span class="${enrolled ? "" : "warn-t"}">${enrolled} with face photos</span></div>
        <div class="hint">${h(D.TODAY.toDateString())}</div>
      </div>
      ${missing.length ? `<div class="fa-note">${ic("alert")}<div><b>${missing.length} student${missing.length > 1 ? "s have" : " has"} no face photo yet</b> and can't be recognised automatically. Tag them in the class photo below (pick the name under an unknown face), or use <a href="#" data-fa-enroll>Enroll faces</a>.</div></div>` : ""}
      <label class="drop" data-drop="fa">${ic("camera")}<span><b>${A.images.length ? "Add more class photos" : "Choose class photos"}</b> or drop them here<small>JPG or PNG. You can use several photos, for example the left and right side of the class.</small></span><input type="file" id="faImgs" accept="image/*" multiple hidden></label>
      <div id="faStatus" class="fa-status">${A.status ? `<span class="spin"></span>${h(A.status)}` : ""}</div>
      ${A.images.length ? `
        <div class="fa-stats"><div><b>${nFaces}</b><span>faces found</span></div><div class="g"><b>${present.size}</b><span>present</span></div><div class="b"><b>${absent.length}</b><span>absent</span></div><div><b>${unknown.length}</b><span>unknown faces</span></div></div>
        <div class="fa-shots">${A.images.map(img => `<figure><img src="${img.url}" alt="Class photo ${h(img.name)} with detected faces"><figcaption>${h(img.name)} · ${img.faces.length} face${img.faces.length === 1 ? "" : "s"}</figcaption></figure>`).join("")}</div>
        ${recog.length ? `<h4 class="fa-h">Recognised (${recog.length})</h4><div class="fa-grid">${recog.map(({ f, key }) => { const s = stById(f.sid); return `<div class="fa-face ok"><img src="${f.thumb}" alt=""><b>${h(s.name)}</b><small>Roll ${s.roll} · ${f.locked ? "tagged" : confidence(f.d) + "% match"}</small><button class="btn sm ghost" data-fa-unmatch="${key}">Not this student</button></div>`; }).join("")}</div>` : ""}
        ${unknown.length ? `<h4 class="fa-h">Unknown faces (${unknown.length})</h4><p class="hint" style="margin:0 0 8px">Pick who this is to mark them present. The face is also saved so they are recognised next time.</p><div class="fa-grid">${unknown.map(({ f, key, n, img }) => `<div class="fa-face"><img src="${f.thumb}" alt=""><small>Face ? ${n}${A.images.length > 1 ? `, photo ${img}` : ""}</small><select class="input" data-fa-sel="${key}" aria-label="Who is face ${n}"><option value="">Who is this?</option>${options}</select><button class="btn sm" data-fa-tag="${key}">Save</button></div>`).join("")}</div>` : ""}
        <h4 class="fa-h">Will be marked absent (${absent.length})</h4>
        <div class="fa-abs">${absent.length ? absent.map(s => `<button class="chipc" data-fa-toggle="${s.id}" data-tip="Click to mark present by hand">${avS(s, "sm")}${h(s.name)}${s.faces ? "" : ` <small class="hint">no face</small>`}</button>`).join("") : `<span class="hint">Everyone is present.</span>`}</div>
        ${A.manual.size ? `<div class="hint" style="margin-top:8px">Marked present by hand: ${[...A.manual].map(id => `<a href="#" data-fa-toggle="${id}">${h(stById(id).name)}</a>`).join(", ")}</div>` : ""}` : ""}`;
    const foot = `<button class="btn" data-close>Cancel</button><button class="btn primary" data-fa-save ${A.images.length && !A.busy ? "" : "disabled"}>${ic("check")}Save attendance · ${present.size} present, ${absent.length} absent</button>`;
    const keepScroll = q(".modal-b") ? q(".modal-b").scrollTop : 0;
    openModal(`Face attendance · ${h(A.sec.label)}`, body, foot, true);
    const mb = q(".modal-b"); if (mb) mb.scrollTop = keepScroll;
  }
  async function tagFace(key, sid) {
    const [ii, fi] = key.split(":").map(Number), img = A.images[ii], f = img.faces[fi], st = stById(sid);
    try {
      await enrollOne(st, f.descriptor, crop(img.canvas, f.box, 240));
      A.images.forEach(im => im.faces.forEach(o => { if (o.sid === sid && o !== f && !o.locked) o.sid = null; }));
      f.sid = sid; f.locked = true; img.url = annotate(img);
      toast(`${st.name} marked present and face saved`, "ok"); render();
    } catch (e) { toast(e.message, "alert"); }
    drawAtt();
  }
  async function saveAtt(btn) {
    btn.disabled = true;
    const present = presentIds();
    A.list.forEach(s => { const cur = S.att.marks[s.id]; S.att.marks[s.id] = present.has(s.id) ? (cur === "T" ? "T" : "P") : (cur === "L" ? "L" : "A"); });
    S.att.sec = A.sec.id;
    const r = await saveAttendance(A.sec.id, "face");
    if (!r) { btn.disabled = false; return; }
    closeLayers();
    // the face captured today goes to that date in the student's calendar
    A.images.forEach(img => img.faces.forEach(f => { if (!f.sid || !present.has(f.sid)) return; const st = stById(f.sid); if (st.dayPhotos && st.dayPhotos[(D.schoolDays.length - 1)]) delete st.dayPhotos[(D.schoolDays.length - 1)]; (async () => { const fd = new FormData(); fd.append("student_id", f.sid); fd.append("image", await toBlob(crop(img.canvas, f.box, 240)), "face.jpg"); const r = await API.upload("attendance_face_save", fd); (st.dayPhotos = st.dayPhotos || {})[(D.schoolDays.length - 1)] = r.photo; })().catch(() => {}); }));
    // keep the class photos on the server as a record (in the background)
    const recognized = A.images.map(img => img.faces.filter(f => f.sid).length);
    for (const [i, img] of A.images.entries()) {
      const fd = new FormData(); fd.append("sec_id", A.sec.id); fd.append("faces", img.faces.length); fd.append("recognized", recognized[i]);
      fd.append("image", await toBlob(img.canvas, .8), "class.jpg");
      API.upload("attendance_photo", fd).catch(() => {});
    }
  }

  /* ================= ENROLLMENT ================= */
  let E = null;
  function enroll(secId) { E = { sec: secById(secId), log: [], busy: false, confirmDel: null }; drawEnroll(); }
  const secList = () => D.students.filter(s => s.secId === E.sec.id && s.status === "Active").sort((a, b) => a.roll - b.roll);
  function drawEnroll() {
    const list = secList(), done = list.filter(s => s.faces).length;
    const body = `
      <div class="fa-top"><div><b>${h(E.sec.label)}</b> · <b>${done}</b> of ${list.length} students enrolled</div><div class="meter" style="width:140px"><i style="width:${list.length ? done / list.length * 100 : 0}%"></i></div></div>
      <label class="drop" data-drop="fe">${ic("upload")}<span><b>Upload photos for many students at once</b><small>Name each file with the admission number (EM-2026-0101.jpg), the roll number (07.jpg) or the student's full name. One clear, front-facing face per photo.</small></span><input type="file" id="feBulk" accept="image/*" multiple hidden></label>
      <p class="hint" style="margin:0">Tip: you can also enroll a whole class from one group photo. Open <a href="#" data-fa-open>Mark with photos</a>, upload the class photo and pick a name under each unknown face.</p>
      <div id="feStatus" class="fa-status">${E.busy ? `<span class="spin"></span>Working…` : ""}</div>
      ${E.log.length ? `<div class="fe-log">${E.log.map(l => `<div class="${l.ok ? "ok" : "bad"}">${l.ok ? "✓" : "✕"} ${h(l.msg)}</div>`).join("")}</div>` : ""}
      <div class="fe-grid">${list.map(s => `<div class="fe-card">
        ${s.photo ? `<img class="fe-ph" src="${h(s.photo)}" alt="">` : av(s.name, s.color, "fe-av")}
        <b>${h(s.name)}</b><small>Roll ${s.roll} · <span class="mono">${s.admNo}</span></small>
        <span class="pill ${s.faces ? "good" : "muted"}">${s.faces ? `${s.faces} sample${s.faces > 1 ? "s" : ""}` : "Not enrolled"}</span>
        <div class="fe-acts"><label class="btn sm">${ic("upload")}${s.faces ? "Add" : "Upload"}<input type="file" accept="image/*" hidden data-fe-one="${s.id}"></label>${s.faces ? `<button class="btn sm ${E.confirmDel === s.id ? "danger" : "ghost"}" data-fe-del="${s.id}" aria-label="Remove face data for ${h(s.name)}">${E.confirmDel === s.id ? "Remove?" : ic("trash")}</button>` : ""}</div>
      </div>`).join("")}</div>`;
    const keepScroll = q(".modal-b") ? q(".modal-b").scrollTop : 0;
    openModal(`Face enrollment · ${h(E.sec.label)}`, body, `<span class="hint">Face photos are stored only on the school server.</span><button class="btn primary" data-close>Done</button>`, true);
    const mb = q(".modal-b"); if (mb) mb.scrollTop = keepScroll;
  }
  async function enrollFile(st, file) {
    const c = await readImage(file), dets = await detect(c);
    if (!dets.length) throw new Error(`${file.name}: no face found`);
    const best = largest(dets);
    await enrollOne(st, best.descriptor, crop(c, best.detection.box, 240));
    return dets.length;
  }
  function whoIs(fileName, list) {
    const base = fileName.replace(/\.[^.]+$/, "").toLowerCase(), norm = base.replace(/[^a-z0-9]/g, "");
    let s = D.students.find(x => norm.includes(x.admNo.toLowerCase().replace(/[^a-z0-9]/g, "")));
    if (s) return s;
    const m = base.match(/^\s*(?:roll[\s_-]*)?0*(\d{1,3})(?!\d)/);
    if (m && (s = list.find(x => x.roll === +m[1]))) return s;
    const letters = base.replace(/[^a-z]/g, "");
    return letters.length > 3 ? list.find(x => x.name.toLowerCase().replace(/[^a-z]/g, "") === letters) || null : null;
  }
  async function runEnroll(jobs) {
    if (E.busy) return;
    E.busy = true; E.log = [];
    const st = msg => { const el = q("#feStatus"); if (el) el.innerHTML = msg ? `<span class="spin"></span>${h(msg)}` : ""; };
    try {
      await ready(st);
      for (let i = 0; i < jobs.length; i++) {
        const { file, student } = jobs[i];
        if (!student) { E.log.push({ ok: false, msg: `${file.name}: no matching student in ${E.sec.label} (use admission no., roll no. or name as the file name)` }); continue; }
        st(`Enrolling ${student.name} (${i + 1} of ${jobs.length})…`);
        try { const n = await enrollFile(student, file); E.log.push({ ok: true, msg: `${student.name}${n > 1 ? ` (${n} faces in photo, used the largest)` : ""}` }); }
        catch (e) { E.log.push({ ok: false, msg: e.message }); }
      }
    } catch (e) { E.log.push({ ok: false, msg: e.message }); }
    E.busy = false;
    const ok = E.log.filter(l => l.ok).length;
    if (ok) toast(`${ok} face${ok > 1 ? "s" : ""} enrolled`, "ok");
    render(); drawEnroll();
  }

  /* ---------- events inside the modal ---------- */
  modal.addEventListener("change", e => {
    const t = e.target;
    if (t.id === "faImgs" && A) addImages(t.files);
    else if (t.id === "feBulk" && E) { const list = secList(); runEnroll([...t.files].map(file => ({ file, student: whoIs(file.name, list) }))); }
    else if (t.dataset.feOne && E && t.files[0]) runEnroll([{ file: t.files[0], student: stById(+t.dataset.feOne) }]);
  });
  modal.addEventListener("click", e => {
    const el = s => e.target.closest(s);
    let b;
    if ((b = el("[data-fa-unmatch]"))) { const [ii, fi] = b.dataset.faUnmatch.split(":").map(Number), f = A.images[ii].faces[fi]; f.rejected = [...(f.rejected || []), f.sid]; f.sid = null; f.locked = true; A.images[ii].url = annotate(A.images[ii]); drawAtt(); }
    else if ((b = el("[data-fa-tag]"))) { const sel = q(`[data-fa-sel="${b.dataset.faTag}"]`); if (!sel.value) { toast("Pick the student's name first", "alert"); return; } b.disabled = true; tagFace(b.dataset.faTag, +sel.value); }
    else if ((b = el("[data-fa-toggle]"))) { e.preventDefault(); const id = +b.dataset.faToggle; A.manual.has(id) ? A.manual.delete(id) : A.manual.add(id); drawAtt(); }
    else if ((b = el("[data-fa-save]"))) saveAtt(b);
    else if (el("[data-fa-enroll]")) { e.preventDefault(); enroll(A.sec.id); }
    else if (el("[data-fa-open]")) { e.preventDefault(); attendance(E.sec.id); }
    else if ((b = el("[data-fe-del]"))) {
      const id = +b.dataset.feDel;
      if (E.confirmDel !== id) { E.confirmDel = id; drawEnroll(); return; }
      E.confirmDel = null;
      API.post("face_delete", { student_id: id }).then(() => { const s = stById(id); s.faces = 0; s.photo = null; if (cache[s.secId]) cache[s.secId] = cache[s.secId].filter(k => k.studentId !== id); toast(`Face data removed for ${s.name}`); render(); drawEnroll(); }).catch(er => toast(er.message, "alert"));
    }
  });
  ["dragover", "dragleave", "drop"].forEach(type => modal.addEventListener(type, e => {
    const zone = e.target.closest && e.target.closest("[data-drop]"); if (!zone) return;
    e.preventDefault(); zone.classList.toggle("over", type === "dragover");
    if (type !== "drop") return;
    const files = [...e.dataTransfer.files].filter(f => /^image\//.test(f.type));
    if (zone.dataset.drop === "fa" && A) addImages(files);
    else if (zone.dataset.drop === "fe" && E) { const list = secList(); runEnroll(files.map(file => ({ file, student: whoIs(file.name, list) }))); }
  }));

  return { attendance, enroll };
};
