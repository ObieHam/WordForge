"use client";

import { useEffect, useRef, useState } from "react";
import { WordContextInfo } from "@/lib/wordEvents";

interface Props {
  info: WordContextInfo;
  deckName: string;
  onAddToAnki: () => Promise<void>;
  onMarkKnown: () => void;
  onClose: () => void;
}

export default function WordContextMenu({ info, deckName, onAddToAnki, onMarkKnown, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"idle" | "adding" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  const handleAdd = async () => {
    setStatus("adding");
    try {
      await onAddToAnki();
      setStatus("done");
      setTimeout(onClose, 700);
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Failed to reach Anki");
    }
  };

  // Keep menu on-screen
  const style: React.CSSProperties = {
    position: "fixed",
    left: Math.min(info.x, window.innerWidth - 260),
    top: Math.min(info.y, window.innerHeight - 180),
    zIndex: 1000,
  };

  return (
    <div
      ref={ref}
      style={style}
      className="w-64 rounded-lg border border-neutral-700 bg-neutral-900 text-neutral-100 shadow-xl overflow-hidden text-sm"
    >
      <div className="px-3 py-2 border-b border-neutral-700">
        <div className="font-semibold truncate">{info.surface}</div>
        {info.lemma !== info.surface.toLowerCase() && (
          <div className="text-xs text-neutral-400">lemma: {info.lemma}</div>
        )}
      </div>

      <button
        onClick={handleAdd}
        disabled={status === "adding" || status === "done" || !deckName}
        className="w-full text-left px-3 py-2 hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {status === "adding" && "Adding…"}
        {status === "done" && "✓ Added to Anki"}
        {status === "idle" && `Add to Anki (${deckName || "no deck selected"})`}
        {status === "error" && "Add to Anki"}
      </button>

      {status === "error" && (
        <div className="px-3 py-1 text-xs text-red-400 border-b border-neutral-700">{errorMsg}</div>
      )}

      <button
        onClick={() => {
          onMarkKnown();
          onClose();
        }}
        className="w-full text-left px-3 py-2 hover:bg-neutral-800 border-t border-neutral-700"
      >
        I already know this word
      </button>
    </div>
  );
}
