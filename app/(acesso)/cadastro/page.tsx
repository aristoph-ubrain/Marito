import { redirect } from "next/navigation";

/** Desativado: o jogo é só pelo app (história antiga). */
export default function Pagina(): never {
  redirect("/app");
}
