/**
 * KAN-609 — the server tells the app a town is ready, so the app does not ask.
 *
 * One silent data message to the town's FCM topic. The phones waiting for that
 * town subscribed when they were told it was building. Without the
 * FIREBASE_SERVICE_ACCOUNT secret nothing is sent, and a phone picks the town
 * up the next time it opens.
 */
interface ServiceAccount { client_email: string; private_key: string; project_id: string }

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
/** What FCM accepts in a topic name. */
const TOPIC_SAFE = /^[a-zA-Z0-9\-_.~%]+$/;

function base64url(data: ArrayBuffer | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function accessToken(account: ServiceAccount): Promise<string> {
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const issued = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64url(JSON.stringify({
    iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: issued, exp: issued + 3600,
  }))}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64url(signature)}`,
    }),
  });
  if (!response.ok) throw new Error(`push sign-in failed: ${response.status}`);
  return (await response.json<{ access_token: string }>()).access_token;
}

export async function sendTownReady(serviceAccount: string | undefined, placeId: string): Promise<void> {
  if (!serviceAccount || !TOPIC_SAFE.test(placeId)) return;
  const account = JSON.parse(serviceAccount) as ServiceAccount;
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken(account)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        topic: `town-${placeId}`,
        data: { type: 'town-ready', placeId },
        android: { priority: 'HIGH' },
        apns: { headers: { 'apns-priority': '5', 'apns-push-type': 'background' }, payload: { aps: { 'content-available': 1 } } },
      },
    }),
  });
  if (!response.ok) throw new Error(`push failed: ${response.status}`);
}
