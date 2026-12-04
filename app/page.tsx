import { redirect } from "next/navigation";

/** O site é só servidor e painel do autor: quem chega vê como instalar o app. */
export default function Inicio() {
  redirect("/app");
}
