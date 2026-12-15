# MotoTrack — Firebase Storage & Gmail Setup Guide

MotoTrack supports **two cloud storage modes** (plus **Local Only**):

1. **MotoTrack Cloud (App Default)** — uses **your** Firebase account configured via environment variables.
2. **My Own Firebase (BYO)** — lets **end users** connect **their own** Firebase Storage using their own Gmail account directly from **Settings → Cloud Storage & Firebase Sync**.

> **Note on Gmail Automation:** For security and Google Terms of Service compliance, a web app cannot silently create a Firebase project inside a user's Gmail account without their consent. Instead, users complete a quick 2-minute setup once in the [Firebase Console](https://console.firebase.google.com/), paste their `firebaseConfig` snippet into MotoTrack's **Smart Config Paste**, and click **Save & Sign In with Gmail** — MotoTrack then attaches their Gmail account (`uid`) directly to their Firebase Storage!

---

## Part A: For You (App Owner) — Using Your Own Firebase Account as Default

1. Open [https://console.firebase.google.com/](https://console.firebase.google.com/) and sign in with your Google/Gmail account.
2. Click **Create a project** (e.g. `mototrack-cloud`).
3. Go to **Build → Authentication → Get started → Sign-in method** → enable **Google** → **Save**.
   - Under **Authentication → Settings → Authorized domains**, add `localhost` and your production domain (e.g. `your-app.vercel.app`).
4. Go to **Build → Storage → Get started** to create your Storage bucket.
5. Open **Storage → Rules** and publish:
   ```
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       match /users/{userId}/{allPaths=**} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```
6. Go to **Project settings (gear icon) → Your apps → Web (`</>`)** → register `MotoTrack`.
7. Add the values to `.env.local` (and your Vercel Project Environment Variables):
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```

---

## Part B: End-User Training Guide — Create Your Own Free Firebase Storage

1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/) and sign in with your **Gmail account**.
2. Click **Create a project** (for example, `mototrack-personal`). Disable Google Analytics if you want faster setup, then click **Create project**.
3. **Attach Gmail (Google Sign-In):**
   - In the left menu, click **Build → Authentication → Get started**.
   - Click **Google**, toggle **Enable**, select your Gmail as support email, and click **Save**.
4. **Enable Storage & Private Rules:**
   - Click **Build → Storage → Get started** and complete the wizard.
   - Open the **Rules** tab, paste the private rules below so **only your Gmail** can read/write your files, and click **Publish**:
     ```
     rules_version = '2';
     service firebase.storage {
       match /b/{bucket}/o {
         match /users/{userId}/{allPaths=**} {
           allow read, write: if request.auth != null && request.auth.uid == userId;
         }
       }
     }
     ```
5. **Copy Your Config:**
   - Click the **Gear icon (Project settings)** → **Your apps** → **Web (`</>`)** → register `MotoTrack`.
   - Copy the `const firebaseConfig = { ... };` block.
6. **Connect in MotoTrack:**
   - Open **MotoTrack → Settings → Cloud Storage & Firebase Sync**.
   - Select **My Own Firebase (BYO)**.
   - Paste the config into **Smart Config Paste** and click **Save & Sign In with Gmail**.
