import type { Metadata, Viewport } from "next";
import { Google_Sans } from "next/font/google";
import { DeviceFrame } from "@/components/shell/DeviceFrame";
import { ImageFallback } from "@/components/shell/ImageFallback";
import { StatusBar } from "@/components/shell/StatusBar";
import { AppStoreProvider } from "@/lib/store/AppStore";
import "./globals.css";
import "@/components/shell/device-frame.css";

/**
 * Google Sans, self-hosted by next/font at build time, so the artefact makes no
 * runtime font request (`architectureplan.md` §3, §15). Weights confirmed
 * against the iOS capture at P3.
 */
const googleSans = Google_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-google-sans",
  display: "swap",
  // Next ships no fallback metrics for Google Sans, so none can be generated
  // (the build prints a harmless warning saying so).
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Google Photos",
  // Add to Home Screen runs full-screen like the native app (the demo phone).
  appleWebApp: { capable: true, title: "Photos", statusBarStyle: "default" },
  icons: { apple: "/brand/apple-touch-icon.png", icon: "/brand/pinwheel.png" },
  description: "Pinpoint — a concept prototype for a product case study",
  // A public URL for a case-study prototype serves nobody in a search index
  // (`architectureplan.md` §16).
  robots: { index: false, follow: false, nocache: true },
};

/*
 * `viewportFit: "cover"` is what makes `env(safe-area-inset-*)` mean anything
 * on iOS (a Myntra P6 lesson): without it every inset resolves to 0px and the
 * tab bar sits on top of the home indicator.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={googleSans.variable}>
      <body>
        <ImageFallback />
        <AppStoreProvider>
          <DeviceFrame>
            <StatusBar />
            {children}
          </DeviceFrame>
        </AppStoreProvider>
      </body>
    </html>
  );
}
