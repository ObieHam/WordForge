"use client";

import { useEffect, useRef, useState } from "react";
import ePub, { Rendition } from "epubjs";
import { highlightElement, HighlightOptions } from "@/lib/wordWrap";
import { bindWordContextMenu, WordContextInfo } from "@/lib/wordEvents";
import { onLemmaAdded, onLemmaKnown } from "@/lib/bus";

interface Props {
  file: File;
  knownLemmas: Set<string>;
  addedLemmas: Set<string>;
  onWordContextMenu: (info: WordContextInfo) => void;
}

export default function EpubReader({ file, knownLemmas, addedLemmas, onWordContextMenu }: Props) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const optsRef = useRef<HighlightOptions>({ knownLemmas, addedLemmas });
  const activeDocsRef = useRef<Set<Document>>(new Set());
  const unbindersRef = useRef<Map<Document, () => void>>(new Map());
  const [title, setTitle] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // keep the ref current so the epub.js hook (registered once) always sees fresh sets
  useEffect(() => {
    optsRef.current = { knownLemmas, addedLemmas };
  }, [knownLemmas, addedLemmas]);

  useEffect(() => {
    let cancelled = false;
    let book: ReturnType<typeof ePub> | null = null;
    // Capture the Map/Set instances themselves (stable for the component's
    // lifetime) so the cleanup closure doesn't read `.current` at run time.
    const unbinders = unbindersRef.current;
    const activeDocs = activeDocsRef.current;

    (async () => {
      const buf = await file.arrayBuffer();
      if (cancelled || !viewerRef.current) return;

      book = ePub(buf);
      const rendition = book.renderTo(viewerRef.current, {
        width: "100%",
        height: "100%",
        flow: "scrolled-doc",
        spread: "none",
      });
      renditionRef.current = rendition;

      book.loaded.metadata.then((meta) => {
        if (!cancelled) setTitle(meta.title || file.name);
      });

      rendition.hooks.content.register((contents: { document: Document; window: Window }) => {
        const doc = contents.document;
        if (doc.body.dataset.wfBound === "1") return;
        doc.body.dataset.wfBound = "1";

        // basic readable styling inside the iframe
        const style = doc.createElement("style");
        style.textContent = `
          body { color: #e5e5e5 !important; background: transparent !important; font-size: 1.05em; line-height: 1.6; }
          .wf-word.wf-unknown { background: rgba(250, 204, 21, 0.35); border-bottom: 1px solid rgba(250,204,21,0.8); cursor: context-menu; border-radius: 2px; }
          .wf-word { cursor: context-menu; }
        `;
        doc.head.appendChild(style);

        highlightElement(doc.body, optsRef.current);
        activeDocs.add(doc);

        const iframeEl = (contents.window.frameElement as HTMLIFrameElement) || null;
        const unbind = bindWordContextMenu(doc, iframeEl, onWordContextMenu);
        unbinders.set(doc, unbind);
      });

      rendition.on("relocated", () => setLoading(false));
      await rendition.display();
      setLoading(false);
    })();

    return () => {
      cancelled = true;
      unbinders.forEach((unbind) => unbind());
      unbinders.clear();
      activeDocs.clear();
      renditionRef.current?.destroy();
      book?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // live-update highlighting when a word is marked known/added elsewhere
  useEffect(() => {
    const updateSpans = (lemma: string) => {
      activeDocsRef.current.forEach((doc) => {
        doc.querySelectorAll<HTMLElement>(`.wf-word[data-lemma="${CSS.escape(lemma)}"]`).forEach((el) => {
          el.classList.remove("wf-unknown");
        });
      });
    };
    const offKnown = onLemmaKnown(updateSpans);
    const offAdded = onLemmaAdded(updateSpans);
    return () => {
      offKnown();
      offAdded();
    };
  }, []);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-800 text-sm text-neutral-300">
        <span className="truncate">{title || file.name}</span>
        <div className="flex gap-2">
          <button
            onClick={() => renditionRef.current?.prev()}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700"
          >
            ← Prev
          </button>
          <button
            onClick={() => renditionRef.current?.next()}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700"
          >
            Next →
          </button>
        </div>
      </div>
      <div className="relative flex-1">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-neutral-500 text-sm">
            Loading book…
          </div>
        )}
        <div ref={viewerRef} className="h-full w-full" />
      </div>
    </div>
  );
}
