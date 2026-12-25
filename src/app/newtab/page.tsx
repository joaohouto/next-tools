import type { Metadata } from "next";
import NewtabClient from "./client";

export const metadata: Metadata = {
  title: "Nova Aba",
  description:
    "Página inicial minimalista com relógio, atalhos personalizados e papéis de parede dinâmicos do Unsplash.",
};

export default function Page() {
  return <NewtabClient />;
}
