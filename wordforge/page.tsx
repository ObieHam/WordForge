"use client";

import { useEffect, useState } from "react";
import UploadScreen from "@/components/UploadScreen";
import EpubReader from "@/components/EpubReader";
import PdfReader from "@/components/PdfReader";
import SettingsPanel from "@/components/SettingsPanel";
import WordContextMenu from "@/components/WordContextMenu";
import { WordContextInfo } from "@/lib/wordEvents";
import {
  getAddedLemmas,
  getKnownLemmas,
  getSettings,
  markAdded,
  markKnown,
  saveSettings,
  Settings,
} from "@/lib/storage";
import { addClozeNote } from "@/lib/anki";
import { emitLemmaAdded, emitLemmaKnown } from "@/lib/bus";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<"epub" | "pdf" | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<Settings>(getSettings());
  const [knownLemmas, setKnownLemmas] = useState<Set<string>>(new Set());
  const [addedLemmas, setAddedLemmas] = useState<Set<string>>(new Set());
  const [menuInfo, setMenuInfo] = useState<WordContextInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    // localStorage isn't available during SSR, so the known/added word sets
    // must be hydrated client-side after mount rather than during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKnownLemmas(getKnownLemmas());
    setAddedLemmas(getAddedLemmas());
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const handleFileSelected = (f: File) => {
    const ext = f.name.split(".").pop()?.toLowerCase();
    setFile(f);
    setKind(ext === "pdf" ? "pdf" : "epub");
  };

  const handleSettingsChange = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  const handleMarkKnown = (lemma: string) => {
    markKnown(lemma);
    setKnownLemmas((prev) => new Set(prev).add(lemma));
    emitLemmaKnown(lemma);
    setToast(`Marked "${lemma}" as known`);
  };

  const handleAddToAnki = async (info: WordContextInfo) => {
    await addClozeNote(settings, info.surface, info.sentence, file?.name);
    markAdded(info.lemma);
    setAddedLemmas((prev) => new Set(prev).add(info.lemma));
    emitLemmaAdded(info.lemma);
    setToast(`Added "${info.surface}" to ${settings.deckName}`);
  };

  return (
    <div className="h-screen w-screen bg-neutral-950 flex flex-col overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2 border-b border-neutral-800">
        <div className="flex items-center gap-3">
          <span className="font-bold text-neutral-100">WordForge</span>
          {file && (
            <button
              onClick={() => {
                setFile(null);
                setKind(null);
              }}
              className="text-xs px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
            >
              Upload a different book
            </button>
          )}
        </div>
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="text-xs px-3 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
        >
          {showSettings ? "Close settings" : "Anki settings"}
        </button>
      </header>

      <div className="flex flex-1 min-h-0">
        <main className="flex-1 min-w-0">
          {!file && <UploadScreen onFileSelected={handleFileSelected} />}
          {file && kind === "epub" && (
            <EpubReader
              file={file}
              knownLemmas={knownLemmas}
              addedLemmas={addedLemmas}
              onWordContextMenu={setMenuInfo}
            />
          )}
          {file && kind === "pdf" && (
            <PdfReader
              file={file}
              knownLemmas={knownLemmas}
              addedLemmas={addedLemmas}
              onWordContextMenu={setMenuInfo}
            />
          )}
        </main>

        {showSettings && (
          <aside className="w-80 border-l border-neutral-800 p-3 overflow-y-auto">
            <SettingsPanel settings={settings} onChange={handleSettingsChange} />
          </aside>
        )}
      </div>

      {menuInfo && (
        <WordContextMenu
          info={menuInfo}
          deckName={settings.deckName}
          onAddToAnki={() => handleAddToAnki(menuInfo)}
          onMarkKnown={() => handleMarkKnown(menuInfo.lemma)}
          onClose={() => setMenuInfo(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-neutral-800 text-neutral-100 text-sm px-4 py-2 rounded-lg shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
