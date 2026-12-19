/**
 * Anotações do Dr. Aristoph, o médico que investiga o paciente. São escritas pela história,
 * uma vez cada, quando o paciente chega ao ponto certo dentro de um capítulo já liberado.
 * Ficam junto das anotações da equipe (ficha e histórico); `notas` guarda as que já saíram.
 */
import type { PacienteJogo } from "./pacientes";
import { CLASSE_PARACURU } from "./paracuru-base";

export const AUTOR_MEDICO = "Dr. Aristoph";

type Nota = { id: string; capitulo: number; texto: string; quando: (p: PacienteJogo) => boolean };

const NOTAS: Nota[] = [
  { id: "c1-internacao", capitulo: 1, quando: () => true, texto: "Paciente admitido em bom estado geral, orientado. Refere não ter família na região; o sobrenome diz o contrário." },
  { id: "c1-anomalo", capitulo: 1, quando: (p) => p.xpTotal > 0, texto: "Classificado ANÔMALO, como todo paciente que chega pelo Programa. Perguntei à direção o que há de anômalo nele. Responderam: \"Ainda nada.\"" },
  { id: "c1-nivel2", capitulo: 1, quando: (p) => p.nivel >= 2, texto: "Perguntou quando o hospital foi construído. Respondi 1974. Ele disse: \"Antes disso.\"" },
  { id: "c2-sal", capitulo: 2, quando: (p) => Object.keys(p.entidades).length > 0, texto: "Achado pó azulado sob o leito. Mandei ao laboratório. O frasco voltou cheio de novo." },
  { id: "c2-nivel4", capitulo: 2, quando: (p) => p.nivel >= 4, texto: "Vínculo acima da média. É a coluna que o doador exigiu em 1974. Nunca entendi para que serve." },
  { id: "c3-compativel", capitulo: 3, quando: (p) => p.classe === CLASSE_COMPATIVEL, texto: "Pedi ao paciente que copiasse o relato de entrada. A letra não é a mesma. A nova é mais antiga." },
  { id: "c3-nivel6", capitulo: 3, quando: (p) => p.nivel >= 6, texto: "Descreveu a estrada de Quixeramobim na seca de 77 com detalhes que não estão em livro nenhum. Disse que \"lembrou\"." },
  { id: "c4-pagina9", capitulo: 4, quando: (p) => p.paginas.some((x) => x.n === 9), texto: "Achei na Capela papéis com letra de seminário. O vigário da Conceição sumiu em 1881. Escrevi à diocese." },
  { id: "c4-pagina11", capitulo: 4, quando: (p) => p.paginas.some((x) => x.n === 11), texto: "No livro de batismos da Conceição: Celeste, filha de pescador de Paracuru, 1871. À margem, na letra do vigário: \"curada de febre pelo boticário do Susto, 1879\". Depois de 1889, nenhum registro dela. Nem de óbito." },
  { id: "c4-nivel8", capitulo: 4, quando: (p) => p.nivel >= 8, texto: "No arquivo de 1974 há uma pasta sem número, com a planta de um porão que não está na planta oficial. Assinada C. B." },
  { id: "c6-chegada", capitulo: 6, quando: (p) => !!p.transferidoEm, texto: "Paciente transferido sem ficha de saída. Sinais vitais normais. Examinei-o em 1998 com os mesmos sinais. Ele não tinha nascido." },
  { id: "c7-termometro", capitulo: 7, quando: (p) => !!p.transferidoEm && p.capituloMar >= 7, texto: "Pedi um termômetro novo. A enfermeira disse que o meu é de 1998, como eu." },
  { id: "c5-alazero", capitulo: 5, quando: (p) => p.alasVisitadas.includes("ALA ZERO"), texto: "Se alguém ler isto: o paciente {prontuario} não deve descer sozinho. Eu desço junto." },
];

/** Classes que a história dá ao paciente (criadas no catálogo em lib/classes.ts). */
export const CLASSE_COMPATIVEL = "COMPATÍVEL";
export const CLASSE_COSME = "COSME";
export const CLASSE_LIBERTO = "LIBERTO";
export const CLASSES_DA_HISTORIA = [CLASSE_COMPATIVEL, CLASSE_COSME, CLASSE_LIBERTO, CLASSE_PARACURU];
/** Capítulo em que o Programa confirma a compatibilidade de qualquer jeito. */
export const CAPITULO_COMPATIVEL = 4;
/** Vínculo que adianta a compatibilidade (em qualquer capítulo). */
export const VINCULO_COMPATIVEL = 5;
/** O Programa confirma a compatibilidade com Vínculo 5 ou, no máximo, no capítulo 4. */
export const ehCompativel = (capitulo: number, vinculo: number) => vinculo >= VINCULO_COMPATIVEL || capitulo >= CAPITULO_COMPATIVEL;

