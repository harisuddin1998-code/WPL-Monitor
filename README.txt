Monitor - School Management System (Flask + MySQL)
==================================================

Design: red and white. Crimson sidebar, glass top bar, gradient hero on every dashboard, animated charts,
light and dark mode. The fonts (Sora, Inter) load from Google Fonts; offline it falls back to Segoe UI.
Keyboard: press ? for the shortcut sheet (g then d/s/t/a/e/f... jumps to a page, [ and ] switch tabs,
w closes a tab, / or Ctrl K searches, m switches light and dark, \ collapses the sidebar).
The red + button (bottom right) holds the quick actions for your role. "Take a tour" is in the sidebar.
Login page video: put your own file at uploads/media/login.mp4.

Requirements
- XAMPP (only MySQL is used; Apache is not needed)
- Python 3.10 or newer
- Internet the first time face attendance is used (the face models, about 12 MB, load from a CDN)

How to run
1. Open the XAMPP Control Panel AS ADMINISTRATOR (right-click > Run as administrator)
   and press Start next to MySQL (port 3306).
2. Double-click run.bat. The first run installs Flask, PyMySQL and bcrypt into the venv folder.
   The browser opens http://localhost:5050
3. First time only: open http://localhost:5050/install and press "Install database".
   (Or run:  venv\Scripts\python app.py --install)

Open it on a phone or another computer (same Wi-Fi / network)
- Double-click run-lan.bat instead of run.bat. The window prints the addresses, for example
  http://192.168.99.150:5050 , type that on the other device.
- run.bat keeps the app private to this computer. run-lan.bat shares it, and the demo logins
  (admin / teacher / student ... password 1234) work for anyone on that network, so close the window when done.
- If the other device cannot connect: check it is on the same Wi-Fi (not mobile data or a guest network),
  and allow python in the Windows Firewall if a prompt appears.
- The /install page only opens on this computer, never from the network.

Logins (password for every account: demo1234)
- Easy logins: user name admin, headmaster, teacher, student, parent, all with password 1234
- Head Master  headmaster@iqramodel.edu.pk
- Office (Admin)  admin@iqramodel.edu.pk
- Teacher  firstname.lastname@iqramodel.edu.pk   e.g. kamran.haider@iqramodel.edu.pk
- Student  admission number                      e.g. em-2018-0315
- Parent   registered mobile number              e.g. 0305-2204351
The login page pre-fills a demo account for each role.

Who can do what
- Head Master: school-wide dashboard, Academic Monitor (hand-in and grading by section and teacher),
  approves and publishes exam results, reads every student/teacher/timetable, fee summary (read-only), posts notices.
- Teacher: own sections only. Attendance, marks entry, posts assignments and class materials, grades hand-ins.
  Cannot see fees.
- Student: own assignments, materials, results, attendance, fee status. Classmates show name only.
  Hand in work by uploading a Word file (.docx or .doc; a PDF or a JPG/PNG photo also works, up to 10 MB),
  typing an answer or pasting a link. Replace or remove it until the teacher grades it.
  Only the student, their parent, the teacher who set the work and the head master can open the file.
- Parent: the same, read-only, for each of their children.
- Office (Admin): admissions, fee challans and payments, library, notices, face enrolment.
(The "Roles & Access" page inside the Head Master login shows this table. The server enforces it.)

Face attendance (Office or Teacher > Attendance)
1. Enroll faces: upload one clear, front-facing photo per student.
   Bulk upload: select many photos at once and name each file with the admission number
   (EM-2026-0101.jpg), the roll number (07.jpg) or the student's full name.
   Or enroll from a class photo: in "Mark with photos", pick a name under each unknown face.
2. Mark with photos: upload one or more class photos. Every face is detected and matched
   with the enrolled students. Matched students are marked Present, the rest Absent.
   Wrong match? Press "Not this student". Missing someone? Click their name to mark present.
3. Save attendance. The class photos and face samples are stored in the uploads folder.

Files
- app.py                     Flask backend (API, login sessions, uploads, /install page)
- database/edumanage.sql     tables and school data (made by database/generate_seed.js)
- index.html, css/, js/      front-end (js/face.js = face recognition, js/data.js = API calls)
- uploads/faces              face samples, uploads/attendance = class photos
- submissions/               students' hand-in files (private: served only through /lms/file/<id>, never as a public folder)

Settings (optional environment variables)
EDUMANAGE_DB_HOST, EDUMANAGE_DB_PORT (3306), EDUMANAGE_DB_USER (root), EDUMANAGE_DB_PASS, EDUMANAGE_PORT (5050)
