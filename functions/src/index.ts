/**
 * Brush Cloud Functions — entry point
 *
 * All exported functions are picked up by the Firebase CLI on deployment.
 */

import { initializeApp, getApps } from 'firebase-admin/app';

// Guarded so re-imports (e.g. during tests or hot reload) don't throw
// "app already exists".
if (getApps().length === 0) {
  initializeApp();
}

export { sweepPoiInferenceMisses } from './sweepPoiInferenceMisses';
export { friends, onUsernameClaimed } from './friends';
export { onFriendNotice } from './friendNotices';
export { onFriendTaskChanged } from './friendTasks';
export { sendListAlert } from './listAlerts';
export { onPaintingChanged, wakeChallenges } from './paintings';
export { onChallengeNotifications } from './onChallengeNotifications';
export {
  onTaskBrushedRewards,
  awardOnboardingBonus,
  onTaskCreatedRewards,
  onCategoryCreatedRewards,
} from './rewards';
export {
  cloudflareCoverageProxy,
  cloudflarePoiAllProxy,
} from './cloudflarePoi';
