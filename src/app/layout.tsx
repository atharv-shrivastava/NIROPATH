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
  themeColor: "#0F5C54",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F8F7F3] text-[#132624]">
        <DemoAuthProvider>
          <SessionProvider>
            <AppShell>{children}</AppShell>
          </SessionProvider>
        </DemoAuthProvider>
      </body>
    </html>
  );
}
