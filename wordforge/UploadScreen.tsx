"use client";

import { useRef, useState } from "react";

interface Props {
  onFileSelected: (file: File) => void;
}

export default function UploadScreen({ onFileSelected }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "epub" && ext !== "pdf") {
      alert("Please choose an .epub or .pdf file.");
      return;
    }
    onFileSelected(file);
  };

  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-6">
      <h1 className="text-2xl font-bold text-neutral-100">WordForge</h1>
      <p className="text-neutral-400 max-w-md">
        Upload an EPUB or PDF. Words outside the 1000 most common English words will be highlighted —
        right-click any word to add it to Anki as a cloze card, or mark it as known.
      </p>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`w-full max-w-md rounded-xl border-2 border-dashed p-10 cursor-pointer transition-colors ${
          dragOver ? "border-blue-400 bg-blue-950/20" : "border-neutral-700 hover:border-neutral-500"
        }`}
      >
        <p className="text-neutral-300">Drop a book here, or click to browse</p>
        <p className="text-xs text-neutral-500 mt-1">.epub or .pdf</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".epub,.pdf"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}
