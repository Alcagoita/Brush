# KAN-575 — Offline-first audit

Code read on `develop` at `af93eb6f` (2026-12-09). The rule this audits against
(owner, 2026-12-07): the phone saves first, Firestore syncs afterwards, and no
screen waits for the server.

**How each row was checked.** Every row comes from reading the code: the write,
the screen that calls it, and what that screen does while the promise is still
pending. The "on a device" column is not filled in yet. Airplane-mode runs on a
release APK are listed under "Device checks still owed" at the end.

## The one fact everything here depends on

With offline persistence on (`src/services/firebase.ts:34`), a plain write
(`setDoc`, `updateDoc`, `deleteDoc`, `addDoc`, `batch.commit()`) goes to the
phone's copy at once, and every read sees it straight away. **The promise only
settles when the server acknowledges the write.** Offline, it stays pending until
the phone reconnects, and that can be days. So:

- `await write(...)` before you update the screen or navigate means **the screen
  hangs offline**, even though the data is already on the phone.
- `runTransaction` needs the server for its reads. Offline it **rejects**, after
  the SDK has retried, so it never queues.
- `addDoc` only returns the id after the server acks. To get the id offline, make
  it on the phone: `doc(ref)` gives the id at once, then `setDoc` without awaiting.
- If the server later rejects a write (rules, validation), Firestore undoes it on
  the phone. Reads stop returning it, and nothing tells the user.

The house pattern already exists: `resolveDatedTaskHandoff`
(`src/services/firestore/tasks.ts:205`) and `createUnplannedOuting`
(`outings.ts:58`) start the write, return at once, and only log if it fails.

Groups: **(a)** a user action that must finish on the phone · **(b)** online by
nature: say so honestly, never hang · **(c)** background or telemetry: fire and
forget · **—** no caller in the app (dead code, listed so the count adds up).

---

## 1. Saving

### 1.1 Tasks: `src/services/firestore/tasks.ts`

