/**
 * Takes the spreadsheet's cross-references out of a listing's public Notes, e.g.
 * "Cross-reference: In-home Help tab for full detail; summary row here for disability audience."
 * Strict on purpose: only these shapes change, and anything else is left for a person to rewrite.
 */
// Text inside parentheses with no full stop, e.g. "(ACC Rides)".
const P = String.raw`(?:\([^().]*\))`;
const NAMES = String.raw`[^.;:()]*(?:${P}[^.;:()]*)*`;
const WHERE = String.raw`\b(?:tabs?|categor(?:y|ies)|rows?)\b`;

/** The last sentence: "Cross-reference: Transportation tab (ACC Rides), Employment tab (SCSEP)." */
const TRAILING = new RegExp(
  String.raw`(?:^|(?<=[.;!?)]))\s*cross-ref(?:erence)?s?:?\s+${NAMES}${WHERE}${NAMES}(?:;\s*summary row${NAMES})?\.?\s*$`,
  'i',
);
/** A lead-in before real information: "Cross-ref Crisis Help Lines tab: 24/7 access line ..." */
const LEADING = new RegExp(
  String.raw`(?:^|(?<=[.;]\s))cross-ref(?:erence)?:?\s+[^.;:()]*${WHERE}:\s*`,
  'i',
);
/** "(cross-reference Childcare tab)", "(see Housing tab)" */
const PAREN = new RegExp(String.raw`\s*\((?:see|cross-ref\w*)\s[^().]*${WHERE}[^().]*\)`, 'gi');

export function cleanNotes(notes: string): string {
  return notes
    .replace(TRAILING, '')
    .replace(LEADING, '')
    .replace(PAREN, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Signs a note still has text written for staff, for the review list. */
export const STILL_INTERNAL =
  /\b(tabs?|rows?|cross-ref\w*|per spec|database policy|source file|before referring|before publication|GuideStar|Tax ID|EIN\b|could not be confirmed|re-?confirmed|CAUTION)\b/i;
