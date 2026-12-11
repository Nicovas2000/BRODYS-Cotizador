import type { Metadata } from "next";
import type { ReactNode } from "react";
import brodysIcon from "@/assets/favicon.png";
import "./globals.css";

export const metadata: Metadata = {
  title: "BRODYS Personalizados | Cotizador DTF",
  description: "Personaliza tus camisas y cotiza tus estampados DTF con BRODYS.",
  icons: { icon: brodysIcon.src, shortcut: brodysIcon.src },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
