# WordForge

Read an EPUB or PDF in the browser, see every word outside the 1000 most
common English words highlighted, and send any word straight to Anki as a
cloze-deletion card built from the sentence it appeared in — all without a
backend server. Everything (parsing, lemmatizing, highlighting) runs
client-side in the browser; the only "server" involved is your own local Anki
via AnkiConnect.

## Features

1. **Renders EPUB and PDF as-is** — EPUB via `epub.js`, PDF via `pdf.js`
   (canvas rendering + a text layer for word-level interaction).
2. **Common-1000 wordlist** — a lemmatized top-1000 English wordlist
   (`lib/common1000.json`), derived from the public-domain
   [google-10000-english](https://github.com/first20hours/google-10000-english)
   frequency list.
3. **Highlights unknown words** — any word whose lemma isn't in the
   common-1000 list (and that you haven't marked known/added) gets a yellow
   highlight.
4. **Right-click → Add to Anki** — creates a Cloze note in Anki with the
   clicked word wrapped as `{{c1::word}}` inside the full sentence it came
   from.
5. **Right-click → "I already know this word"** — removes the highlight for
   that lemma everywhere in the current book (and future books), stored in
   `localStorage`.
6. **Deck picker** — the settings panel lists your Anki decks (via
   AnkiConnect) and lets you pick which one new cards go into, or create a
   new one.

## Architecture

- **Next.js (App Router) + TypeScript + Tailwind**, deployed as a normal
  Vercel app — but it's effectively a static single-page app. There is no
  API route and no server-side file storage: books are read straight from
  the browser's `File` object and never uploaded anywhere.
- **Lemmatization**: `wink-nlp` + `wink-eng-lite-web-model`, pure JS, runs in
  the browser.
- **Known/added words + settings**: `localStorage`, per-browser (see
  `lib/storage.ts`). No accounts, no database.
- **Anki integration**: `lib/anki.ts` calls
  [AnkiConnect](https://foosoft.net/projects/anki-connect/) directly from
  the browser at `http://127.0.0.1:5050` by default (configurable in
  Settings — AnkiConnect itself defaults to port `8765` unless you change
  `webBindPort` in its config to match). This only works if Anki is open on
  the same machine as the browser — that's inherent to how AnkiConnect
  works, not something a hosted backend can change.

## Running locally

```bash
npm install
npm run dev
```

## Deploying to Vercel

```bash
npm i -g vercel   # if you don't have it
vercel
```

or connect the repo in the Vercel dashboard — it's a standard Next.js app,
no environment variables or extra config needed.

## One-time Anki setup (required for #4/#6)

1. Install the [AnkiConnect](https://ankiweb.net/shared/info/2055492159)
   add-on in Anki (Tools → Add-ons → Get Add-ons, code `2055492159`), then
   restart Anki.
2. Open Tools → Add-ons → AnkiConnect → Config, and set the port this app
   expects plus your app's URL for CORS, e.g.:
   ```json
   {
     "webBindPort": 5050,
     "webCorsOriginList": [
       "https://your-app.vercel.app",
       "http://localhost:3000"
     ]
   }
   ```
   Restart Anki after changing this. (If you'd rather keep AnkiConnect's
   factory-default port, leave `webBindPort` out and just change the
   AnkiConnect URL field in the app's Settings panel to
   `http://127.0.0.1:8765` instead.)
3. Make sure you have a note type that supports Cloze deletion (Anki ships
   with one called "Cloze" by default — that's what the app assumes unless
   you change it in Settings → Advanced).
4. Keep Anki open while using WordForge. The Settings panel shows a live
   connection indicator.

## Known limitations / things to extend

- **Known words are per-browser** (`localStorage`), not synced across
  devices. Swapping in a real backend (Vercel Postgres/KV + auth) would be
  the natural next step if you want that.
- **PDF sentence detection** works at the whole-page level rather than
  paragraph level (PDF text layout doesn't preserve paragraph structure the
  way EPUB's HTML does), so sentences that span a page break won't be
  captured perfectly.
- **Wordlist** is frequency-based (Google's top-10k list, lemmatized down to
  1000 unique lemmas), not a curated pedagogical list like the NGSL/Oxford
  3000 — swap `lib/common1000.json` for a different list if you prefer one
  (keep it as a flat JSON array of lowercase lemmas).
- Large/complex PDFs render one page at a time to keep things fast; very
  large EPUBs (scrolled mode) may take a moment to lemmatize on first
  render since every word on the page runs through the NLP model.

## Project structure

```
app/page.tsx              – top-level app state (file, settings, menu, toasts)
components/
  UploadScreen.tsx         – drag/drop or click to choose a book
  EpubReader.tsx           – epub.js integration + highlighting + right-click
  PdfReader.tsx            – pdf.js canvas + text layer + highlighting
  WordContextMenu.tsx      – right-click menu (Add to Anki / mark known)
  SettingsPanel.tsx        – AnkiConnect status + deck picker
lib/
  nlp.ts                   – wink-nlp wrapper (lemmatize, sentence extraction)
  wordlist.ts              – common-1000 set
  wordWrap.ts              – wraps words in <span>s and applies highlighting
  domUtils.ts              – finds the sentence around a clicked word
  wordEvents.ts            – right-click event binding shared by both readers
  storage.ts               – localStorage (known words, added words, settings)
  anki.ts                  – AnkiConnect client
  bus.ts                   – tiny pub/sub so both readers live-update
                              when a word is marked known/added
  common1000.json          – the wordlist data itself
```
