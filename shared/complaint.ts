/** Domain types and constants shared by the app and the server. */
import type { Attachment } from './attachment.ts';

export const CATEGORIES = ['roads', 'garbage', 'streetlights', 'water', 'drainage', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export const SEVERITIES = ['low', 'medium', 'high'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const LANGUAGES = ['en', 'hi', 'bn'] as const;
export type Language = (typeof LANGUAGES)[number];

export const SPEECH_LOCALES = { en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN' } as const;
export type SpeechLocale = (typeof SPEECH_LOCALES)[Language];

/** How the transcript came to exist. Stored with every ticket so nothing is misrepresented. */
export const INPUT_METHODS = ['speech', 'typed', 'sample'] as const;
export type InputMethod = (typeof INPUT_METHODS)[number];

/** The prototype only records complaints; no authority ever receives them. */
export type TicketStatus = 'recorded';

/**
 * Generic department suggestions. They are deliberately not tied to any named
 * municipal body, because the prototype has no integration with one.
 */
export const DEPARTMENTS: Record<Category, string | null> = {
  roads: 'Roads / public works',
  garbage: 'Sanitation / solid waste management',
  streetlights: 'Street lighting / electrical',
  water: 'Water supply',
  drainage: 'Drainage / sewerage',
  other: null,
};

export const LIMITS = {
  transcriptMin: 5,
  transcriptMax: 2000,
  addressMax: 300,
  landmarkMax: 200,
  evidenceBytes: 1_500_000,
} as const;

export const EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export interface Coordinates {
  latitude: number;
  longitude: number;
  /** Radius reported by the device, in metres. Never estimated by the app. */
  accuracyMeters: number;
  capturedAt: string;
}

export interface ComplaintLocation {
  addressText: string;
  landmark: string;
  coordinates: Coordinates | null;
}

export interface Evidence {
  mimeType: EvidenceType;
  base64: string;
}

export interface ComplaintInput {
  clientRequestId: string;
  interfaceLanguage: Language;
  recognitionLocale: SpeechLocale | null;
  /** Reserved for engines that report it. Browser speech recognition does not. */
  detectedLanguage: string | null;
  inputMethod: InputMethod;
  originalTranscript: string | null;
  confirmedTranscript: string;
  description: string;
  category: Category;
  severity: Severity;
  suggestedCategory: Category;
  suggestedSeverity: Severity;
  location: ComplaintLocation;
  evidence: Evidence | null;
  consent: {
    transcriptConfirmed: true;
    locationConfirmed: true;
    submitConfirmed: true;
  };
}

export interface Complaint extends Omit<ComplaintInput, 'clientRequestId' | 'evidence' | 'consent'> {
  ticketId: string;
  createdAt: string;
  status: TicketStatus;
  department: string | null;
  hasEvidence: boolean;
  /** Photos saved on a phone. The web server keeps its single photo behind its own address. */
  photos?: Attachment[];
}

export interface ComplaintPage {
  items: Complaint[];
  nextCursor: string | null;
}
