/**
 * Whole-word phrase matching and narrowly scoped negation for the keyword rules.
 * Nothing here matches part of a word: a term must equal complete words, except
 * for the listed Bengali case endings.
 */
import {
  ALL_CLEAR_COPULAS,
  ALL_CLEAR_ENDINGS,
  ALL_CLEAR_WORDS,
  BENGALI_SUFFIXES,
  CLAUSE_BREAK_WORDS,
  NEGATION_FILLERS,
  NEGATORS_AFTER,
  NEGATORS_BEFORE,
  NEGATION_TAIL_WORDS,
  JOINING_WORDS,
  RESOLVED_BLOCKERS,
  RESOLVED_PHRASES,
  RULED_OUT_AFTER,
  RULED_OUT_BEFORE,
  SERVICE_WORDS,
  UNRESOLVED_WORDS,
} from './lexicon.ts';

/** Lower-cases, removes nukta marks ("सड़क" = "सडक") and expands "isn't". */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[़়]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/n['’]t(?![\p{L}\p{M}])/gu, ' not');
}

const words = (text: string): string[] => text.match(/[\p{L}\p{M}\p{N}‌‍]+/gu) ?? [];

const wordSet = (list: string[]) => new Set(list.map(normalise));

const breakWords = wordSet(CLAUSE_BREAK_WORDS);
const suffixes = wordSet(BENGALI_SUFFIXES);
const negatorsBefore = wordSet(NEGATORS_BEFORE);
const negatorsAfter = wordSet(NEGATORS_AFTER);
const fillers = wordSet(NEGATION_FILLERS);
const tailWords = wordSet(NEGATION_TAIL_WORDS);
const serviceWords = wordSet(SERVICE_WORDS);
const clearWords = wordSet(ALL_CLEAR_WORDS);
const clearCopulas = wordSet(ALL_CLEAR_COPULAS);
const clearEndings = wordSet(ALL_CLEAR_ENDINGS);
const unresolvedWords = wordSet(UNRESOLVED_WORDS);

/**
 * Splits text into clauses of words. Negation never crosses a clause, so
 * punctuation and words such as "but" end its reach.
 */
export function toClauses(text: string): string[][] {
  const clauses: string[][] = [];
  for (const part of normalise(text).split(/[,.;:!?()।॥\n]+/)) {
    let clause: string[] = [];
    for (const word of words(part)) {
      if (breakWords.has(word)) {
        clauses.push(clause);
        clause = [];
      } else clause.push(word);
    }
    clauses.push(clause);
  }
  return clauses.filter((clause) => clause.length > 0);
}

function sameWord(word: string, term: string, mayInflect: boolean): boolean {
  if (word === term) return true;
  // Bengali attaches case endings to the noun: রাস্তা → রাস্তায়, রাস্তার.
  return (
    mayInflect &&
    /[ঀ-৿]/.test(term) &&
    word.startsWith(term) &&
    suffixes.has(word.slice(term.length))
  );
}

export interface Span {
  clause: number;
  /** First and last word of the match, inclusive. */
  start: number;
  end: number;
}

/** Every place the complete term occurs. Only its last word may be inflected. */
export function findTerm(clauses: string[][], term: string): Span[] {
  const parts = words(normalise(term));
  const spans: Span[] = [];
  clauses.forEach((clause, index) => {
    for (let start = 0; start + parts.length <= clause.length; start += 1) {
      const found = parts.every((part, offset) =>
        sameWord(clause[start + offset]!, part, offset === parts.length - 1),
      );
      if (found) spans.push({ clause: index, start, end: start + parts.length - 1 });
    }
  });
  return spans;
}

/** "no pothole", "not at all dangerous": a negator, then only filler words. */
function negatedBefore(clause: string[], start: number): boolean {
  let index = start - 1;
  while (index >= 0 && fillers.has(clause[index]!)) index -= 1;
  return index >= 0 && negatorsBefore.has(clause[index]!);
}

