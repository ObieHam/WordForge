import { lemmatizeCached } from "./nlp";
import { COMMON_1000_SET } from "./wordlist";

const WORD_RE = /[A-Za-z][A-Za-z']*/g;

// EPUBs frequently embed invisible formatting characters inside words —
// soft hyphens (U+00AD) at hyphenation points, zero-width spaces (U+200B)
// as line-break hints, and stray byte-order marks (U+FEFF). None of these
// are ever meant to be visible, but left in place they break our word
// regex mid-word (e.g. "discover" containing a soft hyphen reads as "disc"
// + "over", each checked against the common-word list independently).
// Stripping them before tokenizing is safe: removing an invisible
// hyphenation hint doesn't change how the text visibly wraps.
const INVISIBLE_FORMATTING_CHARS = /[\u00AD\u200B\uFEFF]/g;

export interface HighlightOptions {
  knownLemmas: Set<string>;
  addedLemmas: Set<string>;
}

/**
 * Determine whether a lemma should be highlighted as "unknown":
 * not in the common-1000 list AND not marked known/added by the user.
 */
export function isUnknownLemma(lemma: string, opts: HighlightOptions): boolean {
  if (COMMON_1000_SET.has(lemma)) return false;
  if (opts.knownLemmas.has(lemma)) return false;
  if (opts.addedLemmas.has(lemma)) return false;
  return true;
}

/**
 * Turn a plain-text string into a DocumentFragment where every alphabetic
 * word is wrapped in a <span class="wf-word" data-lemma="..." data-surface="...">.
 * Unknown words additionally get the "wf-unknown" class for CSS highlighting.
 * Non-word characters (spaces, punctuation) are left as plain text nodes so
 * layout/whitespace is preserved exactly.
 */
export function buildHighlightFragment(
  doc: Document,
  rawText: string,
  opts: HighlightOptions
): DocumentFragment {
  const text = rawText.replace(INVISIBLE_FORMATTING_CHARS, "");
  const frag = doc.createDocumentFragment();
  let lastIndex = 0;
  WORD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WORD_RE.exec(text)) !== null) {
    const word = match[0];
    const start = match.index;
    if (start > lastIndex) {
      frag.appendChild(doc.createTextNode(text.slice(lastIndex, start)));
    }
    const lemma = lemmatizeCached(word);
    const span = doc.createElement("span");
    span.className = "wf-word";
    if (isUnknownLemma(lemma, opts)) {
      span.classList.add("wf-unknown");
    }
    span.dataset.lemma = lemma;
    span.dataset.surface = word;
    span.textContent = word;
    frag.appendChild(span);
    lastIndex = start + word.length;
  }
  if (lastIndex < text.length) {
    frag.appendChild(doc.createTextNode(text.slice(lastIndex)));
  }
  return frag;
}

/**
 * In-place variant: walks all text nodes under `root` and replaces each with
 * a highlighted fragment. Skips script/style and nodes already processed.
 */
export function highlightElement(root: HTMLElement, opts: HighlightOptions) {
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || parent.classList.contains("wf-word")) {
        return NodeFilter.FILTER_REJECT;
      }
      if (!node.textContent || !/[A-Za-z]/.test(node.textContent)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const textNodes: Text[] = [];
  let n: Node | null;
  while ((n = walker.nextNode())) {
    textNodes.push(n as Text);
  }

  for (const node of textNodes) {
    const text = node.textContent || "";
    const frag = buildHighlightFragment(doc, text, opts);
    node.parentNode?.replaceChild(frag, node);
  }
}

/**
 * Re-splits the already-rendered text inside a PDF.js text-layer span into
 * per-word sub-spans WITHOUT changing the overall character sequence, so the
 * scaleX transform pdf.js applies to the parent keeps working. Call this once
 * per text-layer span after pdf.js finishes rendering the layer.
 */
export function highlightPdfTextLayerSpan(span: HTMLElement, opts: HighlightOptions) {
  const doc = span.ownerDocument;
  const text = span.textContent || "";
  if (!/[A-Za-z]/.test(text)) return;
  const frag = buildHighlightFragment(doc, text, opts);
  span.textContent = "";
  span.appendChild(frag);
}
