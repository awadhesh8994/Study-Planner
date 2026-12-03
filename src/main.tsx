import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/schibsted-grotesk/400.css';
import '@fontsource/schibsted-grotesk/500.css';
import '@fontsource/schibsted-grotesk/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

/* Offline copy and automatic updates. The one place it is skipped is an Android app running the files bundled inside
   the APK (those only change when a new APK is installed). The auto-updating APK loads the hosted site, so it needs this. */
const bundledInApk = Capacitor.isNativePlatform() && location.hostname === 'localhost';
if (!bundledInApk) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
