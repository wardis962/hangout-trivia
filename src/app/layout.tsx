import type { Metadata, Viewport } from "next";
import { Baloo_Bhaijaan_2 } from "next/font/google";
import LangRoot from "@/components/ui/LangRoot";
import "./globals.css";

// Rounded and chunky for a game feel, with Arabic so every nickname gets the same look.
const game = Baloo_Bhaijaan_2({
  subsets: ["latin", "arabic"],
  weight: "variable",
  variable: "--font-game",
});

export const metadata: Metadata = {
  title: "Tasheh | طشة",
  description: "The trivia night you play with your friends, on your phones.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1a1216",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${game.variable} h-full antialiased`}>
      <body className="bg-cozy flex min-h-full flex-col">
        <LangRoot />
        {children}
      </body>
    </html>
  );
}
