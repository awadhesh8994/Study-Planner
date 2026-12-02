import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.awadhesh.studyplanner',
  appName: 'Study Planner',
  webDir: 'dist',
  backgroundColor: '#0c0f10',
  android: {
    allowMixedContent: false,
    // Android 15 draws apps edge to edge. This keeps the page below the status bar and above the nav bar.
    adjustMarginsForEdgeToEdge: 'auto'
  }
};

export default config;
