import type { Metadata, Viewport } from "next";
import "./globals.css";
import 'leaflet/dist/leaflet.css';
import { AppProvider } from "@/lib/Store";
import { THEME_SCRIPT } from "@/lib/theme";
import BottomNav from "@/components/BottomNav";
import GlobalAlerts from "@/components/GlobalAlerts";
import ThemeSync from "@/components/ThemeSync";
import AppLock from "@/components/AppLock";

export const metadata: Metadata = {
  title: "Raksha – Personal Safety",
  description: "Alert the people you trust with your live location in one tap.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-theme is corrected by the inline script before first paint (light / dark / system).
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="touch-manipulation">
        <AppProvider>
          <ThemeSync />
          {children}
          <GlobalAlerts />
          <AppLock />
          <BottomNav />
        </AppProvider>
      </body>
    </html>
  );
}
