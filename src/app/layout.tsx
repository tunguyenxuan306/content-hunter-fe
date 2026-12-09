import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Content Hunter",
  description: "Authorized social content management and scheduling",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <html suppressHydrationWarning>{children}</html>;
}
