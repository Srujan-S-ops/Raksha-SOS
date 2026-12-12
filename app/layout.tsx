import type { Metadata, Viewport } from "next";
import "./globals.css";
import 'leaflet/dist/leaflet.css';
import { AppProvider } from "@/lib/Store";
import BottomNav from "@/components/BottomNav";
import GlobalAlerts from "@/components/GlobalAlerts";

export const metadata: Metadata = {
  title: "Raksha – Personal Safety",
  description: "Alert the people you trust with your live location in one tap.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#020617",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="touch-manipulation">
        <AppProvider>
          {children}
          <GlobalAlerts />
          <BottomNav />
        </AppProvider>
      </body>
    </html>
  );
}
