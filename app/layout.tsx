import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import 'leaflet/dist/leaflet.css';
import { AppProvider } from "@/lib/Store";
import BottomNav from "@/components/BottomNav";
import GlobalAlerts from "@/components/GlobalAlerts";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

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
      <body className={`${geistSans.variable} ${geistMono.variable} touch-manipulation`}>
        <AppProvider>
          {children}
          <GlobalAlerts />
          <BottomNav />
        </AppProvider>
      </body>
    </html>
  );
}
