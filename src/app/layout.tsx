import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EpiLab — Scientific Global Epidemiology Sandbox",
  description: "A serious, scientifically grounded epidemiology simulation: interactive world map + real SEIR/RK4 computational engine + scientific inspection layer. Educational simulation, not a forecasting system.",
  keywords: ["epidemiology", "simulation", "SEIR", "Rt", "outbreak", "public health", "educational"],
  authors: [{ name: "EpiLab" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "EpiLab",
    description: "A global epidemiology game on the surface, a computational simulation engine underneath.",
    siteName: "EpiLab",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "EpiLab",
    description: "Scientific global epidemiology sandbox.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
