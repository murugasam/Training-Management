# Course Manager

A multi-user **Course Manager** with strict **server-side data isolation**, **role-based sharing (`owner`, `admin`, `viewer`)**, **offline caching**, and packaging for **Windows (`.exe`)** and **Android (`.apk`)** from one codebase.

## 1. Setup & Run Locally

```powershell
cd course-manager
npm install
npm start
```

Open **http://localhost:4000**.

- Data is stored locally in `course-manager/data/db.json` (no external DB setup required).
- Sessions use `HttpOnly; SameSite=Lax` cookies (and `Authorization: Bearer <token>` for automated tests / mobile clients).
- Passwords are salted and hashed with Node's built-in `crypto.scryptSync`.

## 2. How Sync & Sharing Work

- **Local-first viewing:** The client caches the latest response in `localStorage` so users can keep viewing their courses offline.
- **Sharing between users:** Sharing is enforced on the Express server (`POST /api/courses/:id/shares` and `DELETE /api/courses/:id/shares/:userId`).
  - On the **same device or local Wi-Fi network**, all clients point to the running Node server (`http://<your-lan-ip>:4000`).
  - For **online sync across devices**, deploy `server.js` to a host (e.g., Render/Railway) and point the mobile/desktop client at that HTTPS URL.

## 3. Run Automated Isolation & Role Tests

```powershell
cd course-manager
npm test
```

The test suite (`test/isolation.test.js`) verifies:
1. User A creates 3 courses; User B sees empty **My data** and **Shared with me** lists.
2. User B requesting User A's course IDs directly receives **`404 Not Found`**.
3. Sharing with User B as **Viewer** allows reading, blocks editing (`403`) and deleting (`403`).
4. Promoting User B to **Admin** allows editing (`200`), still blocks deleting (`403`) and removing the owner (`403`).
5. Removing User B revokes access immediately (`404`).
6. User A still sees all 3 courses intact.

## 4. Build Windows Installer (`.exe`)

```powershell
cd course-manager
npm install
npm run build:exe
```

Output installer location: `course-manager/dist-desktop/Course Manager Setup 1.0.0.exe`

## 5. Build Android App (`.apk`)

Requires **Android Studio / Android SDK** and **Java JDK 17+**.

```powershell
cd course-manager
npm install
npx cap add android
npm run build:apk
```

Output APK location: `course-manager/android/app/build/outputs/apk/debug/app-debug.apk`
