import type { CapacitorConfig } from '@capacitor/cli';

declare const process: { env: Record<string, string | undefined> };

/* When APP_URL is set (the GitHub build sets it), the Android app loads your hosted site, so pushing to GitHub
   updates the app with no reinstall. Without it, the app uses the files bundled inside the APK. */
const appUrl = process.env.APP_URL;

const config: CapacitorConfig = {
  appId: 'com.awadhesh.studyplanner',
  appName: 'Study Planner',
  webDir: 'dist',
  backgroundColor: '#0c0f10',
  android: {
    allowMixedContent: false,
    // Android 15 draws apps edge to edge. This keeps the page below the status bar and above the nav bar.
    adjustMarginsForEdgeToEdge: 'auto'
  },
  ...(appUrl ? { server: { url: appUrl, errorPath: 'offline.html' } } : {})
};

export default config;
