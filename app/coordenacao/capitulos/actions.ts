"use server";

import { revalidatePath } from "next/cache";
import { capituloLiberado, definirCapitulo, TOTAL_CAPITULOS } from "@/lib/capitulos";
import { coordenadorDaSessao } from "@/lib/dal";

/** Libera o capítulo `n` para todos os pacientes ao mesmo tempo (ou recolhe até ele). */
export async function liberarCapitulo(n: number): Promise<void> {
  const quem = await coordenadorDaSessao();
  if (!quem) return;
  if (!Number.isInteger(n) || n < 1 || n > TOTAL_CAPITULOS) return;
  const atual = await capituloLiberado();
  // Só avança um capítulo por vez, ou volta (para testes).
  if (n > atual + 1) return;
  await definirCapitulo(n, quem.nome);
  revalidatePath("/coordenacao", "layout");
  revalidatePath("/", "layout");
}
