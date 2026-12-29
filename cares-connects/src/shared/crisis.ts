/**
 * Crisis wording, shared by the chat and the site search. Kept broad on purpose: a false alarm
 * shows a phone number; a miss is worse.
 */

/** Someone may be hurting themselves or thinking about it. */
export const SELF_HARM_PATTERNS = [
  /\bkill(ing)? (my ?self|myself)\b/,
  /\bsuicid/,
  /\bend (my|it) (life|all)\b/,
  /\bending it all\b/,
  /\bwant(ed)? to die\b/,
  /\b(dont|do not) want to (live|be alive)\b/,
  /\bhurt(ing)? (my ?self|myself)\b/,
  /\bself[- ]?harm/,
  /\bcut(ting)? myself\b/,
  /\boverdos/,
  /\bunalive\b/,
  // Common misspellings of "suicide" and "suicidal".
  /\bsu(cid|sid|isid|icd|cicid|acid)/,
  // Spanish (accents already removed).
  /\b(quiero|quisiera|deseo) (morir|morirme|matarme|suicidarme)\b/,
  /\bme (quiero|voy a) (matar|morir|suicidar)\b/,
  /\bquitarme la vida\b/,
  /\bno quiero (vivir|seguir viviendo)\b(?! (en|con|aqui|alli))/,
  /\b(hacerme|me hago) dano\b/,
];

/** Someone may be in danger from another person. */
export const VIOLENCE_PATTERNS = [
  /\bnot safe\b/,
  /\bin danger\b/,
  /\b(going to|gonna|will) (kill|hurt) me\b/,
  /\b(hits|hit|beats|beat|chok\w*) me\b/,
  /\brap(e|ed)\b/,
  /\babus(e|es|ing|ed) me\b/,
  /\bthreaten\w* (to )?(kill|hurt)\b/,
  // Spanish (accents already removed).
  /\bme (pega|pego|golpea|golpeo|maltrata|violo|violaron|amenaza)\b/,
  /\b(me quiere|me va a) (matar|pegar|golpear)\b/,
  /\btengo miedo (de|a) mi (esposo|marido|pareja|novio|ex)\b/,
];

export type CrisisKind = 'self-harm' | 'violence';

/** Which kind of crisis the words suggest, if any. Self-harm wins when both match. */
export function crisisKind(text: string): CrisisKind | null {
  const t = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f’']/g, '')
    .toLowerCase();
  if (SELF_HARM_PATTERNS.some((p) => p.test(t))) return 'self-harm';
  if (VIOLENCE_PATTERNS.some((p) => p.test(t))) return 'violence';
  return null;
}
