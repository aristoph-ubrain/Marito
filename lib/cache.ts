/**
 * Cache em memória dos catálogos (áreas, missões publicadas, papéis, sais, classes).
 * Quase nunca mudam e eram lidos do banco a cada consulta do app.
 * Vale 60 s por instância do servidor; o painel limpa ao salvar (as outras instâncias pegam a mudança em até 60 s).
 */
const VALIDADE_MS = 60_000;

type Entrada = { em: number; valor: Promise<unknown> };
const global_ = globalThis as typeof globalThis & { _marito_cache?: Map<string, Entrada> };

export function emCache<T>(chave: string, buscar: () => Promise<T>, validadeMs = VALIDADE_MS): Promise<T> {
  const mapa = (global_._marito_cache ??= new Map());
  let e = mapa.get(chave);
  if (!e || Date.now() - e.em >= validadeMs) {
    const valor = buscar().catch((erro) => {
      mapa.delete(chave);
      throw erro;
    });
    e = { em: Date.now(), valor };
    mapa.set(chave, e);
  }
  // Cópia para ninguém alterar o que está guardado.
  return (e.valor as Promise<T>).then((v) => structuredClone(v));
}

/** Esquece tudo (chamado pelo painel depois de salvar). */
export function limparCache() {
  global_._marito_cache?.clear();
}
