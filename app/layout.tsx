import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import FarmProvider from "@/components/FarmProvider";
import "./globals.css";

export const metadata: Metadata = { title: "My Poultry Farm", description: "Broiler batch records, feed, mortality and profit", icons: "/icon-192.png" };
export const viewport: Viewport = { themeColor: "#1f6b4a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body><FarmProvider>{children}</FarmProvider></body>
    </html>
  );
}
