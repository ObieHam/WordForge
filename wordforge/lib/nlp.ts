import winkNLP from "wink-nlp";
import model from "wink-eng-lite-web-model";

// wink-nlp's TS typings tie `its`/`as` helper functions to the exact model
// generic, which turns brittle across model packages — `any` here is safe
// because every call site below only uses the documented string-returning
// helpers (its.lemma, its.detail) and immediately types the JS result itself.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let nlp: any = null;

function getNLP() {
  if (!nlp) {
    nlp = winkNLP(model);
  }
  return nlp;
}

/** Lemmatize a single word (lowercased). Falls back to the lowercased word itself. */
export function lemmatize(word: string): string {
  const clean = word.toLowerCase();
  if (!/^[a-z']+$/.test(clean)) return clean;
  const wnlp = getNLP();
  const its = wnlp.its;
  const doc = wnlp.readDoc(clean);
  const lemma = doc.tokens().out(its.lemma)[0];
  return (lemma || clean).toLowerCase();
}

/** Cache lemma lookups so repeated words in a book aren't re-processed by the model. */
const lemmaCache = new Map<string, string>();
export function lemmatizeCached(word: string): string {
  const key = word.toLowerCase();
  let cached = lemmaCache.get(key);
  if (cached === undefined) {
    cached = lemmatize(key);
    lemmaCache.set(key, cached);
  }
  return cached;
}

/**
 * Given a block of plain text and a character offset within it (the position
 * of a clicked word), return the full sentence containing that offset.
 * Used to build the "sentence" side of a cloze card.
 */
export function sentenceContaining(text: string, offset: number): string {
  const wnlp = getNLP();
  const its = wnlp.its;
  const doc = wnlp.readDoc(text);
  const sentences = doc.sentences();
  let runningLength = 0;
  const all = sentences.out(its.detail) as { value: string }[];
  for (const s of all) {
    const start = text.indexOf(s.value, Math.max(0, runningLength - 5));
    const end = start + s.value.length;
    if (start !== -1 && offset >= start && offset <= end) {
      return s.value.trim();
    }
    runningLength = end;
  }
  return text.trim();
}
