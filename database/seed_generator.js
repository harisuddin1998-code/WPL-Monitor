/* EduManage sample data (example records for the UI demo).
   In the real system these come from the MySQL tables described in the proposal. */
(function(){
  // seeded random so the demo looks the same every time
  let seed = 20261030;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => a + rnd() * (b - a);

  const TODAY = new Date(2026, 9, 30); // Fri 30 Oct 2026
  const SCHOOL = { name: "Iqra Model School", campus: "Gulshan Campus, Karachi", year: "2026-27" };

  const boys = ["Ahmed","Ali","Hamza","Bilal","Usman","Hassan","Zain","Saad","Faisal","Ibrahim","Abdullah","Rayyan","Arham","Talha","Haris","Owais","Danish","Fahad","Shayan","Areeb","Muneeb","Taha","Huzaifa","Ammar"];
  const girls = ["Ayesha","Fatima","Zainab","Maryam","Hira","Sana","Iqra","Mahnoor","Aiman","Alishba","Areeba","Hania","Eman","Laiba","Noor","Anaya","Zoya","Mehwish","Rida","Kinza","Sidra","Hafsa","Amna","Dua"];
  const surnames = ["Khan","Siddiqui","Qureshi","Shaikh","Ansari","Malik","Raza","Hussain","Baig","Mirza","Farooqui","Abbasi","Hashmi","Javed","Rizvi","Zaidi","Memon","Chaudhry","Butt","Iqbal","Usmani","Jafri"];
  const fatherFirst = ["Tariq","Imran","Kashif","Asif","Nadeem","Shahid","Zubair","Adnan","Rashid","Salman","Junaid","Waqas","Naveed","Arif","Khalid","Sohail"];
  const areas = ["Gulshan-e-Iqbal","Gulistan-e-Jauhar","North Nazimabad","PECHS","DHA Phase 5","Federal B Area","Malir Cantt","Clifton Block 2","Nazimabad No. 3","Bahadurabad"];
  const avatarColors = ["#1E6A50","#2D63B8","#B5487A","#6B5BC4","#0E8C93","#B86E00","#7A8A2E","#C0402B"];

  const SUBJECTS = {
    primary: ["English","Urdu","Mathematics","General Science","Islamiat","Social Studies","Computer"],
    middle: ["English","Urdu","Mathematics","Science","Islamiat","History & Geography","Computer"],
    matric: ["English","Urdu","Mathematics","Physics","Chemistry","Biology","Computer Science","Islamiat","Pakistan Studies"]
  };
  const subjectsFor = g => g <= 5 ? SUBJECTS.primary : g <= 8 ? SUBJECTS.middle : SUBJECTS.matric;
  const SUBJ_COLOR = {"English":"var(--c3)","Urdu":"var(--c4)","Mathematics":"var(--c1)","General Science":"var(--c6)","Science":"var(--c6)","Physics":"var(--c6)","Chemistry":"var(--c5)","Biology":"var(--c8)","Islamiat":"var(--c2)","Social Studies":"var(--c7)","History & Geography":"var(--c7)","Pakistan Studies":"var(--c7)","Computer":"var(--c5)","Computer Science":"var(--c5)"};

  // ---- Teachers ----
  const teacherDefs = [
    ["Sadia Nasir","English",["F","M.A. English"]],["Kamran Haider","Mathematics",["M","M.Sc. Mathematics"]],
    ["Rubina Akhtar","Urdu",["F","M.A. Urdu"]],["Faraz Ahmed","Physics",["M","M.Phil. Physics"]],
    ["Nida Saleem","Chemistry",["F","M.Sc. Chemistry"]],["Asma Javaid","Biology",["F","M.Sc. Zoology"]],
    ["Owais Rehman","Computer Science",["M","BS Computer Science"]],["Mufti Abdul Basit","Islamiat",["M","M.A. Islamic Studies"]],
    ["Shazia Parveen","Pakistan Studies",["F","M.A. History"]],["Humaira Tariq","General Science",["F","B.Sc., B.Ed."]],
    ["Bushra Kamal","Social Studies",["F","M.A. Geography"]],["Danish Ali","Computer",["M","BS Software Engineering"]],
    ["Farah Naz","Mathematics",["F","M.Sc. Mathematics"]],["Saima Khalid","English",["F","M.A. English"]],
    ["Iftikhar Hussain","Science",["M","M.Sc. Physics"]],["Rabia Anwar","History & Geography",["F","M.A. History"]],
    ["Zeeshan Malik","Urdu",["M","M.A. Urdu"]],["Mariam Yousuf","Islamiat",["F","M.A. Islamic Studies"]]
  ];
  const teachers = teacherDefs.map((t, i) => ({
    id: i + 1, empNo: "EMP-" + String(1040 + i * 7), name: t[0], subject: t[1], gender: t[2][0], qual: t[2][1],
    phone: "03" + Math.floor(between(0, 4)) + Math.floor(between(0, 10)) + "-" + Math.floor(between(1000000, 9999999)),
    joined: 2012 + Math.floor(between(0, 13)), color: avatarColors[i % avatarColors.length], classes: [], periods: 0
  }));
  const teacherFor = (subject, g) => {
    if (subject === "Mathematics") return teachers.find(t => t.name === (g >= 9 ? "Kamran Haider" : "Farah Naz"));
    const list = teachers.filter(t => t.subject === subject || (subject === "Computer" && t.subject === "Computer Science") || (subject === "Science" && t.subject === "General Science"));
    return list.length ? list[(g + subject.length) % list.length] : teachers[0];
  };

  // ---- Classes / sections ----
  const sections = [];
  for (let g = 1; g <= 10; g++) for (const s of ["A", "B"]) sections.push({ id: `${g}${s}`, grade: g, name: s, label: `Grade ${g}-${s}`, room: (g <= 5 ? "G-" : g <= 8 ? "1-" : "2-") + String(g * 2 + (s === "B" ? 1 : 0)).padStart(2, "0") });
  sections.forEach(sec => { sec.classTeacher = teacherFor(subjectsFor(sec.grade)[sec.grade % 3], sec.grade + (sec.name === "B" ? 1 : 0)); });

  // ---- School days (Mon-Fri) going back from today ----
  const schoolDays = [];
  { const d = new Date(TODAY); while (schoolDays.length < 40) { const wd = d.getDay(); if (wd !== 0 && wd !== 6) schoolDays.unshift(new Date(d)); d.setDate(d.getDate() - 1); } }

  // ---- Students ----
  const students = [];
  let adm = 101;
  for (const sec of sections) {
    const n = 11 + Math.floor(between(0, 5));
    for (let i = 0; i < n; i++) {
      const female = rnd() < .48;
      const first = female ? pick(girls) : pick(boys);
      const last = pick(surnames);
      const ability = Math.min(.97, Math.max(.38, between(.45, .95) + (rnd() < .1 ? -.12 : 0)));
      const attRate = Math.min(.995, Math.max(.7, between(.82, .995) - (rnd() < .08 ? .12 : 0)));
      let att = "";
      for (let d = 0; d < schoolDays.length; d++) { const r = rnd(); att += r < attRate ? (rnd() < .04 ? "T" : "P") : (rnd() < .3 ? "L" : "A"); }
      const age = sec.grade + 5;
      const dob = new Date(TODAY.getFullYear() - age, Math.floor(between(0, 12)), 1 + Math.floor(between(0, 28)));
      students.push({
        id: students.length + 1, admNo: `EM-${2026 - (sec.grade - 1) - (rnd() < .2 ? 1 : 0)}-${String(adm++).padStart(4, "0")}`,
        name: `${first} ${last}`, gender: female ? "F" : "M", grade: sec.grade, section: sec.name, secId: sec.id, roll: 0,
        dob, father: `${pick(fatherFirst)} ${last}`, phone: "03" + Math.floor(between(0, 4)) + Math.floor(between(0, 10)) + "-" + Math.floor(between(1000000, 9999999)),
        address: `House ${Math.floor(between(10, 400))}, Block ${Math.floor(between(1, 19))}, ${pick(areas)}`,
        ability, att, color: avatarColors[Math.floor(rnd() * avatarColors.length)], status: rnd() < .03 ? "Inactive" : "Active", blood: pick(["A+","B+","O+","AB+","A-","O-","B-"])
      });
    }
  }
  for (const sec of sections) { students.filter(s => s.secId === sec.id).sort((a, b) => a.name.localeCompare(b.name)).forEach((s, i) => s.roll = i + 1); }

  // ---- Exams & marks ----
  const exams = [
    { id: 1, name: "First Monthly Test", short: "Monthly Test (Aug)", date: "Aug 2026", total: 25, published: true },
    { id: 2, name: "First Term Examination", short: "First Term", date: "Sep 2026", total: 100, published: true },
    { id: 3, name: "Second Monthly Test", short: "Monthly Test (Oct)", date: "Oct 2026", total: 25, published: false }
  ];
  const marks = {}; // key: examId|studentId -> {subject: obtained}
  for (const ex of exams) for (const st of students) {
    const m = {};
    for (const sub of subjectsFor(st.grade)) {
      let p = st.ability + between(-.14, .12) + (ex.id === 2 ? .02 : 0);
      p = Math.max(.22, Math.min(.99, p));
      m[sub] = Math.round(p * ex.total * 2) / 2;
    }
    marks[ex.id + "|" + st.id] = m;
  }
  const GRADES = [[90,"A+","Outstanding"],[80,"A","Excellent"],[70,"B","Very Good"],[60,"C","Good"],[50,"D","Satisfactory"],[40,"E","Pass"],[0,"F","Needs improvement"]];
  const gradeOf = p => GRADES.find(g => p >= g[0]);

  // ---- Fees ----
  const feeFor = g => g <= 5 ? 6500 : g <= 8 ? 8000 : 9500;
  const months = ["Aug 2026","Sep 2026","Oct 2026"];
  const invoices = [];
  let rcp = 52011;
  for (const st of students) {
    months.forEach((m, mi) => {
      const amount = feeFor(st.grade) + (mi === 0 ? 1500 : 0); // August includes annual charges
      let paid = amount, status = "Paid", paidOn = `${3 + Math.floor(between(0, 7))} ${m.split(" ")[0]}`;
      const r = rnd();
      if (mi === 2) { if (r < .2) { paid = 0; status = "Unpaid"; paidOn = ""; } else if (r < .27) { paid = Math.round(amount / 2 / 100) * 100; status = "Partial"; } }
      else if (mi === 1 && r < .05) { paid = 0; status = "Overdue"; paidOn = ""; }
      invoices.push({ id: invoices.length + 1, challan: `CH-${m.slice(0,3).toUpperCase()}-${String(st.id).padStart(4, "0")}`, studentId: st.id, month: m, amount, paid, status, paidOn, due: `10 ${m.split(" ")[0]} 2026`, receipt: paid ? "RC-" + (rcp++) : "" });
    });
  }

  // ---- Timetable ----
  const PERIODS = [["08:00","08:40"],["08:40","09:20"],["09:20","10:00"],["10:00","10:40"],["BREAK","11:10"],["11:10","11:50"],["11:50","12:30"],["12:30","13:10"],["13:10","13:50"]];
  const DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat"];
  const timetable = {};
  for (const sec of sections) {
    const subs = subjectsFor(sec.grade);
    const grid = {};
    DAYS.forEach((d, di) => {
      grid[d] = PERIODS.map((p, pi) => {
        if (p[0] === "BREAK") return null;
        if (d === "Sat") return pi < 4 ? { subject: pi % 2 ? "Activity" : "Library / Clubs", teacher: null, activity: true } : "off";
        if (d === "Fri" && pi > 6) return "off";
        const sub = subs[(di * 3 + pi + sec.grade + (sec.name === "B" ? 2 : 0)) % subs.length];
        const t = teacherFor(sub, sec.grade);
        if (!t.classes.includes(sec.label)) t.classes.push(sec.label);
        t.periods++;
        return { subject: sub, teacher: t };
      });
    });
    timetable[sec.id] = grid;
  }

  // ---- Notices / events / library ----
  const notices = [
    { id: 1, title: "Winter uniform from Monday 2 November", body: "Students will wear the winter uniform (navy sweater and grey trousers or shalwar) from Monday 2 November 2026. Blazers are optional until 1 December.", audience: "Everyone", by: "Principal Office", on: "28 Oct 2026", urgent: true },
    { id: 2, title: "Parent-Teacher Meeting on Saturday 7 November", body: "Results of the First Term Examination will be discussed. Timing 9:00 AM to 12:30 PM. Please bring the student diary.", audience: "Parents", by: "Academic Coordinator", on: "27 Oct 2026", urgent: false },
    { id: 3, title: "School closed on 9 November for Iqbal Day", body: "The school will remain closed on Monday 9 November 2026 on account of Allama Iqbal Day. A short speech competition will be held on Friday 6 November.", audience: "Everyone", by: "Admin Office", on: "26 Oct 2026", urgent: false },
    { id: 4, title: "November fee challans issued", body: "Fee challans for November 2026 are available on the parent portal. The last date of payment without fine is 10 November.", audience: "Parents", by: "Accounts Office", on: "25 Oct 2026", urgent: false },
    { id: 5, title: "Annual Science Exhibition: project submission", body: "Grades 6 to 10 must submit project titles to their science teacher by 6 November. The exhibition is planned for 21 November.", audience: "Students", by: "Science Department", on: "22 Oct 2026", urgent: false },
    { id: 6, title: "Second Monthly Test marks entry closes 4 November", body: "All subject teachers must complete marks entry for the Second Monthly Test by Wednesday 4 November so that results can be reviewed.", audience: "Teachers", by: "Examination Cell", on: "21 Oct 2026", urgent: true }
  ];
  const events = [
    { d: 2, m: "Nov", title: "Winter uniform starts", tag: "Uniform" },
    { d: 6, m: "Nov", title: "Iqbal Day speech competition", tag: "Event" },
    { d: 7, m: "Nov", title: "Parent-Teacher Meeting", tag: "Meeting" },
    { d: 9, m: "Nov", title: "Iqbal Day (holiday)", tag: "Holiday" },
    { d: 21, m: "Nov", title: "Annual Science Exhibition", tag: "Event" }
  ];
  const books = [
    ["978-0-19-579736-8","Oxford Progressive English 7","Rachel Redford","Textbook",12],["978-969-35-2715-4","Mathematics 9 (Sindh Board)","Sindh Textbook Board","Textbook",20],
    ["978-0-14-118776-1","Animal Farm","George Orwell","Fiction",4],["978-969-0-02441-9","Bang-e-Dra","Allama Muhammad Iqbal","Urdu Poetry",3],
    ["978-0-06-112008-4","To Kill a Mockingbird","Harper Lee","Fiction",3],["978-0-553-38016-3","A Brief History of Time","Stephen Hawking","Science",2],
    ["978-969-35-1882-4","Physics 10 (Sindh Board)","Sindh Textbook Board","Textbook",18],["978-0-14-303943-3","The Kite Runner","Khaled Hosseini","Fiction",2],
    ["978-969-0-03214-8","Umrao Jan Ada","Mirza Hadi Ruswa","Urdu Novel",2],["978-1-4088-5565-2","Harry Potter and the Philosopher's Stone","J.K. Rowling","Fiction",5],
    ["978-0-7432-7356-5","The Diary of a Young Girl","Anne Frank","Biography",3],["978-0-19-547260-6","Oxford School Atlas for Pakistan","Oxford University Press","Reference",6]
  ].map((b, i) => ({ id: i + 1, isbn: b[0], title: b[1], author: b[2], cat: b[3], total: b[4], out: Math.min(b[4], Math.floor(between(0, b[4] * .8 + 1))) }));

  window.DB = { TODAY, SCHOOL, teachers, sections, students, schoolDays, exams, marks, GRADES, gradeOf, subjectsFor, SUBJ_COLOR, invoices, feeFor, months, PERIODS, DAYS, timetable, notices, events, books };
})();
