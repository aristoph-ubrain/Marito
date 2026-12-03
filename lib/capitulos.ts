/** Capítulo liberado pelo autor (contador `capitulo` em `contadores`; começa no 1). */
import { banco } from "./db";
import { TOTAL_CAPITULOS } from "./capitulos-base";

export * from "./capitulos-base";

type Doc = { _id: string; n: number; em?: Date; autor?: string };

let cache: { em: number; n: number } | null = null;

export async function capituloLiberado(): Promise<number> {
  if (cache && Date.now() - cache.em < 30_000) return cache.n;
  const doc = await (await banco()).collection<Doc>("contadores").findOne({ _id: "capitulo" });
  const n = Math.min(TOTAL_CAPITULOS, Math.max(1, doc?.n ?? 1));
  cache = { em: Date.now(), n };
  return n;
}

/** Libera (ou recolhe) até o capítulo `n`. Vale para todos na hora (neste servidor) ou em até 30 s. */
export async function definirCapitulo(n: number, autor: string): Promise<number> {
  const alvo = Math.min(TOTAL_CAPITULOS, Math.max(1, Math.trunc(n)));
  await (await banco()).collection<Doc>("contadores").updateOne({ _id: "capitulo" }, { $set: { n: alvo, em: new Date(), autor } }, { upsert: true });
  cache = { em: Date.now(), n: alvo };
  return alvo;
}
