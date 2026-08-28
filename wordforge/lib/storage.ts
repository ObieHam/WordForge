export interface Settings {
  ankiConnectUrl: string;
  deckName: string;
  noteType: string; // Anki note type, must support Cloze (field "Text")
  textField: string;
}

const KEYS = {
  known: "wordforge:knownLemmas",
  added: "wordforge:addedLemmas",
  settings: "wordforge:settings",
} as const;

const DEFAULT_SETTINGS: Settings = {
  ankiConnectUrl: "http://127.0.0.1:8765",
  deckName: "",
  noteType: "Cloze",
  textField: "Text",
};

function isBrowser() {
  return typeof window !== "undefined";
}

function readSet(key: string): Set<string> {
  if (!isBrowser()) return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function writeSet(key: string, set: Set<string>) {
  if (!isBrowser()) return;
  window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
}

export function getKnownLemmas(): Set<string> {
  return readSet(KEYS.known);
}

export function markKnown(lemma: string) {
  const set = readSet(KEYS.known);
  set.add(lemma.toLowerCase());
  writeSet(KEYS.known, set);
}

export function unmarkKnown(lemma: string) {
  const set = readSet(KEYS.known);
  set.delete(lemma.toLowerCase());
  writeSet(KEYS.known, set);
}

export function getAddedLemmas(): Set<string> {
  return readSet(KEYS.added);
}

export function markAdded(lemma: string) {
  const set = readSet(KEYS.added);
  set.add(lemma.toLowerCase());
  writeSet(KEYS.added, set);
}

export function getSettings(): Settings {
  if (!isBrowser()) return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings) {
  if (!isBrowser()) return;
  window.localStorage.setItem(KEYS.settings, JSON.stringify(settings));
}
