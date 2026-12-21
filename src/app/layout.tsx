import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { AdminAuthProvider } from "@/components/admin/admin-auth-provider";
import { AdminShell } from "@/components/admin/admin-shell";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Hefly Admin",
    template: "%s | Hefly Admin",
  },
  description: "Hefly store administration panel.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <AdminAuthProvider>
          <AdminShell>{children}</AdminShell>
          <Toaster position="top-right" />
        </AdminAuthProvider>
      </body>
    </html>
  );
}
