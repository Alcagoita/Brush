/**
 * eas-post-install.js
 *
 * Runs on EAS Build after `npm install`, before the native build.
 * iOS only: swaps the Firebase config file to match the build profile. Android
 * picks its own (android/app/build.gradle, KAN-645).
 *
 *   production  → brush-away     (PROD Firebase project)
 *   dev/staging → brush-away-dev (DEV Firebase project — default committed state)
 *
 * Dev/staging builds keep the committed GoogleService-Info.plist.
 * Production builds overwrite it with the -prod variant.
 *
 * EAS sets EAS_BUILD_PROFILE automatically to the profile name.
 */

const fs   = require('fs');
const path = require('path');

const KNOWN_PROFILES = new Set(['development', 'staging', 'production', 'production-firebase']);

const profile = process.env.EAS_BUILD_PROFILE ?? '';

if (!KNOWN_PROFILES.has(profile)) {
  console.error(`[eas-post-install] ERROR: unknown EAS_BUILD_PROFILE="${profile}". Expected one of: ${[...KNOWN_PROFILES].join(', ')}`);
  process.exit(1);
}

const root = path.join(__dirname, '..');

if (profile === 'production' || profile === 'production-firebase') {
  console.log('[eas-post-install] profile=production — switching to PROD Firebase config (brush-away)');

  const iosSrc  = path.join(root, 'ios', 'Brush', 'GoogleService-Info-Prod.plist');
  const iosDest = path.join(root, 'ios', 'Brush', 'GoogleService-Info.plist');
  fs.copyFileSync(iosSrc, iosDest);
  console.log('[eas-post-install] iOS: GoogleService-Info-Prod.plist → GoogleService-Info.plist');

  console.log('[eas-post-install] Done. Native build will use brush-away (PROD).');
} else {
  console.log(`[eas-post-install] profile=${profile} — keeping DEV Firebase config (brush-away-dev)`);
}
