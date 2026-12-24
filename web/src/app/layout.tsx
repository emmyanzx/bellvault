import type { Metadata } from "next";
import { Bitter, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const serif = Bitter({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
});

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "BellVault — Protocol 30 Muxed Escrow & Post-Quantum Release",
  description:
    "Single Soroban smart contract with CAP-84 W... muxed invoice addresses and native CAP-87 NIST ML-DSA-44 post-quantum treasury verification on Stellar Testnet.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
