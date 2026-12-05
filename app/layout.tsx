import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OutSavvy Explorer — discover queer events nearby",
  description:
    "A map-first explorer for OutSavvy events: filter by date, category and price, hover a pin for the full card.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