/**
 * "गड्ढा नहीं है", "বিপদ নেই": the negator follows and ends the statement.
 * "कचरा नहीं उठाया" (not collected) is still a complaint.
 */
function negatedAfter(clause: string[], end: number): boolean {
  let index = end + 1;
  while (fillers.has(clause[index] ?? '')) index += 1;
  if (!negatorsAfter.has(clause[index] ?? '')) return false;
  return clause.slice(index + 1).every((word) => tailWords.has(word));
}

/**
 * True when the text says this problem is absent. Only meaningful for problem
 * words: "no street light" or "no water" report a missing service.
 */
export function isNegated(clauses: string[][], span: Span): boolean {
  const clause = clauses[span.clause]!;
  // "no garbage collection" and "no leak repair" are complaints.
  if (serviceWords.has(clause[span.end + 1] ?? '')) return false;
  // So is "no garbage has been collected".
  if (clause.slice(span.end + 1).some((word) => unresolvedWords.has(word))) return false;
  return negatedBefore(clause, span.start) || negatedAfter(clause, span.end);
}

/** "the road is fine" / "सड़क ठीक है", but not "सड़क ठीक करो" (fix the road). */
export function isAllClear(clauses: string[][], span: Span): boolean {
  const clause = clauses[span.clause]!;
  let index = span.end + 1;
  while (clearCopulas.has(clause[index] ?? '')) index += 1;
  if (!clearWords.has(clause[index] ?? '')) return false;
  return clause.slice(index + 1).every((word) => clearEndings.has(word));
}

const joining = wordSet(JOINING_WORDS);

/** The words of the same statement as `span`: its clause, cut at "and" and the like. */
function statement(clause: string[], span: Span): { from: number; to: number } {
  let from = span.start;
  while (from > 0 && !joining.has(clause[from - 1]!)) from -= 1;
  let to = span.end;
  while (to < clause.length - 1 && !joining.has(clause[to + 1]!)) to += 1;
  return { from, to };
}

/** How far after a mention its "working" or "dealt with" words may begin. */
const RESOLVED_REACH = 4;

/** "the drain has been cleared", "স্ট্রিট লাইট কাজ করছে": reported as working or dealt with. */
export function isResolved(clauses: string[][], span: Span): boolean {
  const clause = clauses[span.clause]!;
  const { from, to } = statement(clause, span);
  const part = [clause.slice(from, to + 1)];
  if (RESOLVED_BLOCKERS.some((term) => findTerm(part, term).length > 0)) return false;
  return RESOLVED_PHRASES.some((phrase) =>
    findTerm(part, phrase).some((found) => {
      const start = found.start + from;
      return start >= span.start && start <= span.end + RESOLVED_REACH;
    }),
  );
}

/** "not the drain", "नाली की नहीं", "নর্দমার নয়": named only to be ruled out. */
export function isRuledOut(clauses: string[][], span: Span): boolean {
  const clause = clauses[span.clause]!;
  const before = clause.slice(Math.max(0, span.start - 2), span.start).join(' ');
  if (RULED_OUT_BEFORE.some((phrase) => before === normalise(phrase))) return true;
  const after = clause.slice(span.end + 1).join(' ');
  return RULED_OUT_AFTER.some((phrase) => after === normalise(phrase));
}

export const overlaps = (a: Span, b: Span) =>
  a.clause === b.clause && a.start <= b.end && b.start <= a.end;

/** True when `next` follows `previous` joined only by "or" / "nor". */
export function joinedByOr(clauses: string[][], previous: Span, next: Span): boolean {
  if (previous.clause !== next.clause || next.start <= previous.end) return false;
  const between = clauses[next.clause]!.slice(previous.end + 1, next.start);
  return (
    between.length > 0 &&
    between.some((word) => word === 'or' || word === 'nor') &&
    between.every((word) => word === 'or' || word === 'nor' || fillers.has(word))
  );
}
