import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "CalorieTrack — Smart Nutrition & Fitness Tracker", description: "Track meals, water, weight and nutrition goals." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#059669" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
