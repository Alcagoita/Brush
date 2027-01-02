import { NativeModules, Platform } from 'react-native';
import { reportHandledError } from '../services/crashlytics';
import type { WatchDeleted } from '../services/watchDelete';

export interface WearSyncModuleInterface {
  takeWatchChange(uid: string): Promise<boolean>;
  /** The tasks with a line painted on the watch since the last call (KAN-710). */
  takeWatchPaints(uid: string): Promise<string[]>;
  /** The tasks deleted on the watch, each with the day it was for, until each is forgotten. */
  getWatchDeletes(uid: string): Promise<WatchDeleted[]>;
  forgetWatchDelete(uid: string, id: string): void;
  syncTasks(tasksJson: string, uid: string): Promise<boolean>;
}

const { WearSyncModule } = NativeModules;

if (Platform.OS === 'android' && !WearSyncModule) {
  // Is WearSyncModule.kt registered in MainApplication?
  reportHandledError('[WearSyncModule] native module not found', new Error('missing'));
}

export default WearSyncModule as WearSyncModuleInterface | null;
