import { Settings } from "./storage";

interface AnkiConnectResponse<T> {
  result: T;
  error: string | null;
}

async function invoke<T>(
  ankiConnectUrl: string,
  action: string,
  params: Record<string, unknown> = {}
): Promise<T> {
  const res = await fetch(ankiConnectUrl, {
    method: "POST",
    body: JSON.stringify({ action, version: 6, params }),
  });
  if (!res.ok) {
    throw new Error(`AnkiConnect HTTP error ${res.status}`);
  }
  const data = (await res.json()) as AnkiConnectResponse<T>;
  if (data.error) {
    throw new Error(data.error);
  }
  return data.result;
}

export async function checkConnection(ankiConnectUrl: string): Promise<boolean> {
  try {
    const version = await invoke<number>(ankiConnectUrl, "version");
    return typeof version === "number";
  } catch {
    return false;
  }
}

export async function listDecks(ankiConnectUrl: string): Promise<string[]> {
  return invoke<string[]>(ankiConnectUrl, "deckNames");
}

export async function createDeck(ankiConnectUrl: string, deckName: string): Promise<void> {
  await invoke(ankiConnectUrl, "createDeck", { deck: deckName });
}

/**
 * Wraps the target word (its exact surface form) inside a sentence with an
 * Anki cloze marker, then adds it as a new Cloze note.
 */
export async function addClozeNote(
  settings: Settings,
  surfaceWord: string,
  sentence: string,
  sourceTag?: string
): Promise<number> {
  const idx = sentence.toLowerCase().indexOf(surfaceWord.toLowerCase());
  let clozeText: string;
  if (idx === -1) {
    // Fallback: word not found verbatim in the sentence (rare edge case) —
    // still create the card with the word appended so nothing is lost.
    clozeText = `${sentence} [{{c1::${surfaceWord}}}]`;
  } else {
    const before = sentence.slice(0, idx);
    const actual = sentence.slice(idx, idx + surfaceWord.length);
    const after = sentence.slice(idx + surfaceWord.length);
    clozeText = `${before}{{c1::${actual}}}${after}`;
  }

  const tags = ["wordforge"];
  if (sourceTag) tags.push(sourceTag.replace(/\s+/g, "_"));

  const noteId = await invoke<number>(settings.ankiConnectUrl, "addNote", {
    note: {
      deckName: settings.deckName,
      modelName: settings.noteType,
      fields: {
        [settings.textField]: clozeText,
        "Back Extra": "",
      },
      options: {
        allowDuplicate: false,
        duplicateScope: "deck",
      },
      tags,
    },
  });
  return noteId;
}
