import { sentenceContaining } from "./nlp";

const BLOCK_TAGS = new Set([
  "P",
  "LI",
  "BLOCKQUOTE",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "TD",
  "DIV",
]);

/** Walk up from a word span to the nearest paragraph-like ancestor (or PDF text layer). */
export function findBlockAncestor(el: HTMLElement): HTMLElement {
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    if (node.classList.contains("textLayer")) return node;
    if (BLOCK_TAGS.has(node.tagName)) return node;
    node = node.parentElement;
  }
  return el.parentElement || el;
}

/** Get the full sentence containing a given word span, using the enclosing block for context. */
export function getSentenceForSpan(span: HTMLElement): string {
  const block = findBlockAncestor(span);
  const doc = span.ownerDocument;
  const range = doc.createRange();
  range.selectNodeContents(block);
  range.setEndBefore(span);
  const offset = range.toString().length;
  const fullText = (block.textContent || "").replace(/\s+/g, " ");
  const normalizedOffset = Math.min(offset, fullText.length);
  return sentenceContaining(fullText, normalizedOffset);
}
