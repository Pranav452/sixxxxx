import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Cormorant_Garamond, Manrope, Pinyon_Script } from "next/font/google";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--ff-display",
  display: "swap",
});
const script = Pinyon_Script({ subsets: ["latin"], weight: "400", variable: "--ff-script", display: "swap" });
const sans = Manrope({ subsets: ["latin"], variable: "--ff-sans", display: "swap" });
const bodoni = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], variable: "--ff-bodoni", display: "swap" });

export const metadata: Metadata = {
  title: "Happy 6 Months, Mimus",
  description: "Six months of us — 12 June to 12 December 2026.",
};

export const viewport: Viewport = {
  themeColor: "#070406",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${script.variable} ${sans.variable} ${bodoni.variable} antialiased`}>
      <body className="grain bg-ink font-display text-blush">{children}</body>
    </html>
  );
}
