import type { Metadata, Viewport } from "next";
import {
  Bodoni_Moda,
  Cormorant_Garamond,
  Graduate,
  Homemade_Apple,
  Inter,
  Mrs_Saint_Delafield,
  Old_Standard_TT,
  Reenie_Beanie,
  Special_Elite,
  UnifrakturMaguntia,
} from "next/font/google";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--ff-display",
  display: "swap",
});
const hand = Homemade_Apple({ subsets: ["latin"], weight: "400", variable: "--ff-hand", display: "swap" });
const script = Mrs_Saint_Delafield({ subsets: ["latin"], weight: "400", variable: "--ff-script", display: "swap" });
const marker = Reenie_Beanie({ subsets: ["latin"], weight: "400", variable: "--ff-marker", display: "swap" });
const type = Special_Elite({ subsets: ["latin"], weight: "400", variable: "--ff-type", display: "swap" });
const news = Old_Standard_TT({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--ff-news", display: "swap" });
const blackletter = UnifrakturMaguntia({ subsets: ["latin"], weight: "400", variable: "--ff-blackletter", display: "swap" });
const varsity = Graduate({ subsets: ["latin"], weight: "400", variable: "--ff-varsity", display: "swap" });
const bodoni = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], variable: "--ff-bodoni", display: "swap" });
const ui = Inter({ subsets: ["latin"], variable: "--ff-ui", display: "swap" });

export const metadata: Metadata = {
  title: "Love Story — Mimus & Pranav",
  description: "The story of us: six months, 12 June to 12 December 2026.",
};

export const viewport: Viewport = {
  themeColor: "#474d6f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const fontVars = [display, hand, script, marker, type, news, blackletter, varsity, bodoni, ui].map((f) => f.variable).join(" ");

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVars} antialiased`}>
      <body className="bg-navy font-ui text-white">{children}</body>
    </html>
  );
}
