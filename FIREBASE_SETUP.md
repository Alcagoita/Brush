# Firebase Setup Guide

## Prerequisites

- [Firebase CLI](https://firebase.google.com/docs/cli) — `npm install -g firebase-tools`
- [Xcode](https://developer.apple.com/xcode/) (for iOS builds)
- [Android Studio](https://developer.android.com/studio) + Android SDK (for Android builds)
- Java 17+ (required by Gradle 9.x) — `brew install openjdk@17`
- Access to the **brush-away** and **brush-away-dev** Firebase projects (request from the project owner)

---

## First-Time Setup

### 1. Login to Firebase CLI
```bash
firebase login
```

### 2. Config files
All of them are committed. To refresh one after a change in the Firebase console:

```bash
firebase apps:list ANDROID --project brush-away-dev
firebase apps:sdkconfig ANDROID <app id> --project brush-away-dev > android/app/google-services-dev.json
```

### 3. Install JS dependencies
```bash
npm install
```

### 4. Install iOS native dependencies
```bash
cd ios && LANG=en_US.UTF-8 pod install && cd ..
```

### 5. Run the app
```bash
# Android
npx react-native run-android

# iOS (always open .xcworkspace, not .xcodeproj)
npx react-native run-ios
```

---

## Two projects

| Project | For | App Check |
|---|---|---|
| `brush-away` | PROD: real users only | Required by the Cloud Functions |
| `brush-away-dev` | All development and testing | Not required: any build works |

Android picks its project by itself: debug builds and test APKs are **Brush Dev**
(`com.brush.dev`) on `brush-away-dev`, the Play bundle is Brush on `brush-away`.
iOS still copies its file: `bash scripts/switch-env.sh dev` (or `prod`), then rebuild.

Each project has its own places Worker, on the same places database:

| Worker | Address | Deploy, from `cloudflare/` |
|---|---|---|
| `brush-poi-backend` (PROD) | `poi-api.brushaway.app` | `npm run deploy`, in the release only |
| `brush-poi-backend-dev` | `poi-api-dev.brushaway.app` | `npm run deploy:dev` |

The Dev Worker looks places up and nothing else: no imports, no town builds, no paid
calls, no writes. A change to the database's structure reaches both at once.

Both paint pictures for surprise paintings (KAN-685) with Workers AI, inside the 10,000
neurons a day the account has for free. `PICTURE_CALLS_A_DAY` in `wrangler.jsonc` is each
one's daily stop, and the two together stay under it. Pictures made by any other way count
in the same amount: make those when little else is running.

Its address needs two entries on the Dev Worker, both in the Cloudflare dashboard: the
custom domain `poi-api-dev.brushaway.app`, which makes the DNS record, and the route
`poi-api-dev.brushaway.app/*`. PROD's Worker holds the route `*.brushaway.app/*`, and a
route wins over a custom domain, so without its own route the Dev address reaches PROD.

Its key is `API_KEY` (`npx wrangler secret put API_KEY --env dev`), and the Dev functions
hold the same value as `CLOUDFLARE_POI_API_KEY`.

## Deploys

`.github/workflows/firebase-deploy.yml` deploys rules, indexes and Cloud Functions:
a merge to `develop` to `brush-away-dev`, a merge to `main` to `brush-away` straight away:
the owner's word to merge is the approval. Do not repeat it by hand. `firebase deploy -P dev` or `-P prod`
is for a run that failed or did not start, and for testing an unmerged ticket on Dev (the
next deploy from `develop` overwrites it). A command with no project name acts on Dev.
A project chosen earlier with `firebase use` wins over that default: run `firebase use dev`
once in the main checkout.

Each deploy leaves function builds in Artifact Registry, where 0.5 GB is free for the whole
billing account. A cleanup policy deletes them after 1 day on both projects; live functions
do not need them. A new functions region needs its own:
`firebase functions:artifacts:setpolicy -P <dev|prod> --location <region> --days 1`.
Before a release, `gh workflow run dev-storage-clean.yml --ref develop` deletes Dev's stored
builds when they are above 200 MB, so PROD's fit (`-f limit_mb=0` always deletes). A new
functions region on Dev also goes in that workflow's `regions`.

On PROD the run stops when the code no longer has a function or an index that is
live: delete it by hand (`firebase functions:delete <name> -P prod`), then run it again.

Everything PROD runs also runs on `brush-away-dev`: rules, indexes, Cloud Functions,
the profile picture bucket, push messages. Before the first deploy to a new project:

1. **Blaze plan**, with a budget alert. Cloud Functions, the secret and the bucket need it.
2. **Storage** → Get started, which creates the bucket. Without it the deploy stops at the
   storage rules.
3. **Authentication** → Sign-in method: Email/Password and Google.
4. **Functions secret**: `firebase functions:secrets:set CLOUDFLARE_POI_API_KEY -P dev`.
5. The first deploy by hand, `firebase deploy -P dev`: it turns on the Google Cloud APIs,
   which the GitHub deploy may not do.
6. **Storage rules that read Firestore** (surprise paintings, KAN-685) need a role once per
   project. The GitHub deploy does not add it and does not complain; without it nobody can
   open a painting. In Cloud Shell, with the project's own number:
   `gcloud projects add-iam-policy-binding <project> --member=serviceAccount:service-<number>@gcp-sa-firebasestorage.iam.gserviceaccount.com --role=roles/firebaserules.firestoreServiceAgent`

The Dev database is in Europe (`eur3`) and PROD's in the US (`nam5`). Database functions
follow their database, so on Dev they run in Europe. Nothing in the code depends on it.

Setup of the GitHub deploys, for each project:

1. **GitHub environments** (Settings → Environments). `development`: deployments from
   `develop` only. `production`: deployments from `main` only. No reviewer: a
   merge to `main` deploys.
2. **Google Cloud**: a deploy service account, and a Workload Identity Federation
   provider for `https://token.actions.githubusercontent.com` that lets in only the
   subject `repo:Alcagoita/Brush:environment:development` (or `:production`). Give that
   subject **Workload Identity User** on the service account, or it cannot act as it.
   The account itself needs, on its project: Firebase Admin, Cloud Functions Admin,
   Service Account User, Secret Manager Viewer, Cloud Scheduler Admin, Cloud Tasks
   Queue Admin and Artifact Registry Administrator. If a deploy is refused, its error names the missing role.
3. **Two variables in that GitHub environment** (not in the repository):
   `GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_DEPLOY_SERVICE_ACCOUNT`.

---

## Firebase Services

| Service | Module | Usage |
|---|---|---|
| Firestore | `@react-native-firebase/firestore` | Event data sync |
| Auth | `@react-native-firebase/auth` | User authentication |
| Storage | `@react-native-firebase/storage` | File/image attachments |
| Messaging | `@react-native-firebase/messaging` | Push notifications |

Import instances from the central module (modular API):
```typescript
import { db, authService, storageService } from './src/services/firebase';
// or import directly:
import { getFirestore } from '@react-native-firebase/firestore';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
```

### Health check on startup
```typescript
import { checkFirebaseConnection } from './src/services/firebase';

await checkFirebaseConnection((error) => {
  console.error('Firebase unavailable:', error.message);
  // show offline banner, disable sync features, etc.
});
```

---

## Local Emulator Suite

```bash
# Start all emulators
firebase emulators:start

# Start specific emulators
firebase emulators:start --only firestore,auth
```

Point the app to the emulator by setting `USE_EMULATOR = true` in `src/config/env.ts`:

```typescript
// src/config/env.ts
export const USE_EMULATOR: boolean = __DEV__ && true;  // flip to false for production
```

The emulator host is resolved automatically — `localhost` on iOS simulator, `10.0.2.2` on Android emulator. Wiring is handled in `src/services/firebase.ts` via the modular `connectAuthEmulator` / `connectFirestoreEmulator` helpers.

---

## iOS CocoaPods — Podfile patches

`@react-native-firebase` v24 with `use_frameworks! :linkage => :static` on
React Native 0.85 (New Architecture) triggers a Clang module-ownership error
during the build:

```
Declaration of 'RCTBridgeModule' must be imported from module
'RNFBApp.RNFBAppModule' before it is required
```

The `ios/Podfile` `post_install` block applies **two fixes** — both are required:

**Fix 1 — Umbrella header patch** (solves `EmitSwiftModule` failures)
Injects `#import <RNFBApp/RNFBAppModule.h>` and `#import <RNFBApp/RCTConvert+FIRApp.h>`
before the first RNFB-specific import in the generated umbrella header of each
dependent pod (Auth, Crashlytics, Firestore, Messaging, Storage).

**Fix 2 — GCC_PREFIX_HEADER** (solves ObjC `.m` compilation failures)
Writes `Pods/RNFBCompat-prefix.h` and sets it as the prefix header for every
non-`RNFBApp` RNFB pod so the same pre-import happens in every ObjC compile unit.

Both fixes are re-applied automatically on every `pod install`. Confirm by
looking for these lines in the output:

```
✔ Patched RNFBAuth-umbrella.h
✔ Patched RNFBFirestore-umbrella.h
...
✔ Written RNFBCompat-prefix.h
✔ Prefix header applied to RNFBMessaging
```

**Known working configuration:**

| Tool        | Version |
|-------------|---------|
| CocoaPods   | 1.16.x  |
| Xcode       | 16.x    |
| RN Firebase | 24.x    |
| React Native| 0.85.x  |

---

## Modular API (`@react-native-firebase` v24)

Version 24 deprecates the namespaced API (`auth()`, `firestore()`, …) in favour
of a modular API that mirrors the Firebase Web SDK. **All app code must use the
modular API** — using the old namespaced API throws a runtime error.

### Auth

The modular functions live in a sub-path. A side-effect import is also required
to register the native module:

```typescript
import '@react-native-firebase/auth';                        // registers native module
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  connectAuthEmulator,
} from '@react-native-firebase/auth/lib/modular';
```

### Firestore

```typescript
import {
  getFirestore,
  collection, doc, addDoc, setDoc, deleteDoc,
  onSnapshot, query, where, orderBy,
  serverTimestamp, initializeFirestore,
  connectFirestoreEmulator, CACHE_SIZE_UNLIMITED,
} from '@react-native-firebase/firestore';
```

### Messaging

```typescript
import {
  getMessaging, getToken, onMessage, onTokenRefresh,
  requestPermission, setBackgroundMessageHandler,
  AuthorizationStatus,
} from '@react-native-firebase/messaging';
```

### Crashlytics

```typescript
import {
  getCrashlytics, log, recordError, setUserId,
} from '@react-native-firebase/crashlytics';
```

---

## Troubleshooting

### `pod install` fails with encoding error
```bash
LANG=en_US.UTF-8 pod install
```

### Xcode build fails — "FirebaseCore not found"
Make sure you're opening `Agenda.xcworkspace` (not `Agenda.xcodeproj`):
```bash
xed ios/Agenda.xcworkspace
```

### Android build fails — "google-services.json not found"
The build reads `android/app/google-services-dev.json` or `-prod.json`; both are committed. "No matching client found" means that file lacks the build's package ID: refresh it (step 2 above).

### `FirebaseApp.configure()` crash on iOS
Check that `GoogleService-Info.plist` is present in `ios/Agenda/` and is valid JSON. Re-download if in doubt.

### Android release build crashes
Firebase classes may be stripped by R8. ProGuard rules are already configured in `android/app/proguard-rules.pro`. If issues persist, verify `minifyEnabled true` is set in your release build type.

### Push notifications not working on iOS
Ensure APNs authentication key is uploaded in the Firebase console:
**Project Settings → Cloud Messaging → APNs Authentication Key**