| Write | Caller (what the user did) | Group | Offline today (from the code) | Fix |
|---|---|---|---|---|
| `addTask` `:168` (`addDoc`) | `NewTaskSheet.tsx:573`: add from Today | a | The sheet's save stays in `submitting` until reconnect; the sheet doesn't close. The task is already on the phone and shows up on the next Today read. | `doc(tasksRef)` for the id, `setDoc` not awaited, `.catch(log)`. |
| ″ | `TaskFormScreen/index.tsx:622`: the full form | a | `await` → no toast, no reminder scheduled, no `goBack`. The form stays open with the button busy. Backing out and saving again **makes a second copy** of the task. | Same. The reminder and the dated handoff then run at once. |
| ″ | `OnboardingScreen.tsx:346`: the first task | a | `setStage('post')` sits after the `await`, so **onboarding stops at the first task**. | Same. |
| ″ | `ShareReceiveScreen.tsx:210`: shared from another app | a | Never goes to Today; the button stays busy. | Same. |
| `setTaskDone` `:350` (transaction) → fallback `:390` → `batch.commit()` `:132` | `brushTask.ts:40`, from Today (`useTaskCompletion.ts:46`) and from the day (`DayScreen.tsx:114`) | a | The transaction rejects offline (after the SDK's retries; how long that takes is still to be measured on a device). The fallback catches it, reads, then **awaits `batch.commit()`, which hangs**. Today keeps the optimistic row, but its "Syncing" dot (`TaskRow.tsx:236`) stays until reconnect, and everything after the await in `brushTask` never runs offline: **the time reminder isn't cancelled** (a brushed task still rings), the dated handoff isn't rebuilt, and points and challenges aren't tried. On the day: `pending` never empties, so **brushing the last line never ends the day**. | Drop the transaction. Write one batch, not awaited: the task patch plus `increment(±1)` on `learnedPlaceCounts`, so no read-before-write is needed. Readers already treat a missing count as 0; make them skip counts ≤ 0 instead of the write deleting the doc. `brushTask` then carries on at once. |
| `CalendarScreen.tsx:452` → `setTaskDone` | brush from the calendar | a | Not awaited, so the screen is fine. The SDK's retry delay still applies before the fallback write is queued. | Falls out of the fix above. |
| `updateTask` `:401` | `TaskFormScreen/index.tsx:599`: edit | a | `await` → the form never closes, and the reminder is never rescheduled or cancelled. | Not awaited; `.catch(log)`. |
| `deleteTask` `:407` (forget) | `TaskFormScreen/index.tsx:672` | a | `await` → `goBack` never happens, and the reminder isn't cancelled. | Not awaited. |
| `markExitPromptSeen` `:451` | `proximity.ts:501`, after an exit prompt | c | Awaited inside a background `try`; no screen waits on it. | Fire and forget. |
| `markAllPoiAlertsSeen` `:436` | `proximity.ts:1210` | c | Already not awaited. | None. |
| `removeLearnedBrand` `:510` | `usePlaces.ts:176`: forget a usual | a | Already fire and forget; the screen updates at once. Its `getLearnedPlaceCounts` read uses the default source (see §2). | None. |
| `backfillLearnedPlaceCounts` `:557`, `:568` | `SplashScreen.tsx:363`, one-off migration | c | Not awaited by the splash. Offline, its chunked commits hang and the flag stays unset until reconnect; harmless. | None. |
| `resolveDatedTaskHandoff` `:229` | notification actions | a | The model to copy. | None. |
| `markPoiAlertSeen` `:421` | no caller | — | — | Candidate for deletion (not here). |

### 1.2 Days out: `src/services/firestore/outings.ts`

| Write | Caller | Group | Offline today | Fix |
|---|---|---|---|---|
| `createOuting` `:47` | `useGoOut.ts:450`: **Keep this day** | a | **The bug that started this ticket.** The day is on the phone, but `saving` stays true; no toast, no `onDone`. Backing out and keeping it again makes a **second day**. | Batch not awaited, id from `doc(outingsRef)` (already done this way). Then hand the day to Today via `keepDay` (`useOutingDay.ts:449`), as `createUnplannedOuting` does. |
| `updateOuting` `:122` | `useGoOut.ts:448`: change a waiting day | a | Same hang. | Same. |
| `forgetOuting` `:131` | `usePlaces.ts:189`: forget a day | a | Already fire and forget. | None. |
| `endOuting` `:178` | `useOutingDay.ts:157`: "Is that the day?" → ended | a | The optimistic `endedAt` shows, but `refreshTasks` (`:170`) never runs: the released open lines don't come back to Today's list until some other read happens. | Batch not awaited; refresh at once (the phone's copy already has the change). |
| ″ | `useOutingDay.ts:185`: **reload closes past days** | a | **A cold-start blocker.** `reload` awaits `endOuting` in a loop *before* `setOutings`. If a day's date has passed, the first await hangs offline and **no day out appears on Today at all**, not even today's. | Not awaited (and don't let the loop block `setOutings`). |
| ″ | `DayScreen.tsx:95`: end from the opened day | a | Stays `ending`; never goes back. | Not awaited. |
| `releaseOpenLines` `:194` | `useOutingDay.ts:245`, when an ended day is read | c | Awaited inside a `.then`, so it only delays `refreshTasks`; nothing visible waits on it. | Not awaited. |
| `addOutingLine` `:204` | `DayScreen.tsx:136`: add a line to the day | a | The line only appears after the await, so **adding a line offline shows nothing**. | Id from `doc()`; show the line, then write without awaiting. |
| `addKeepsake` `:227` | `useOutingDay.ts:355` ← `DaySection.tsx:225/233` | a | Same: **the keepsake never appears** offline. | Same. |
| `setKeepsakeCount` `:233` | `useOutingDay.ts:380` | a | Optimistic. It only rolls back on a rejection, so it's fine offline. | None. |
| `answerKeepsakes` `:238` | `useOutingDay.ts:395` | a | Optimistic; fine. | None. |
| `dismissLeisure` `:243` | `useOutingDay.ts:405` | a | Optimistic; fine. | None. |
| `markOutingArrived` `:148` | `useOutingDay.ts:271` | c | Already fire and forget. | None. |
| `markOutingSeen` `:153` | `useOutingDay.ts:298` | c | Already fire and forget. | None. |
| `setNearPlaces` `:248` | `useOutingDay.ts:341` | c | Fire and forget. `unsavedNear` is only set on rejection; a pending write is just pending, which is fine. | None. |
| `createUnplannedOuting` `:72` | `useUnplannedDay.ts:95` | a | The model to copy. | None. |

### 1.3 Places, home and settings

| Write | Caller | Group | Offline today | Fix |
|---|---|---|---|---|
| `setHome` `users.ts:137` | `useHomeAddress.ts:86`: set home | a | `saving` until reconnect; **home isn't set on the phone's state** (the Lantern and Today don't learn it). | Set the state first, write without awaiting. (Choosing the address needs Nominatim, which is online; a suggestion already picked is enough.) |
| `clearHome` `users.ts:145` | `useHomeAddress.ts:104` | a | Same. | Same. |
| `addTaughtPlace` / `removeTaughtPlace` `taughtPlaces.ts:41/58` | `usePlaces.ts:164/170` | a | Already fire and forget (`usePlaces.ts:148` explains why). | None. |
| `addTrip` `trips.ts:21` | `useTripPlanner.ts:296`, `useOffGridWindow.ts:122` | b | Happens only after an area download, which needs a connection. The download fails first and the error shows. Never reached offline. | None; check that the copy is honest about needing a connection (§2). |
| `updateTrip` `trips.ts:55` | `useTripPlanner.ts:228/255/258`: change dates or shrink the area | a | `await` → no toast, no `onDone`. | Not awaited. (`:247` follows a download, so it's b.) |
| `deleteTrip` `trips.ts:61` | `PlacesIKnowScreen.tsx:68` → `usePlacesIKnow` `:72` | a | `await deleteTripDoc` comes before `setTrips` and before the area is removed: **the trip stays on the list offline**, and its downloaded area stays on the phone. | Update the list and remove the area first; write without awaiting. |
| ″ | `usePlaces.ts:182` → `tripActions.ts:13` | a | Not awaited by the screen, but `tripActions` awaits the doc delete before `deleteTripAreaPlaces`, so the area isn't removed until reconnect. | Remove the area first. |
| ″ | `useOffGridWelcomeBack.ts:48` | c | Fire and forget on an expired off-grid window. | None. |
| `setLowBatteryPausePref` `preferences.ts:25` | `SettingsScreen.tsx:452` | a | Optimistic, but saves are **chained**: offline, the second toggle's write waits behind the first one's pending promise and isn't even started until reconnect. If the app is killed before then, the second change is lost. | Write without awaiting; keep the chain only for the rollback order. |
| `setWifiOnlyDownloadsPref` `:44` | `SettingsScreen.tsx:472` | a | Optimistic; fine. | None. |
| `setHighAccuracyUntilPref` `:36` | `highAccuracy.ts:105` | a | Fire and forget. | None. |
| `updateUserPreferences` `:77` | `NotificationPreferencesScreen.tsx:225–253` | a | Optimistic; fine. | None. |
| `setDark` / `setLanguage` / `setPlaceNameChoice` `ThemeContext.tsx:183/200/218` | Settings | a | State first; the awaited write is invisible. Fine. | None. |
| `upsertUser` `users.ts:44` | `OnboardingScreen.tsx:397`: finish onboarding | a | **`onComplete()` sits after the await, so onboarding can't finish offline.** | Not awaited. |
| ″ | `useLanternHint.ts:41/48`, `useFirstSessionGate.ts:48` | c | Fire and forget. | None. |
| `addCategory` `categories.ts:14` | `TaskFormScreen/index.tsx:283`: a new category inside the form | a | The category isn't added; the form stays busy. | Id from `doc()`; not awaited. |
| `addCategory` / `updateCategory` / `deleteCategory` | `useCategoriesScreen.ts:122/137/144` | a | Not awaited, but **the list only changes in `.then`**, so offline nothing changes (and the add sheet stays open). | Update the list first; roll back in `.catch`. |
| `persistLearnedKeyword` `learnedKeywords.ts:32` | `poiLlm.ts:281` | c | Awaited inside a best-effort helper; check its callers don't await `learnPoiKeyword` in a save path. | Fire and forget. |
| `logPoiInferenceMiss` | `functions.ts:127` | c | Fire and forget. | None. |
| `savePlaceNameCountry` `users.ts:30` | `placeNameCountry.ts:17` | c | Awaited with `.catch`; depends on a reverse geocode first. | Check its caller doesn't block a screen. |
| `saveToken` `useFCM.ts:25` | `useFCM.ts:59/63` | c | Background. | None. |

### 1.4 Online by nature (group b)

None of these should become offline. What matters is that none of them hangs.

| Write | Caller | Offline today | What's needed |
|---|---|---|---|
| `claimUsername` `usernames.ts:63` | `UsernameSetupScreen.tsx:88` | The read `checkUsernameAvailable` fails if the name isn't on the phone. If it does pass, **`await batch.commit()` hangs**, and the setup screen can't go on. | Check the connection first (`NetInfo`); say plainly that it needs one. Never await a commit with no timeout. |
| `createUserDocument` `users.ts:63` | `UsernameSetupScreen.tsx:82` | Same screen, same hang. | Same. |
| `updateUsername` `usernames.ts:106` | `ProfileScreen.tsx:191` | Hangs while saving. | Same. |
| `updateDisplayName` `users.ts:118` | `ProfileScreen.tsx:163`, after `updateProfile` (Auth) | Auth's `updateProfile` needs the network and rejects; then `saveFailed`. OK, but the copy should say why. | Copy check. |
| `followUser` / `unfollowUser` `social.ts:89/108` | `ContactSuggestionsScreen.tsx:103`, `PublicProfileScreen.tsx:120/124`, `SharedTaskInboxScreen.tsx:89/181` | `await batch.commit()` hangs. | Connection check and honest copy. |
| `markInboxEntryRead` `social.ts:140` | `SharedTaskInboxScreen.tsx:272` | Fire and forget. | None (c). |
| `sendSharedTask` `sharing.ts:127` | `ShareTaskSheet.tsx:116`, `FriendPickerSheet.tsx:108` | Hangs while sending. | Connection check and honest copy. |
| `acceptSharedTask` / `declineSharedTask` `sharing.ts:180/191/205` | `SharedTaskInboxScreen.tsx:288/289` | Hang. | Same. |
| `createChallenge` `challenges.ts:100` | `CreateChallengeScreen.tsx:140` | Hangs. | Same. |
| `updateParticipantStatus` `challenges.ts:163`, plus the direct `updateDoc`s at `ChallengeDetailScreen.tsx:144/168` | accept or decline | Hang. | Same. |
| `incrementCompletedCount` `challenges.ts:187/200` | `brushTask.ts:55` | Never runs offline: it sits behind the `setTaskDone` hang. Once that's fixed it will be tried offline and its promise will stay pending until reconnect. | Keep it (c) and fire and forget. |
| `processTaskCompletionRewards` (callable) | `brushTask.ts:52` | **Points for a brush made offline are lost for good.** The callable rejects, it's caught, and nothing tries again later. | Owner call: either accept it and say nothing (the app never claims points it didn't award), or build a real "award on reconnect" (not here: it's a new feature). |
| `importFrom*` `import.ts:429/504/592/661` | `ImportTasksSection.tsx` | Google imports need the network anyway. **Reminders and Calendar (iOS, EventKit) are read from the device**, and their `await batch.commit()` hangs the import offline. | Reminders and Calendar are (a): not awaited. Google: (b). |

### 1.5 No caller in the app (—)

`revokePoint`, `awardPointsBatch`, `awardPointsDailyCompleteBonus`,
`awardPointsStreakBonus`, `awardPointsOnboardingBonus` (`points.ts`; points are
awarded by Cloud Functions), `awardPoint` (only its type is referenced),
`backfillUserDocument`, `markLastOpenedAt`, `setPoiPreference`,
`resolveTimeBasedChallenge`, `evaluateAchievements` and its three siblings
(`achievements.ts`), `addEvent`/`deleteEvent` (`events.ts`),
`registerInDiscovery`/`unregisterFromDiscovery` (`contacts.ts`),
`markPoiAlertSeen`. `awardAchievement` and `awardPointsAchievementBonus` are only
called from `achievements.ts:438` (challenge winner). Not fixed here; deleting
dead code is its own ticket.

**Count:** 91 write call sites in 22 files, the same as the ticket's grep. About
26 are group (a) and hang or show nothing offline today; ~17 are (b); the rest
are (c), already fire and forget, or dead.

---

## 2. Loading

No read in the app asks for the phone's copy first: no `getDocFromCache` or
`getDocsFromCache`, no `source: 'cache'`. Every read uses the default source,
which asks the server and falls back to the phone's copy when the SDK decides it
is offline. In airplane mode the SDK knows at once, so this should be fast. On a
connection that looks up but goes nowhere (captive Wi-Fi, one bar), the SDK takes
several seconds to give up. **Both cases need measuring on a device** (see the
end).

| Read | Where | Offline today | Risk | Fix |
|---|---|---|---|---|
| Auth state | `useAuth.ts:12` | Firebase Auth keeps the signed-in user on the phone. `getIdToken()` may try a refresh if the token is older than an hour; it's caught, but it delays `loading=false` until it fails. | Splash delay of unknown length | Measure. If it's slow, don't wait for the token offline. |
| Theme / language | `ThemeContext.tsx:132` `getDoc(users/uid)` | Falls back to the phone's copy. | Low | None. |
| Boot bundle | `SplashScreen.tsx:369`: 10 reads in `Promise.allSettled` | One slow read holds back all ten. Hard limit `BOOT_HARD_TIMEOUT_MS` = 8 s (`:84`): the splash then goes on **without boot data**, and Today loads by itself. | Up to 8 s of splash | Read tasks, the user doc and outings **from the phone's copy first** (`getDocsFromCache`), then refresh from the server in the background. |
| Today reload | `useTodayScreenData.ts:238`: same 10 reads, each with a 5 s `withTimeout` | Tasks that time out with an empty list → **`TASKS_LOAD_ERROR`** is shown even though the phone has them. | Wrong error offline | Same: phone's copy first. |
| Live day / days out | `useOutingDay.ts:181` `getOutings`, then the `endOuting` loop | **Blocked by the `endOuting` hang** (§1.2) whenever a past day exists. | High | The §1.2 fix. |
| Day lines | `useOutingDay.ts:236` `getOutingTasks` | Falls back. | Low | None. |
| Go out edit mode | `useGoOut.ts:197` `getOuting` + `getOutingTasks` | `getDoc` of a day that's on the phone falls back; `loadFailed` and `retryLoad` exist if not. | Low | Check the retry copy promises nothing that isn't built. |
| Places I know | `usePlaces.ts:94`: 5 reads in `allSettled`, spinner only on the first load | Falls back. | Medium (first-load spinner) | Phone's copy first. |
| Username check | `usernames.ts:41` | Rejects if the name isn't on the phone → `saveFailed`. | b, honest enough | Copy: needs a connection. |
| `getDoc` of a doc never stored on the phone | anywhere | Rejects with `unavailable` (it doesn't hang). | — | Callers already catch. |

**`onSnapshot` users** (repo rule KAN-153: none are added): `subscribeToChallenge`
→ `ChallengeDetailScreen`; `subscribeToIncomingSharedTasks` →
`SharedTaskInboxScreen`. Both are group (b) screens. Offline, a listener first
fires from the phone's copy, with `metadata.fromCache`, and nothing more until
reconnect, so neither spins forever. `subscribeToUserChallenges`,
`subscribeToSharedTaskNotifications`, and the two `events.ts` listeners (their
hook `useEvents` has no caller) are not used.

**Habitat / POI:** out of scope (the habitat cache's job).

---

## 3. A rejected sync

Today, a write saved on the phone that the server later refuses (rules,
validation) is undone by Firestore on the phone. The user sees the item vanish on
the next read, with no word. Writes that are already fire and forget only log it.
Screens that awaited the write run their `catch` long after the user has moved
on.

The live case was Sprint 23's undeployed rules (`permission-denied` → the day
disappeared).

**Proposal (owner decides):** one small notice, in the app's voice, shown only
when a write the user made is refused. For example: "I couldn't keep that. Try
again?" (copy goes to the Branding Manager). It would come from a single
`.catch` helper, so every (a) write reports the same way. It must not promise an
automatic retry, because none is built. The other option is to keep logging only
and rely on deploying the rules (§4), which is what made the one real case
happen.

---

## 4. Deploying the rules

Sprint 23 shipped code whose rules weren't live. Change to the end-of-sprint
checklist: after tagging, `firebase deploy --only firestore:rules` from `main`,
then read the live rules back (`firebase_get_security_rules`) and diff them
against `main:firestore.rules`. Files: `CLAUDE.md` and `AGENTS.md` (local only,
not committed), and `.claude/skills/gitflow-jira/SKILL.md`.

---

## Proposed split into follow-up tickets

1. **KAN-580, tasks offline:** `addTask` (four screens), `updateTask`,
   `deleteTask`, `setTaskDone` without a transaction (`increment`), `brushTask`
   going on at once. Unit tests that each returns before the server answers.
2. **KAN-581, days out offline:** `createOuting`, `updateOuting`, `endOuting`
   (three callers, including the reload loop), `addOutingLine`, `addKeepsake`,
   `releaseOpenLines`.
3. **KAN-582, settings, home and onboarding offline:** `setHome`/`clearHome`,
   finishing onboarding, categories (form and screen), `updateTrip` for dates
   and shrinking, deleting a trip, the low-battery chain, Reminders/Calendar
   import.
4. **KAN-583, phone's copy first at boot:** splash bundle, Today reload, Places
   first load. Measure first. Blocked by KAN-581 (the reload loop).
5. **KAN-584, online-only actions say so:** usernames, follow, share,
   challenges, Google import. A connection check before the write, and no
   await without a timeout.
6. **KAN-585, rejected sync:** the owner picks notice or log-only.
7. Checklist change (§4): no PR needed for the local files.

## Device checks still owed (release APK, airplane mode)

- [ ] How long `setTaskDone`'s transaction takes to reject offline.
- [ ] Cold start: time to Today; whether boot data lands before 8 s.
- [ ] Cold start with a past, not-yet-ended day: no day out shown (expected
      from the code).
- [ ] Keep this day, add a task, edit, forget: confirm each hangs today.
- [ ] Reconnect: each item made offline appears once in Firestore.
- [ ] The "looks online, goes nowhere" connection: how long default reads take.
