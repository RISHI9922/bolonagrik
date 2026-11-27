/** Validates untrusted complaint payloads. The server never trusts the client's checks. */
import {
  CATEGORIES,
  EVIDENCE_TYPES,
  INPUT_METHODS,
  LANGUAGES,
  LIMITS,
  SEVERITIES,
  SPEECH_LOCALES,
} from './complaint.ts';
import type { ComplaintInput, ComplaintLocation, Evidence } from './complaint.ts';

export type FieldErrors = Record<string, string>;
export type ValidationResult =
  | { ok: true; value: ComplaintInput }
  | { ok: false; errors: FieldErrors };

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Trims and drops control characters, keeping tabs, newlines and joiners. */
export function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B-\u001F\u007F‪-‮⁦-⁩]/g, '').trim();
}

function checkLength(errors: FieldErrors, field: string, text: string, min: number, max: number) {
  if (text.length < min) errors[field] = `Enter at least ${min} characters.`;
  else if (text.length > max) errors[field] = `Keep this under ${max} characters.`;
}

function oneOf<T extends string>(
  errors: FieldErrors,
  field: string,
  value: unknown,
  allowed: readonly T[],
): T {
  if (!allowed.includes(value as T)) errors[field] = 'Choose one of the listed values.';
  return value as T;
}

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function readLocation(errors: FieldErrors, raw: unknown): ComplaintLocation {
  const source = isRecord(raw) ? raw : {};
  const addressText = cleanText(source.addressText);
  const landmark = cleanText(source.landmark);
  checkLength(errors, 'location.addressText', addressText, 0, LIMITS.addressMax);
  checkLength(errors, 'location.landmark', landmark, 0, LIMITS.landmarkMax);

  let coordinates: ComplaintLocation['coordinates'] = null;
  if (source.coordinates != null) {
    const point = isRecord(source.coordinates) ? source.coordinates : {};
    if (
      inRange(point.latitude, -90, 90) &&
      inRange(point.longitude, -180, 180) &&
      inRange(point.accuracyMeters, 0, 10_000_000) &&
      typeof point.capturedAt === 'string' &&
      !Number.isNaN(Date.parse(point.capturedAt))
    ) {
      coordinates = {
        latitude: point.latitude,
        longitude: point.longitude,
        accuracyMeters: point.accuracyMeters,
        capturedAt: new Date(point.capturedAt).toISOString(),
      };
    } else {
      errors['location.coordinates'] = 'The GPS reading is not valid.';
    }
  }

  if (!coordinates && !addressText && !landmark) {
    errors.location = 'Add a GPS reading, an address or a landmark.';
  }
  return { addressText, landmark, coordinates };
}

/** Confirms the decoded bytes really are the image type the client claims. */
export function matchesImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  const starts = (signature: number[], at = 0) => signature.every((b, i) => bytes[at + i] === b);
  if (mimeType === 'image/jpeg') return starts([0xff, 0xd8, 0xff]);
  if (mimeType === 'image/png') return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (mimeType === 'image/webp') {
    return starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8);
  }
  return false;
}

function readEvidence(errors: FieldErrors, raw: unknown): Evidence | null {
  if (raw == null) return null;
  const source = isRecord(raw) ? raw : {};
  const base64 = typeof source.base64 === 'string' ? source.base64 : '';
  const mimeType = oneOf(errors, 'evidence.mimeType', source.mimeType, EVIDENCE_TYPES);
  if (!base64 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    errors.evidence = 'The photo data is not readable.';
  } else if ((base64.length * 3) / 4 - 2 > LIMITS.evidenceBytes) {
    errors.evidence = 'The photo is too large.';
  }
  return { mimeType, base64 };
}

export function validateComplaintInput(raw: unknown): ValidationResult {
  const errors: FieldErrors = {};
  if (!isRecord(raw)) return { ok: false, errors: { body: 'Expected a JSON object.' } };

  const clientRequestId = cleanText(raw.clientRequestId);
  if (!UUID_PATTERN.test(clientRequestId)) errors.clientRequestId = 'Expected a UUID.';

  const inputMethod = oneOf(errors, 'inputMethod', raw.inputMethod, INPUT_METHODS);
  const interfaceLanguage = oneOf(errors, 'interfaceLanguage', raw.interfaceLanguage, LANGUAGES);
  const recognitionLocale =
    raw.recognitionLocale == null
      ? null
      : oneOf(errors, 'recognitionLocale', raw.recognitionLocale, Object.values(SPEECH_LOCALES));

  const originalTranscript = cleanText(raw.originalTranscript) || null;
  if (originalTranscript && originalTranscript.length > LIMITS.transcriptMax) {
    errors.originalTranscript = `Keep this under ${LIMITS.transcriptMax} characters.`;
  }
  if (inputMethod === 'speech' && !originalTranscript) {
    errors.originalTranscript = 'A spoken complaint needs its original transcript.';
  }

  const confirmedTranscript = cleanText(raw.confirmedTranscript);
  const description = cleanText(raw.description);
  const { transcriptMin, transcriptMax } = LIMITS;
  checkLength(errors, 'confirmedTranscript', confirmedTranscript, transcriptMin, transcriptMax);
  checkLength(errors, 'description', description, transcriptMin, transcriptMax);

  const category = oneOf(errors, 'category', raw.category, CATEGORIES);
  const severity = oneOf(errors, 'severity', raw.severity, SEVERITIES);
  const suggestedCategory = oneOf(errors, 'suggestedCategory', raw.suggestedCategory, CATEGORIES);
  const suggestedSeverity = oneOf(errors, 'suggestedSeverity', raw.suggestedSeverity, SEVERITIES);
  const location = readLocation(errors, raw.location);
  const evidence = readEvidence(errors, raw.evidence);

  const consent = isRecord(raw.consent) ? raw.consent : {};
  if (
    consent.transcriptConfirmed !== true ||
    consent.locationConfirmed !== true ||
    consent.submitConfirmed !== true
  ) {
    errors.consent = 'Confirm the transcript, the location and the submission.';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      clientRequestId,
      interfaceLanguage,
      recognitionLocale,
      detectedLanguage: cleanText(raw.detectedLanguage).slice(0, 35) || null,
      inputMethod,
      originalTranscript,
      confirmedTranscript,
      description,
      category,
      severity,
      suggestedCategory,
      suggestedSeverity,
      location,
      evidence,
      consent: { transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true },
    },
  };
}
