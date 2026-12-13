import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";
import 'leaflet/dist/leaflet.css';
import { AppProvider } from "@/lib/Store";
import { THEME_SCRIPT } from "@/lib/themeScript";
import { FX_SCRIPT } from "@/lib/fxScript";
import BottomNav from "@/components/BottomNav";
import GlobalAlerts from "@/components/GlobalAlerts";
import ThemeSync from "@/components/ThemeSync";
import AppLock from "@/components/AppLock";
import LangRoot from "@/components/LangRoot";
import AuthGate from "@/components/AuthGate";

export const metadata: Metadata = {
  title: "Raksha – Personal Safety",
  description: "Alert the people you trust with your live location in one tap.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f3f8" },
    { media: "(prefers-color-scheme: dark)", color: "#070915" },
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
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + FX_SCRIPT }} />
      </head>
      <body className="touch-manipulation">
        <AppProvider>
          <ThemeSync>
            <LangRoot>
              {/* Nothing of the app is drawn until the sign-in is known to allow it. */}
              <AuthGate>
                {children}
                <BottomNav />
              </AuthGate>
            </LangRoot>
            {/* Outside the language root: an alert or the lock screen must never be redrawn from
                scratch. They read the store, so they still re-render in the new language. */}
            <GlobalAlerts />
            <AppLock />
            {/* Frosted strip under the phone's status bar, so the clock stays readable over scrolled content. */}
            <div aria-hidden className="status-scrim" />
          </ThemeSync>
        </AppProvider>
      </body>
    </html>
  );
}
