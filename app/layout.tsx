import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "market-gap-radar",
  description: "市場の穴を見つけるためのリサーチワークフロー",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
