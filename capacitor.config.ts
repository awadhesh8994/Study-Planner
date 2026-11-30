import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.awadhesh.studyplanner',
  appName: 'Study Planner',
  webDir: 'dist',
  android: { allowMixedContent: false }
};

export default config;
