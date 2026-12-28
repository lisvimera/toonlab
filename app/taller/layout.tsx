import type { Metadata } from "next";
import "./taller-theme.css";

export const metadata: Metadata = {
  title: "Central de Materiales — ToonLab",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function TallerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
