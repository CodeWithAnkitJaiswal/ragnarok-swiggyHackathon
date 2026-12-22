import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Swiggy MealPass | Concept prototype",
  description: "Concept prototype for Swiggy Food for Thought Challenge 2.0. Not a live Swiggy product.",
  icons: { icon: "/brand/swiggy-square.jpg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fd5004",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
