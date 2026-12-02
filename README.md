# Study Planner (GATE 2027 CS + RRB Station Master)

Offline-first daily study planner. Pick an exam, a subject and a topic from dropdowns built from the official syllabus, set a date and time, and track how much of each syllabus you have covered.

**Stack:** React 19, TypeScript, Vite 6, Capacitor 7 (Android), `@capacitor/local-notifications`, `vite-plugin-pwa`. No backend. Data lives on the device in local storage.

## Features

**Planning**
- Exam, subject and topic dropdowns from the GATE 2027 CS and RRB Station Master (CEN 08/2026) syllabus PDFs, plus "Other topic" for anything not listed
- Date, start time, duration, priority, activity type (study, revise, practice, previous-year questions, mock test), notes
- Repeat a task daily for 7 days or weekly for 4 weeks
- Sections: Plan (Today, Upcoming, Overdue, Done), Insights, Syllabus, Resources. Filter by GATE, RRB or both
- Syllabus tracker: topics turn green once a Study task for them is finished
- Exam countdown with progress ring, daily goal, streak, undo for deleted tasks

**Lectures (Resources tab)**
- The seven YouTube links from your RRB Station Master resource sheet, grouped by subject: Reading Comprehension, Mathematics, Reasoning, Physics / Basic Science
- Open a lecture in YouTube, set its status (Not started, In progress, Completed, Revise), edit its link, or add your own for any subject and either exam
- Attach a lecture to a study task. The task then shows a Watch button
- Playlist links with a very short ID are flagged "Check link", because they may have been cut off in the sheet. Use Edit link to paste the full link

**Focus timer**
- Start Focus on any task. A countdown ring runs for the planned time, with pause, resume and finish
- Finishing marks the task done and records the minutes you actually focused
- On Android the screen stays on and an alarm rings when time is up
- After a practice, previous-year or mock task you can log questions tried and accuracy

**Insights (charts)**
- Time studied, tasks finished this week, streak, average accuracy
- Study time for the last 7 days (GATE and RRB stacked), 16-week consistency heatmap
- Time by subject, practice accuracy over time, mix of study, revision and practice
- Every chart has a text readout and a "View as table" option. "Preview with sample data" shows how the charts look before you have your own data

**Other**
- Dark theme by default, with light and match-device options in Settings (quick toggle in the header)
- Android reminders before each timed task (native app only)
- Backup and restore through copy and paste (Settings)

## Run it on your computer

```bash
npm install
npm run dev
```

Needs Node 20 or newer.

## Get the Android APK (no Android Studio needed)

1. Create a new GitHub repository and push this folder to the `main` branch.
2. Open the repository's **Actions** tab. The **Build Android APK** workflow runs on every push. You can also run it by hand with **Run workflow**.
3. When it finishes, open the run and download the **study-planner-apk** artifact. Unzip it to get `app-debug.apk`.
4. Copy `app-debug.apk` to the tablet, open it, and allow "Install unknown apps" when Android asks.

The workflow takes about 5 to 8 minutes.

### Updating the app later

Every APK from this repository is signed with the same key (`android/app/debug.keystore`) and gets a higher version number each build. So a newer APK installs over the old one and keeps your tasks.

The very first APK built before this key was added was signed with a different, random key. If Android says "App not installed" or "package conflicts" for the update:

1. In the old app, open Settings and tap **Copy backup**. Paste it into a note or message to yourself.
2. Uninstall the old app and install the new APK.
3. In the new app, open Settings, paste the backup into **Restore from backup**, and tap Restore.

This is needed once. Later updates install directly.

The keystore is a debug key meant for your own device. For the Play Store, create your own release key instead.

### Build the APK on your own machine instead

You need Android Studio (or the Android SDK) and JDK 21.

```bash
npm install
npm run android:apk
```

The file appears at `android/app/build/outputs/apk/debug/app-debug.apk`. To open the project in Android Studio, run `npm run android:open`.

## Web version (PWA)

Deploy the `dist` folder to any static host. On Vercel, import the repository and keep the default Vite settings. Open the site in Chrome on the tablet and choose **Install app** to get an offline home-screen app.

## Reminders on Android

Reminders are scheduled inside the app for the next 150 unfinished tasks that have a start time. Change the lead time in **Settings**.

If a reminder does not arrive:

- Allow notifications for the app when asked, or in Android Settings > Apps > Study Planner > Notifications.
- Allow alarms and reminders for the app (Android 12 and later).
- Turn off battery optimization for the app if your tablet kills background apps.

## Your data

Tasks, results and resource links are stored in the app on that device. Uninstalling the app deletes them. Use **Settings > Copy backup** now and then, and paste it into **Restore from backup** to move your plan to another device.

## Project layout

```
src/data/syllabus.ts      exam, subject and topic lists
src/data/resources.ts     YouTube resources from your sheet, link checks
src/lib/store.ts          state, persistence, syllabus coverage
src/lib/stats.ts          numbers behind the charts
src/lib/notify.ts         Android reminders and focus alarm
src/lib/dates.ts          date helpers
src/components/           charts, insights, resources, focus timer, form, task rows, syllabus, settings
android/                  Capacitor Android project (icons already generated)
.github/workflows/        APK build
```

## Release build for the Play Store

The workflow produces a debug APK, which is fine for your own tablet. A Play Store release needs a signed release build (`./gradlew bundleRelease` with your own keystore).

## Changing the app icon

Replace the files in `assets/` and run `npm run android:icons`.
