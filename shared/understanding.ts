/**
 * Deterministic, offline complaint understanding. This is keyword matching, not
 * a language model: it only suggests, explains which words it matched, and never
 * rewrites what the citizen said.
 */
import { CATEGORIES, DEPARTMENTS, LIMITS } from './complaint.ts';
import type { Category, Severity } from './complaint.ts';
import {
  CATEGORY_TERMS,
  CLAUSE_BREAK_WORDS,
  ELECTRICITY_TERMS,
  HAZARD_EXCEPTIONS,
  HIGH_SEVERITY_TERMS,
  LANDMARK_POSTPOSITIONS,
  LANDMARK_STOPWORDS,
  LOW_SEVERITY_TERMS,
  RELAPSE_WORDS,
} from './lexicon.ts';
import {
  findTerm,
  isAllClear,
  isNegated,
  isResolved,
  isRuledOut,
  joinedByOr,
  normalise,
  overlaps,
  toClauses,
} from './matching.ts';
import type { Span } from './matching.ts';

export interface Suggestion {
  category: Category;
  categoryMatches: string[];
  alternatives: Category[];
  /** True when two or more categories fit equally well, so none is chosen. */
  ambiguous: boolean;
  severity: Severity;
  severityMatches: string[];
  landmark: string;
  department: string | null;
  method: 'keyword-rules-v2';
}

export type Script = 'latin' | 'devanagari' | 'bengali' | 'mixed' | 'unknown';

interface Match {
  term: string;
  /** A category with its weight, or a severity level. */
  group: Category | 'high' | 'low';
  weight: number;
  problem: boolean;
  spans: Span[];
}

function findAll(clauses: string[][]): Match[] {
  const matches: Match[] = [];
  const add = (group: Match['group'], weight: number, problem: boolean, terms: string[]) => {
    for (const term of terms) {
      const spans = findTerm(clauses, term);
      if (spans.length) matches.push({ term, group, weight, problem, spans });
    }
  };
  for (const [category, groups] of Object.entries(CATEGORY_TERMS)) {
    for (const { weight, problem = false, terms } of groups) {
      add(category as Category, weight, problem, terms);
    }
  }
  add('high', 0, true, HIGH_SEVERITY_TERMS);
  add('low', 0, false, LOW_SEVERITY_TERMS);
  return matches;
}

/**
 * "repaired but broken again", "working but it keeps going off": the words after "again", or after
 * a "but" that names nothing of its own, point back to the thing said to be fine.
 */
function returns(transcript: string): boolean {
  const words = normalise(transcript).match(/[\p{L}\p{M}\p{N}\u200c\u200d]+/gu) ?? [];
  if (RELAPSE_WORDS.some((word) => findTerm([words], word).length > 0)) return true;
  const contrast = new Set(CLAUSE_BREAK_WORDS.map(normalise));
  const turn = words.findIndex((word) => contrast.has(word));
  if (turn < 0) return false;
  const rest = [words.slice(turn + 1)];
  return !findAll(rest).some((match) => match.group !== 'high' && match.group !== 'low');
}

/**
 * Keeps only mentions that report something: drops hazards that are really place
 * names, problems the citizen says are absent, and things they say are fine.
 */
function reportedMatches(clauses: string[][], transcript: string): Match[] {
  const matches = findAll(clauses);
  const places = HAZARD_EXCEPTIONS.flatMap((term) => findTerm(clauses, term));
  const problems = matches
    .filter((match) => match.problem)
    .flatMap((match) => match.spans)
    .sort((a, b) => a.clause - b.clause || a.start - b.start);

  const absent: Span[] = [];
  for (const span of problems) {
    const chained = absent.some((previous) => joinedByOr(clauses, previous, span));
    if (chained || isNegated(clauses, span)) absent.push(span);
  }
  const fine = matches
    .filter((match) => !match.problem && match.group !== 'low')
    .flatMap((match) => match.spans)
    .filter((span) => !returns(transcript) && isAllClear(clauses, span));
  const open = returns(transcript);
  const settled = matches
    .flatMap((match) => match.spans)
    .filter((span) => (!open && isResolved(clauses, span)) || isRuledOut(clauses, span));
  const ignored = [...absent, ...fine, ...settled];

  return matches
    .map((match) => ({
      ...match,
      spans: match.spans.filter(
        (span) =>
          !ignored.some((other) => overlaps(span, other)) &&
          !(match.group === 'high' && places.some((place) => overlaps(span, place))),
      ),
    }))
    .filter((match) => match.spans.length > 0);
}

