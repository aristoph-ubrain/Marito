/**
 * Classes que o paciente já recebeu pela história (e a que ele escolheu mostrar na ficha).
 * A história continua olhando `classe`; `classeExibida` é só o carimbo que aparece.
 */
import { NOME_PADRAO } from "./classes-base";
import { CLASSE_COMPATIVEL } from "./aristoph";
import type { PacienteJogo } from "./pacientes";

export type ClasseRecebida = { nome: string; em: Date | null };
type Base = Pick<PacienteJogo, "classe" | "classeAnterior" | "classeEm" | "criadoEm" | "capitulo"> & { classesRecebidas?: ClasseRecebida[] };

/** Lista das classes recebidas. Quem é de antes da lista ganha as que dá para deduzir pela história. */
export function classesRecebidas(p: Base): ClasseRecebida[] {
  if (p.classesRecebidas?.length) return p.classesRecebidas;
  const lista: ClasseRecebida[] = [{ nome: NOME_PADRAO, em: p.criadoEm ?? null }];
  // Antes de 19/12/2026, todo paciente do capítulo 3 em diante foi reclassificado COMPATÍVEL.
  if ((p.capitulo ?? 1) >= 3 || p.classe === CLASSE_COMPATIVEL || p.classeAnterior === CLASSE_COMPATIVEL) lista.push({ nome: CLASSE_COMPATIVEL, em: null });
  if (p.classeAnterior) lista.push({ nome: p.classeAnterior, em: null });
  lista.push({ nome: p.classe, em: p.classeEm ?? null });
  const vistos = new Set<string>();
  return lista.filter((c) => (vistos.has(c.nome) ? false : (vistos.add(c.nome), true)));
}

/** Campos para gravar quando a história dá uma classe nova (o carimbo volta a mostrar a da história). */
export const receberClasse = (p: Base, nome: string, em: Date) => ({
  classesRecebidas: [...classesRecebidas(p).filter((c) => c.nome !== nome), { nome, em }],
  classeExibida: null,
});

/** Classe que aparece na ficha e no convívio. */
export const classeVisivel = (p: { classe: string; classeExibida?: string | null }) => p.classeExibida || p.classe;
