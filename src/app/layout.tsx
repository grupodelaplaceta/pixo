import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/layout/Providers";
import { Toaster } from "@/components/ui/Toaster";

export const metadata: Metadata = {
  title: {
    default: "PIXO — Play, Create, Share",
    template: "%s · PIXO",
  },
  description:
    "PIXO is a next-generation browser platform to play, create and share 3D experiences. Build your avatar, explore worlds and trade with Pixos.",
};

export const viewport: Viewport = {
  themeColor: "#0b0b13",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-pixo-bg text-pixo-text">
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
