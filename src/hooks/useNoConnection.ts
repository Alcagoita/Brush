/** useNoConnection — KAN-711: true only when the phone knows it has none; unknown counts as online (as in connection.ts). */
import { useNetInfo } from '@react-native-community/netinfo';

export function useNoConnection(): boolean {
  const { isConnected, isInternetReachable } = useNetInfo();
  return isConnected === false || isInternetReachable === false;
}
