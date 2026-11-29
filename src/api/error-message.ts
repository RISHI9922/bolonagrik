/** Turns a failed request into a sentence in the citizen's language. */
import { COPY } from '@/platform/features';
import type { Translate } from '@/state/preferences';

import { ApiError } from './client';

export function errorMessage(error: unknown, t: Translate): string {
  const status = error instanceof ApiError ? error.status : 0;
  switch (status) {
    case 0:
      return t(COPY.serverUnreachable);
    case 404:
      return t('errNotFound');
    case 409:
      return t('errAlready', { id: (error as ApiError).details?.ticketId ?? '' });
    case 422:
      return t((error as ApiError).details?.photos ? 'photoSubmitMissing' : 'errInvalid');
    case 429:
      return t('errRate');
    default:
      return t('errGeneric');
  }
}
