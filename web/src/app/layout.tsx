import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BellVault — Protocol 30 Muxed Escrow & Post-Quantum Treasury",
  description:
    "Single Soroban smart contract with CAP-84 W... muxed invoice addresses and native CAP-87 NIST ML-DSA-44 post-quantum treasury verification on Stellar Testnet.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="architectural-grid antialiased min-h-screen selection:bg-[#d94e28] selection:text-white">
        {children}
      </body>
    </html>
  );
}
