/** The Android app: saves on the phone only; GPS and photos stay there; no saved audio, no browser. */
import { Linking, Platform } from 'react-native';

import type { COPY as BrowserCopy, features as browserFeatures } from './features';

export const features: typeof browserFeatures = {
  gps: true,
  autoLocate: true,
  openSettings: () => void Linking.openSettings(),
  // The extra exists from Android 13; older phones are not offered the switch.
  speechHints: Number(Platform.Version) >= 33,
};

export const COPY: typeof BrowserCopy = {
  micNotice: 'micNoticeApp',
  micPermission: 'errPermissionApp',
  micUnsupported: 'errUnsupportedApp',
  speechNetwork: 'errNetworkApp',
  speechService: 'errServiceApp',
  noRecognition: 'errUnsupportedApp',
  serverUnreachable: 'errServerApp',
  savedNote: 'listNoteApp',
  successTitle: 'successTitleApp',
  successNote: 'successNoteApp',
  status: 'statusLocal',
  reference: 'referenceLocal',
  submit: 'submitLocal',
};