function suggestCategory(matches: Match[]) {
  const ranked = (Object.keys(CATEGORY_TERMS) as Category[])
    .map((category) => {
      const found = matches.filter((match) => match.group === category);
      return {
        category,
        score: found.reduce((sum, match) => sum + match.weight, 0),
        terms: found.map((match) => match.term),
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const tied = ranked.filter((entry) => entry.score === ranked[0]?.score);
  // An equal score means the words do not say which problem is meant.
  if (tied.length > 1) {
    return {
      category: 'other' as Category,
      categoryMatches: tied.flatMap((entry) => entry.terms),
      alternatives: tied.map((entry) => entry.category),
      ambiguous: true,
    };
  }
  return {
    category: ranked[0]?.category ?? ('other' as Category),
    categoryMatches: ranked[0]?.terms ?? [],
    alternatives: ranked.slice(1, 3).map((entry) => entry.category),
    ambiguous: false,
  };
}

function suggestSeverity(matches: Match[]): { severity: Severity; severityMatches: string[] } {
  for (const severity of ['high', 'low'] as const) {
    const found = matches.filter((match) => match.group === severity).map((match) => match.term);
    if (found.length > 0) return { severity, severityMatches: found };
  }
  return { severity: 'medium', severityMatches: [] };
}

const ENGLISH_LANDMARK =
  /\b(?:near|opposite|opp\.|behind|beside|next to|in front of|outside)\s+.+?(?=$|\s+(?:there|and|is|are|has|have|where|which|since|for)\b)/i;

function postpositionLandmark(clause: string): string {
  const words = clause.split(/\s+/).filter(Boolean);
  const plain = words.map(normalise);
  const stop = new Set(LANDMARK_STOPWORDS.map(normalise));

  for (const phrase of LANDMARK_POSTPOSITIONS) {
    const parts = normalise(phrase).split(' ');
    for (let start = 1; start + parts.length <= plain.length; start += 1) {
      if (!parts.every((part, offset) => plain[start + offset] === part)) continue;
      let first = start;
      while (first > 0 && start - first < 4 && !stop.has(plain[first - 1]!)) first -= 1;
      if (first < start) return words.slice(first, start + parts.length).join(' ');
    }
  }
  return '';
}

/** Returns an exact fragment of the transcript that looks like a landmark, or ''. */
export function extractLandmark(transcript: string): string {
  const clauses = transcript.split(/[,.;!?।\n]+(?:\s|$)/).map((clause) => clause.trim());
  for (const clause of clauses) {
    const found = clause.match(ENGLISH_LANDMARK)?.[0] ?? postpositionLandmark(clause);
    if (found) return found.slice(0, LIMITS.landmarkMax);
  }
  return '';
}

export function detectScript(text: string): Script {
  const counts = {
    latin: text.match(/[A-Za-z]/g)?.length ?? 0,
    devanagari: text.match(/[ऀ-ॿ]/g)?.length ?? 0,
    bengali: text.match(/[ঀ-৿]/g)?.length ?? 0,
  };
  const total = counts.latin + counts.devanagari + counts.bengali;
  if (total === 0) return 'unknown';
  const [script, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]!;
  return count / total >= 0.8 ? (script as Script) : 'mixed';
}

export function understandComplaint(transcript: string): Suggestion {
  const matches = reportedMatches(toClauses(transcript), transcript);
  const clauses = toClauses(transcript);
  const electrical = ELECTRICITY_TERMS.some((term) => findTerm(clauses, term).length > 0);
  // Only a weak word ("road", "water") besides an electricity fault: say "other".
  const strong = matches.some((match) => match.weight >= 3);
  const category = suggestCategory(
    electrical && !strong ? matches.filter((match) => match.weight === 0) : matches,
  );
  return {
    ...category,
    ...suggestSeverity(matches),
    landmark: extractLandmark(transcript),
    department: DEPARTMENTS[category.category],
    method: 'keyword-rules-v2',
  };
}

export const isCategory = (value: unknown): value is Category =>
  CATEGORIES.includes(value as Category);
