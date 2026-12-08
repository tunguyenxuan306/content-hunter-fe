import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Content Hunter",
  description: "Authorized social content management and scheduling",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <html suppressHydrationWarning>{children}</html>;
}
