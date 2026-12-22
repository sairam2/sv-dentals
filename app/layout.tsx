import type { Metadata, Viewport } from "next";
import { clinicContent } from "./content";
import "./globals.css";

export const metadata: Metadata = {
  title: clinicContent.name,
  description: `${clinicContent.name} in ${clinicContent.location}.`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
