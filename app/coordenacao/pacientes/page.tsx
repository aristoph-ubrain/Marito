import { redirect } from "next/navigation";

/** Fora do painel do autor: sem chat e sem ações sobre pacientes (o jogo é individual, pelo app). */
export default function Pagina(): never {
  redirect("/coordenacao/capitulos");
}
