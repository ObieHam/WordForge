import { getSentenceForSpan } from "./domUtils";

export interface WordContextInfo {
  x: number;
  y: number;
  surface: string;
  lemma: string;
  sentence: string;
}

/**
 * Attaches a contextmenu (right-click) listener to `root` that fires
 * `onContextMenu` with word + sentence details whenever a .wf-word span is
 * right-clicked. If the root lives inside an iframe (e.g. epub.js content),
 * pass `iframeEl` so screen coordinates are translated into the parent
 * window's coordinate space.
 */
export function bindWordContextMenu(
  root: Document | HTMLElement,
  iframeEl: HTMLIFrameElement | null,
  onContextMenu: (info: WordContextInfo) => void
): () => void {
  const handler = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const span = target.closest<HTMLElement>(".wf-word");
    if (!span) return;
    e.preventDefault();

    let x = e.clientX;
    let y = e.clientY;
    if (iframeEl) {
      const rect = iframeEl.getBoundingClientRect();
      x += rect.left;
      y += rect.top;
    }

    const sentence = getSentenceForSpan(span);
    onContextMenu({
      x,
      y,
      surface: span.dataset.surface || span.textContent || "",
      lemma: span.dataset.lemma || (span.textContent || "").toLowerCase(),
      sentence,
    });
  };

  root.addEventListener("contextmenu", handler as EventListener);
  return () => root.removeEventListener("contextmenu", handler as EventListener);
}
