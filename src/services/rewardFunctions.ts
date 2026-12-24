import { httpsCallable } from '@react-native-firebase/functions';
import { functionsService } from './firebase';

export async function awardOnboardingBonus(taskId: string): Promise<void> {
  const callable = httpsCallable<{ taskId: string }, { ok: true }>(
    functionsService,
    'awardOnboardingBonus',
  );
  await callable({ taskId });
}
