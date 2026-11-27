/** The Android app: saves on the phone only; no GPS yet, no saved audio, no browser. */
import { Linking } from 'react-native';

import type { COPY as BrowserCopy, features as browserFeatures } from './features';

export const features: typeof browserFeatures = {
  gps: false,
  openSettings: () => void Linking.openSettings(),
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
