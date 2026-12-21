import React, { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DemoAuthProvider } from "@/components/auth/DemoAuthProvider";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { AppShell } from "@/components/shell/AppShell";

export const metadata: Metadata = {
  title: "NIROPATH — Healthcare Navigation & Financial Intelligence",
  description:
    "3D Care Orbit, multilingual text/voice AI Navigator, scheme-aware Cost Intelligence, and CareCost Guardian quote-to-bill reconciliation.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#082F35",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full">
        <DemoAuthProvider>
          <SessionProvider>
            <Suspense fallback={<div className="min-h-screen" />}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </SessionProvider>
        </DemoAuthProvider>
      </body>
    </html>
  );
}
