import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";

// Moore Global brand typeface.
const montserrat = Montserrat({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Country Trade Sector Intelligence — Moore Global",
  description:
    "Translate public 2024 trade data into Moore Global sector language for leadership use.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${montserrat.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 text-slate-900 flex flex-col">
        {children}
      </body>
    </html>
  );
}
