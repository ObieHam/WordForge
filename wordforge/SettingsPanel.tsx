"use client";

import { useCallback, useEffect, useState } from "react";
import { Settings } from "@/lib/storage";
import { checkConnection, createDeck, listDecks } from "@/lib/anki";

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
}

export default function SettingsPanel({ settings, onChange }: Props) {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [decks, setDecks] = useState<string[]>([]);
  const [newDeckName, setNewDeckName] = useState("");
  const [checking, setChecking] = useState(false);

  const refresh = useCallback(async () => {
    setChecking(true);
    const ok = await checkConnection(settings.ankiConnectUrl);
    setConnected(ok);
    if (ok) {
      try {
        const d = await listDecks(settings.ankiConnectUrl);
        setDecks(d);
        if (!settings.deckName && d.length > 0) {
          onChange({ ...settings, deckName: d[0] });
        }
      } catch {
        setDecks([]);
      }
    }
    setChecking(false);
    // Only re-create this when the connection URL changes — settings.deckName
    // and onChange are read but shouldn't themselves trigger a re-check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.ankiConnectUrl]);

  useEffect(() => {
    // Kicks off an async AnkiConnect ping whenever the URL changes; the
    // resulting setState calls happen inside the async continuation, not
    // synchronously in the effect body, which is the intended pattern here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  const handleCreateDeck = async () => {
    if (!newDeckName.trim()) return;
    await createDeck(settings.ankiConnectUrl, newDeckName.trim());
    setNewDeckName("");
    refresh();
  };

  return (
    <div className="rounded-lg border border-neutral-700 bg-neutral-900 p-4 text-sm text-neutral-100 space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-semibold">Anki connection</span>
        <button
          onClick={refresh}
          disabled={checking}
          className="text-xs px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700"
        >
          {checking ? "Checking…" : "Refresh"}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <span
          className={`inline-block w-2 h-2 rounded-full ${
            connected === null ? "bg-neutral-500" : connected ? "bg-green-500" : "bg-red-500"
          }`}
        />
        <span className="text-neutral-300">
          {connected === null && "Checking…"}
          {connected === true && "Connected to AnkiConnect"}
          {connected === false && "Not connected — is Anki open with AnkiConnect installed?"}
        </span>
      </div>

      {connected === false && (
        <p className="text-xs text-neutral-400">
          Make sure Anki is running and this site&apos;s URL is added to AnkiConnect&apos;s{" "}
          <code className="bg-neutral-800 px-1 rounded">webCorsOriginList</code> config (Anki → Tools →
          Add-ons → AnkiConnect → Config).
        </p>
      )}

      <div>
        <label className="block text-xs text-neutral-400 mb-1">AnkiConnect URL</label>
        <input
          className="w-full rounded bg-neutral-800 px-2 py-1 border border-neutral-700"
          value={settings.ankiConnectUrl}
          onChange={(e) => onChange({ ...settings, ankiConnectUrl: e.target.value })}
        />
        <p className="text-xs text-neutral-500 mt-1">
          This app defaults to port <code className="bg-neutral-800 px-1 rounded">5050</code>.
          AnkiConnect itself defaults to <code className="bg-neutral-800 px-1 rounded">8765</code> unless
          you&apos;ve set <code className="bg-neutral-800 px-1 rounded">webBindPort</code> to match in its
          config.
        </p>
      </div>

      {connected && (
        <div>
          <label className="block text-xs text-neutral-400 mb-1">Deck</label>
          <select
            className="w-full rounded bg-neutral-800 px-2 py-1 border border-neutral-700"
            value={settings.deckName}
            onChange={(e) => onChange({ ...settings, deckName: e.target.value })}
          >
            {decks.length === 0 && <option value="">No decks found</option>}
            {decks.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <div className="flex gap-2 mt-2">
            <input
              className="flex-1 rounded bg-neutral-800 px-2 py-1 border border-neutral-700"
              placeholder="New deck name"
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
            />
            <button
              onClick={handleCreateDeck}
              className="text-xs px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700"
            >
              Create
            </button>
          </div>
        </div>
      )}

      <details className="text-xs text-neutral-400">
        <summary className="cursor-pointer">Advanced (note type / field)</summary>
        <div className="mt-2 space-y-2">
          <div>
            <label className="block mb-1">Note type (must be a Cloze type)</label>
            <input
              className="w-full rounded bg-neutral-800 px-2 py-1 border border-neutral-700"
              value={settings.noteType}
              onChange={(e) => onChange({ ...settings, noteType: e.target.value })}
            />
          </div>
          <div>
            <label className="block mb-1">Text field name</label>
            <input
              className="w-full rounded bg-neutral-800 px-2 py-1 border border-neutral-700"
              value={settings.textField}
              onChange={(e) => onChange({ ...settings, textField: e.target.value })}
            />
          </div>
        </div>
      </details>
    </div>
  );
}
