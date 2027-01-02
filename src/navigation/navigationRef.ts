/**
 * navigationRef — KAN-28
 *
 * A module-level NavigationContainerRef that lets code outside the React tree
 * (notifee background event handler, index.js) trigger navigation imperatively.
 *
 * Usage:
 *   // In App.tsx — attach to NavigationContainer:
 *   <NavigationContainer ref={navigationRef}>
 *
 *   // Anywhere else — navigate programmatically:
 *   import { navigateTo } from './navigationRef';
 *   navigateTo('Today');
 */

import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './AppNavigator';
import { logBreadcrumb } from '../services/crashlytics';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/**
 * Navigate to a screen by name, if the navigation container is ready.
 * Safe to call from outside the React tree (background event handlers).
 *
 * The conditional args tuple mirrors react-navigation's own `navigate()`
 * overloads: `params` is optional only for routes whose param type includes
 * `undefined` (e.g. `Today: undefined`), and required otherwise (e.g.
 * `TaskForm: TaskFormParams`) — this is what lets the call resolve without an
 * `any` cast on `navigationRef.navigate` itself.
 */
export function navigateTo<RouteName extends keyof RootStackParamList>(
  ...args: undefined extends RootStackParamList[RouteName]
    ? [screen: RouteName, params?: RootStackParamList[RouteName]]
    : [screen: RouteName, params: RootStackParamList[RouteName]]
): void {
  if (navigationRef.isReady()) {
    // navigationRef.navigate()'s overloads are a big union of per-route
    // tuples and don't distribute over a still-generic RouteName, so TS can't
    // verify args matches one specific route's tuple at this call site — even
    // though the exported signature above guarantees every real caller passes
    // a matching (screen, params) pair. This is the one place that gap is
    // bridged; callers of navigateTo get full type checking.
    type NavigateFn = (screen: RouteName, params?: RootStackParamList[RouteName]) => void;
    (navigationRef.navigate as NavigateFn)(args[0], args[1]);
  }
}

let waiting: (() => void) | null = null;

/** KAN-706: for a tap that started the app: the splash is still up, so the screen opens once there is a navigator. */
export function navigateWhenReady(...args: Parameters<typeof navigateTo>): void {
  if (navigationRef.isReady()) { navigateTo(...args); return; }
  waiting = () => navigateTo(...args);
}

/** The navigator is up: what a tap asked for meanwhile opens now. */
export function openWaitingScreen(): void {
  const open = waiting;
  waiting = null;
  open?.();
}

let loggedScreen: string | undefined;

/** KAN-634: the trail before an error. The screen's name only, never what it was opened with. */
export function logScreen(): void {
  const name = navigationRef.getCurrentRoute()?.name;
  // Also called when a screen's params change.
  if (!name || name === loggedScreen) { return; }
  loggedScreen = name;
  logBreadcrumb(`Screen: ${name}`);
}
