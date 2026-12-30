import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { site } from "@/config/site";
import "./globals.css";

const onest = Onest({ variable: "--font-onest", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${site.name}: ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

// Dark is the default. This runs before the first paint, so a saved theme never flashes.
const applySavedTheme = `try{var t=localStorage.getItem("courtside:theme");if(t==="light")document.documentElement.dataset.theme=t;if(t==="system")delete document.documentElement.dataset.theme}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={onest.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applySavedTheme }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
