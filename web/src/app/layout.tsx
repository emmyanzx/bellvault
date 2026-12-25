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
  title: "BellVault — Client Escrow with Quantum-Safe Payouts on Stellar",
  description:
    "One Stellar vault that gives every client invoice its own deposit address and protects large payouts with quantum-safe approval (Protocol 30 · CAP-84 + CAP-87).",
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
