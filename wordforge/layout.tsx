import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WordForge — read and mine vocabulary for Anki",
  description:
    "Read EPUB/PDF books, see unknown words highlighted against the 1000 most common English words, and send them to Anki as cloze cards.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
