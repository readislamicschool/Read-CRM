import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "READ Online Islamic School — Inquiry & Operations Portal",
  description:
    "Internal Student Inquiry, Placement Assessment, Trial Demo, and Academic Operations Portal for READ Online Islamic School.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
