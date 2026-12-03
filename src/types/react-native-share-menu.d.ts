// The library ships no typings. Only what App.tsx uses (KAN-564).
declare module 'react-native-share-menu' {
  export interface ShareData {
    mimeType: string;
    data: string;
    extraData?: object;
  }
  type ShareCallback = (share: ShareData | null) => void;
  const ShareMenu: {
    getInitialShare(callback: ShareCallback): void;
    addNewShareListener(callback: ShareCallback): { remove(): void };
  };
  export default ShareMenu;
}
