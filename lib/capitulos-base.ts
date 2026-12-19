/**
 * Capítulos da história de Cosme Barbosa. Cada paciente avança sozinho: entra no capítulo N
 * com o nível do capítulo E todos os papéis do capítulo anterior. O capítulo abre as áreas dele
 * (cada área continua pedindo o seu nível) e as páginas dele. Sem banco: pode ir para o navegador e para o app.
 */
import { CAPITULO_PAGINA } from "./diario-base";
import { capituloDaAreaMar } from "./paracuru-base";
export type Capitulo = { n: number; titulo: string; anos: string; nivel: number; areas: string[]; circular: string };

export const CAPITULOS: Capitulo[] = [
  { n: 1, titulo: "Internação", anos: "1868", nivel: 1, areas: ["RECEPÇÃO", "DORMITÓRIO", "REFEITÓRIO", "INTERNAÇÃO"], circular: "Bem-vindo ao Hospital Marito. Mantenha o prontuário em dia. A avaliação é contínua." },
  { n: 2, titulo: "Os frascos", anos: "1870–1876", nivel: 2, areas: ["FARMÁCIA", "CONSULTÓRIO"], circular: "A Farmácia comunica: frascos sem rótulo devem ser entregues à enfermaria. Não abra. Não cheire." },
  { n: 3, titulo: "A seca", anos: "1877–1880", nivel: 4, areas: ["SUBSOLO", "ALA C"], circular: "Racionamento de água nas alas. A caixa d'água do Subsolo marca nível cheio. Ninguém a encheu." },
  { n: 4, titulo: "As tochas", anos: "1883–1889", nivel: 6, areas: ["CAPELA"], circular: "A Capela segue interditada. Velas acesas serão apagadas pela equipe. Elas voltam a acender." },
  { n: 5, titulo: "O leito 0112", anos: "1974 — hoje", nivel: 8, areas: ["ALA ZERO"], circular: "O leito 0112 recebeu ordem de preparação. Lençóis limpos, água fresca. Internação prevista: hoje." },
];

export const TOTAL_CAPITULOS = CAPITULOS.length;

/** Capítulo em que a área abre (área desconhecida: capítulo 1). */
export const capituloDaArea = (nome: string) => CAPITULOS.find((c) => c.areas.includes(nome))?.n ?? (capituloDaAreaMar(nome) || 1);

/** Papéis de um capítulo (números das páginas, sem a última entrada). */
export const papeisDoCapitulo = (n: number) =>
  Object.entries(CAPITULO_PAGINA)
    .filter(([pg, c]) => c === n && Number(pg) <= 12)
    .map(([pg]) => Number(pg));

/** Capítulo em que o paciente está: o último cujo nível ele tem e cujos papéis anteriores ele juntou. */
export function capituloDoPaciente(p: { nivel: number; paginas: { n: number }[] }): number {
  const tem = new Set(p.paginas.map((x) => x.n));
  let atual = 1;
  for (const c of CAPITULOS.slice(1)) {
    const anteriores = papeisDoCapitulo(c.n - 1);
    if (p.nivel >= c.nivel && anteriores.every((n) => tem.has(n))) atual = c.n;
    else break;
  }
  return atual;
}

/** Capítulo em que o nome de Cosme Barbosa aparece. Antes, os papéis só trazem as iniciais. */
export const CAPITULO_NOME_COSME = 5;
/** Quem assina os papéis, para o paciente: "C. B." até o capítulo 5, depois o nome inteiro. */
export const autorDosPapeis = (capitulo: number) => (capitulo >= CAPITULO_NOME_COSME ? "Cosme Barbosa" : "C. B.");
/** Nome de um reduzido para o paciente: o frasco de Cosme traz só as iniciais antes do capítulo 5. */
export const nomeDoReduzido = (id: string, nome: string, capitulo: number) =>
  id === "cosme" && capitulo < CAPITULO_NOME_COSME ? nome.replace("Cosme Barbosa", "C. B.") : nome;
