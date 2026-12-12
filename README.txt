MindCare - Mental Wellness Platform
SE235 Desktop and Web Programming, Team Phantom, DIU

HOW TO RUN
1. Install Node.js 18 or newer.
2. Open a terminal (CMD) in this MindCare folder.
3. Run once:  npm install
4. Run:  node server.js
5. Open http://localhost:3001 in the browser.

DESKTOP APP (Electron)
1. In this folder run once:   npm install   (skip if done)
2. Check Electron:            npm list electron
3. Start the desktop app:     npm start
   main.js starts server.js inside the app and opens the MindCare window,
   so node server.js is not needed for the desktop app.
4. Make the Windows installer: npm run dist   (the .exe is created in the dist folder)
Desktop extras through preload.js and IPC (invoke / handle):
- Admin report export opens a Save dialog (channel save-file).
- New notifications, such as crisis alerts, show as desktop notifications (channel notify).
The desktop app keeps its data in the user's AppData folder, not in Storage.

ONE SERVER FOR EVERYONE (your laptop is the server)
1. On your laptop run:  node server.js   (keep it running, laptop awake)
2. All data is saved on this laptop (Storage\data.json), from every device.
   Admin can log in from any device with the admin password.
   To allow admin only on this laptop, set "adminOnlyServerComputer": true
   in mindcare.config.json and restart the server.
3. Find the address others will use:
   Same Wi-Fi:  run ipconfig, take the IPv4 Address, e.g. http://192.168.0.105:3001
                (allow Node.js in the Windows Firewall prompt, Private network)
   Internet:    ngrok http 3001   gives your fixed https://xxxx.ngrok-free.dev address
4. Put that address in desktop.json:   { "serverUrl": "http://192.168.0.105:3001" }
5. Run:  npm run dist   and share dist\MindCare Setup 1.0.0.exe with everyone.
   This app does not keep its own data. It opens your laptop's server.
   If the server is off, it shows "Cannot reach the MindCare server" with Try again.
6. Leave serverUrl empty ("") to build a standalone app with its own local data.
mindcare.config.json (keys) is never packed into the .exe.

FIRST RUN
- There is no demo data. Users and counselors create their own accounts.
- Counselors can log in after the admin approves them.
- Admin account: admin / admin123. Log in and change this password first
  (My Profile > Change password).

FOLDERS
Html/     one page per screen
CSS/      Common.css plus one file per page
JS/       Data.js (api helper), Common.js (shared), one file per page
Json/     starting data (admin account, resources, settings). Used only on the first run.
main.js   Electron main process
preload.js  safe bridge between Electron and the pages
desktop.json  serverUrl for the desktop app (empty = run its own server)
offline.html  page shown when the desktop app cannot reach the server
Server/   backend code (Api, Auth, Check, Store, Rules, View, MindMate and the route files)
Storage/  live data written by the server (created on first run).
          All real accounts and data live here. Deleting it removes everything.
mindcare.config.json   AI key and email settings (keep it private, never upload it)

SECURITY
- Passwords are saved as scrypt hashes with a salt, never as plain text.
- After login the server gives a random token. Every request sends it in the
  Authorization header and the server checks the role for each route.
- Every input is checked again on the server (length, format, ranges, ownership).
- 5 wrong logins lock that account for 10 minutes.
- Suspended accounts are blocked on every request.
- Html pages can not read the Server, Storage or Json folders.
- Sessions live in server memory. With MongoDB they are also saved in the
  database (only a sha256 of each token), so a restart does not log people out.

MONGODB (optional)
Without mongoUri the server keeps all data in the Storage folder.
To keep the data in MongoDB Atlas instead, fill these two lines in
mindcare.config.json, run npm install once, and restart the server:
    "mongoUri": "mongodb+srv://user:password@cluster0.xxxxx.mongodb.net/"
    "mongoDbName": "the database name you chose"
First start with an empty database:
- if Storage/data.json exists, every account and record is copied into MongoDB
  ("Data moved from Storage into MongoDB"). Storage is not deleted, keep it as a backup.
- otherwise it starts from the Json folder.
Later starts show "Data loaded from MongoDB".
Each list (users, appts, chats, ...) is its own collection. meta holds the id
counter and settings, sessions holds login sessions.
In Atlas, Network Access must allow the computer (or 0.0.0.0/0 for hosting).
Ctrl+C in the server window saves the last changes before it closes.

MINDMATE AI (optional)
Without a key MindMate answers with simple built-in replies.
To use a real AI, put ONE key in mindcare.config.json and restart the server:
    "anthropicKey": "your-claude-key"      (uses claude-haiku-5-5)
    "geminiKey": "your-gemini-key"         (uses gemini-2.5-flash)
The server window then shows "MindMate AI: claude" or "MindMate AI: gemini".
Crisis words are checked on the server before anything is sent to the AI.
The AI never receives the username or email.

EMAIL CODES (sign up and password reset)
When "mail" is filled in mindcare.config.json, the server sends a 6-digit code:
- Sign up: the account stays "unverified" until the code from the email is entered.
  A counselor is sent to the admin for approval only after the email is verified.
  Logging in to an unverified account opens the code page again.
- Forgot password: the code lets the user set a new password.
Codes work for 2 minutes, 5 wrong tries end a code, and a new code can be asked
once a minute. Only a sha256 of a sign-up code is saved. Unverified accounts are
hidden from the admin. If someone starts a sign-up with another person's email,
the owner can sign up at once with the same email: the newer sign-up replaces the
unfinished one and gets a new code, so only the email owner can finish it.
For Gmail: turn on 2-Step Verification, create an App password, then use
    "host": "smtp.gmail.com", "port": 465, "secure": true,
    "user": "your@gmail.com", "pass": "the 16-letter app password", "from": "MindCare <your@gmail.com>"
Run npm install once (it installs nodemailer). The server window then shows
"Email codes: on (smtp.gmail.com)". Until this is set, sign up works without a
code and Forgot password shows "Email is not set up on this server yet".

API ROUTES
Everyone
    GET    /api/data                      data for the current role
    POST   /api/register
    POST   /api/verify-email
    POST   /api/resend-code
    POST   /api/login
    POST   /api/forgot
    POST   /api/reset-password
Any logged in role
    POST   /api/logout
    PUT    /api/password
    PUT    /api/notifications/read
User
    POST   /api/moods
    POST   /api/journal
    DELETE /api/journal/:id
    POST   /api/checks
    POST   /api/bookmarks/:id
    POST   /api/appointments
    POST   /api/appointments/:id/cancel
    POST   /api/appointments/:id/rate
    POST   /api/chats
    POST   /api/mindmate
    DELETE /api/mindmate
    DELETE /api/account
Counselor
    POST   /api/slots
    DELETE /api/slots/:id
    POST   /api/appointments/:id/accept
    POST   /api/appointments/:id/decline
    POST   /api/appointments/:id/complete
    PUT    /api/appointments/:id/notes
    POST   /api/replies
    PUT    /api/alerts/:id/ack
    PUT    /api/profile
    POST   /api/reports
Admin
    POST   /api/counselors/:id/approve
    POST   /api/counselors/:id/reject
    POST   /api/users/:id/suspend
    POST   /api/reports/:id/warn
    POST   /api/reports/:id/dismiss
    POST   /api/reports/:id/suspend
    POST   /api/resources
    DELETE /api/resources/:id
    PUT    /api/settings
