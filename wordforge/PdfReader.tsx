"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { highlightPdfTextLayerSpan, HighlightOptions } from "@/lib/wordWrap";
import { bindWordContextMenu, WordContextInfo } from "@/lib/wordEvents";
import { onLemmaAdded, onLemmaKnown } from "@/lib/bus";

interface Props {
  file: File;
  knownLemmas: Set<string>;
  addedLemmas: Set<string>;
  onWordContextMenu: (info: WordContextInfo) => void;
}

export default function PdfReader({ file, knownLemmas, addedLemmas, onWordContextMenu }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const optsRef = useRef<HighlightOptions>({ knownLemmas, addedLemmas });
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const unbindRef = useRef<(() => void) | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    optsRef.current = { knownLemmas, addedLemmas };
  }, [knownLemmas, addedLemmas]);

  // Load the document once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url
      ).toString();

      const buf = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: buf });
      const doc = await loadingTask.promise;
      if (cancelled) return;
      pdfRef.current = doc;
      setNumPages(doc.numPages);
      setPageNum(1);
    })();
    return () => {
      cancelled = true;
      pdfRef.current?.loadingTask.destroy();
    };
  }, [file]);

  const renderPage = useCallback(async () => {
    const pdf = pdfRef.current;
    const canvas = canvasRef.current;
    const textLayerDiv = textLayerRef.current;
    if (!pdf || !canvas || !textLayerDiv) return;
    setLoading(true);

    const pdfjsLib = await import("pdfjs-dist");
    const page = await pdf.getPage(pageNum);
    const containerWidth = pageContainerRef.current?.clientWidth || 800;
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, containerWidth / baseViewport.width);
    const viewport = page.getViewport({ scale });

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (renderTaskRef.current) renderTaskRef.current.cancel();
    const task = page.render({ canvasContext: ctx, viewport, canvas });
    renderTaskRef.current = task;
    await task.promise.catch(() => {});

    // Text layer
    textLayerDiv.innerHTML = "";
    textLayerDiv.style.width = `${viewport.width}px`;
    textLayerDiv.style.height = `${viewport.height}px`;
    unbindRef.current?.();

    const textContent = await page.getTextContent();
    const layer = new pdfjsLib.TextLayer({
      textContentSource: textContent,
      container: textLayerDiv,
      viewport,
    });
    await layer.render();

    layer.textDivs.forEach((span) => highlightPdfTextLayerSpan(span, optsRef.current));

    const unbind = bindWordContextMenu(textLayerDiv, null, onWordContextMenu);
    unbindRef.current = unbind;

    setLoading(false);
  }, [pageNum, onWordContextMenu]);

  useEffect(() => {
    if (numPages > 0) renderPage();
    return () => {
      unbindRef.current?.();
    };
  }, [numPages, renderPage]);

  useEffect(() => {
    const updateSpans = (lemma: string) => {
      textLayerRef.current
        ?.querySelectorAll<HTMLElement>(`.wf-word[data-lemma="${CSS.escape(lemma)}"]`)
        .forEach((el) => el.classList.remove("wf-unknown"));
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
        <span className="truncate">{file.name}</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            disabled={pageNum <= 1}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40"
          >
            ← Prev
          </button>
          <span>
            Page {pageNum} / {numPages || "…"}
          </span>
          <button
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            disabled={pageNum >= numPages}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      </div>
      <div ref={pageContainerRef} className="relative flex-1 overflow-auto flex justify-center bg-neutral-950 p-4">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-neutral-500 text-sm z-10">
            Rendering page…
          </div>
        )}
        <div className="relative" style={{ width: "fit-content", height: "fit-content" }}>
          <canvas ref={canvasRef} className="block shadow-lg" />
          <div ref={textLayerRef} className="textLayer" />
        </div>
      </div>
    </div>
  );
}
