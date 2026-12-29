import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { WardrobeProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.klozt.online"),
  title: "Klozt | Digital Wardrobe & AI Stylist",
  description:
    "Snap your clothes, build your digital capsule, and get weather-aware AI outfit suggestions.",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  openGraph: {
    title: "Klozt | Digital Wardrobe & AI Stylist",
    description:
      "Snap your clothes, build your digital capsule, and get weather-aware AI outfit suggestions.",
    url: "https://www.klozt.online",
    siteName: "Klozt",
    images: [{ url: "/icon.svg", width: 512, height: 512 }],
    type: "website",
  },
  appleWebApp: {
    capable: true,
    title: "Klozt",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f5f2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased selection:bg-[var(--volt)] selection:text-[var(--ink)]">
        <WardrobeProvider>
          <AppShell>{children}</AppShell>
        </WardrobeProvider>
      </body>
    </html>
  );
}