/** Notas novas para o paciente no estado atual (no máximo as dos capítulos liberados). */
export function notasNovas(p: PacienteJogo, capitulo: number, agora: Date): { ids: string[]; anotacoes: { em: Date; autor: string; texto: string }[] } {
  const ids: string[] = [];
  const anotacoes: { em: Date; autor: string; texto: string }[] = [];
  for (const n of NOTAS) {
    if (n.capitulo > capitulo || p.notas.includes(n.id) || !n.quando(p)) continue;
    ids.push(n.id);
    anotacoes.push({ em: new Date(agora.getTime() + 5 + ids.length), autor: AUTOR_MEDICO, texto: n.texto.replaceAll("{prontuario}", p.prontuario) });
  }
  return { ids, anotacoes };
}

/* ---------- Escolha final (porão) ---------- */

export const AREA_PORAO = "ALA ZERO";
export const FORMULA_CHAMAR = "Sal que se guardou, levanta pelo nome que te dou.";
export const FORMULA_DESFAZER = "Dou te que nome pelo levanta, guardou se que sal.";
/** O reduzido que ensina a fórmula ao contrário. */
export const REDUZIDO_PADRE = "inacio";

export const temOsDozePapeis = (p: Pick<PacienteJogo, "paginas">) => Array.from({ length: 12 }, (_, i) => i + 1).every((n) => p.paginas.some((x) => x.n === n));

/** Depois dos 12 papéis, se o padre ainda faltar, o próximo frasco é o dele. */
export const padreGarantido = (p: Pick<PacienteJogo, "paginas" | "entidades">) => temOsDozePapeis(p) && !p.entidades[REDUZIDO_PADRE];

/** Pode escolher agora? Devolve o motivo se não puder. */
export function podeEscolher(p: PacienteJogo, escolha: "aceitar" | "resistir"): string | null {
  if (p.final) return "A escolha já foi feita.";
  if (!temOsDozePapeis(p)) return "Faltam papéis de Cosme.";
  if (p.local !== AREA_PORAO) return "É preciso estar no porão (Ala Zero).";
  if (escolha === "resistir" && !p.entidades[REDUZIDO_PADRE]) return "Você não sabe dizer a fórmula ao contrário. O padre sabia.";
  return null;
}

export const NOTA_FINAL = {
  cosme: "Alta concedida. Paciente reconhecido pela família. Não reconheci a letra da assinatura.",
  liberto: "O paciente voltou a ser quem era. Leito 0112 desocupado: pela primeira vez desde 1974, a contagem fecha.",
} as const;

/* ---------- Diagnóstico (escrito pela história, como se fosse o Dr. Aristoph) ---------- */

/** Um diagnóstico por capítulo liberado; depois do porão, o da escolha. */
export const DIAGNOSTICOS: Record<number, string> = {
  1: "Em avaliação. Orientado e cooperativo. Refere sonhos com uma casa grande no alto de uma serra.",
  2: "Episódios de memória que não pertencem ao paciente. Observação contínua.",
  3: "Caligrafia alterada. Compatibilidade em avaliação pelo Programa.",
  4: "Fala de 1883 como quem esteve lá. Responde a um nome que não é o seu.",
  5: "Sem diagnóstico possível. Ver anotações do Dr. Aristoph.",
};
export const DIAGNOSTICO_FINAL = {
  cosme: "Alta. Paciente reconhecido pela família.",
  liberto: "Recuperado. Voltou a ser quem era.",
} as const;

/** Capítulo 3 de quem já foi reclassificado COMPATÍVEL (pelo Vínculo). */
export const DIAGNOSTICO_3_COMPATIVEL = "Compatibilidade confirmada pelo Programa de Avaliação Contínua. Caligrafia alterada.";

export const diagnosticoDa = (capitulo: number, final?: "cosme" | "liberto", classe?: string) => {
  if (final) return DIAGNOSTICO_FINAL[final];
  const c = Math.min(5, Math.max(1, capitulo));
  if (c === 3 && classe === CLASSE_COMPATIVEL) return DIAGNOSTICO_3_COMPATIVEL;
  return DIAGNOSTICOS[c] ?? DIAGNOSTICOS[1];
};
