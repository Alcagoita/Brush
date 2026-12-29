import { NativeModules, Platform } from 'react-native';
import { reportHandledError } from '../services/crashlytics';

export interface WearSyncModuleInterface {
  takeWatchChange(uid: string): Promise<boolean>;
  syncTasks(tasksJson: string, uid: string): Promise<boolean>;
}

const { WearSyncModule } = NativeModules;

if (Platform.OS === 'android' && !WearSyncModule) {
  // Is WearSyncModule.kt registered in MainApplication?
  reportHandledError('[WearSyncModule] native module not found', new Error('missing'));
}

export default WearSyncModule as WearSyncModuleInterface | null;
