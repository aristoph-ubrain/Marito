/**
 * Capítulos da história de Cosme Barbosa. O autor libera um por vez, para todos ao mesmo tempo.
 * Um capítulo liberado abre as áreas dele (cada área continua pedindo o seu nível) e as páginas dele.
 * Sem banco: pode ir para o navegador e para o app.
 */
export type Capitulo = { n: number; titulo: string; anos: string; areas: string[]; circular: string };

export const CAPITULOS: Capitulo[] = [
  { n: 1, titulo: "Internação", anos: "1868", areas: ["RECEPÇÃO", "DORMITÓRIO", "REFEITÓRIO", "INTERNAÇÃO"], circular: "Bem-vindo ao Hospital Marito. Mantenha o prontuário em dia. A avaliação é contínua." },
  { n: 2, titulo: "Os frascos", anos: "1870–1876", areas: ["FARMÁCIA", "CONSULTÓRIO"], circular: "A Farmácia comunica: frascos sem rótulo devem ser entregues à enfermaria. Não abra. Não cheire." },
  { n: 3, titulo: "A seca", anos: "1877–1880", areas: ["SUBSOLO", "ALA C"], circular: "Racionamento de água nas alas. A caixa d'água do Subsolo marca nível cheio. Ninguém a encheu." },
  { n: 4, titulo: "As tochas", anos: "1883–1889", areas: ["CAPELA"], circular: "A Capela segue interditada. Velas acesas serão apagadas pela equipe. Elas voltam a acender." },
  { n: 5, titulo: "O leito 0112", anos: "1974 — hoje", areas: ["ALA ZERO"], circular: "O leito 0112 recebeu ordem de preparação. Lençóis limpos, água fresca. Internação prevista: hoje." },
];

export const TOTAL_CAPITULOS = CAPITULOS.length;

/** Capítulo em que a área abre (área desconhecida: capítulo 1). */
export const capituloDaArea = (nome: string) => CAPITULOS.find((c) => c.areas.includes(nome))?.n ?? 1;
