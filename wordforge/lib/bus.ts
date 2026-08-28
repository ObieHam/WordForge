type Listener = (lemma: string) => void;

const knownListeners = new Set<Listener>();
const addedListeners = new Set<Listener>();

export function onLemmaKnown(fn: Listener): () => void {
  knownListeners.add(fn);
  return () => knownListeners.delete(fn);
}

export function emitLemmaKnown(lemma: string) {
  knownListeners.forEach((fn) => fn(lemma));
}

export function onLemmaAdded(fn: Listener): () => void {
  addedListeners.add(fn);
  return () => addedListeners.delete(fn);
}

export function emitLemmaAdded(lemma: string) {
  addedListeners.forEach((fn) => fn(lemma));
}
