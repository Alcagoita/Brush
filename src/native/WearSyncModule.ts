import { NativeModules, Platform } from 'react-native';
import { reportHandledError } from '../services/crashlytics';

export interface WearSyncModuleInterface {
  syncTasks(tasksJson: string): Promise<boolean>;
}

const { WearSyncModule } = NativeModules;

if (Platform.OS === 'android' && !WearSyncModule) {
  // Is WearSyncModule.kt registered in MainApplication?
  reportHandledError('[WearSyncModule] native module not found', new Error('missing'));
}

export default WearSyncModule as WearSyncModuleInterface | null;
