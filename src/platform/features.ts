/**
 * What this build can really do, so screens never offer something unbuilt. This
 * is the browser version; see features.android.ts.
 */
import type { StringKey } from '@/i18n/strings';

export const features = {
  gps: true,
  /** Opens the system settings for this app, where the platform allows it. */
  openSettings: null as (() => void) | null,
};

/** Messages whose wording depends on the platform. */
export const COPY: Record<
  | 'micNotice'
  | 'micPermission'
  | 'micUnsupported'
  | 'speechNetwork'
  | 'speechService'
  | 'noRecognition'
  | 'serverUnreachable'
  | 'savedNote'
  | 'successTitle'
  | 'successNote'
  | 'status'
  | 'reference'
  | 'submit',
  StringKey
> = {
  micNotice: 'micNotice',
  micPermission: 'errPermission',
  micUnsupported: 'errUnsupported',
  speechNetwork: 'errNetwork',
  speechService: 'errService',
  noRecognition: 'noRecognition',
  serverUnreachable: 'errServer',
  savedNote: 'listNote',
  successTitle: 'successTitle',
  successNote: 'successNote',
  status: 'statusRecorded',
  reference: 'ticketId',
  submit: 'submit',
};
