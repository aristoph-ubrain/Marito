/**
 * Narrativa do 0112 no livro de ocorrências. Nada disto é gravado no banco:
 * as frases são escolhidas pela data e pelo prontuário, então cada dia mostra
 * sempre a mesma frase para o mesmo paciente (e pacientes diferentes veem frases diferentes).
 */
import type { RegistroVisto } from "./LivroOcorrencias";

/** Anotações que o 0112 deixa, uma por dia, às 03:17. */
const ANOTACOES = [
  "sentei na sua cama enquanto você estava na atividade. ainda morna",
  "contei você duas vezes. na segunda você era mais alto",
  "o doutor perguntou por você. respondi com a sua voz",
  "você deixou a porta do subsolo aberta. obrigado",
  "hoje a ladeira tinha um degrau a mais. o meu",
  "escrevi seu nome num frasco vazio",
  "você falou dormindo. falou em 1877",
  "não acenda a luz quando acordar. ainda não terminei",
  "seu relato está errado. você não chegou sozinho",
  "amanhã eu te mostro o porão",
];

/** Registros datados de amanhã. `{p}` vira o nº do prontuário do paciente. */
const PREVISOES: Omit<RegistroVisto, "hora" | "futuro">[] = [
  { tipo: "ac", codigo: "AC-S", texto: "Paciente {p} desce ao Subsolo sem ordem.", nota: "esse dia ainda não aconteceu" },
  { tipo: "ev", codigo: "EV-LT", texto: "Paciente {p} pede água e não reconhece a própria letra.", nota: "a letra é minha. eu acho" },
  { tipo: "ev", codigo: "CT-0317", texto: "Chamada das 03:17: paciente {p} responde por outro nome.", nota: "que nome?" },
  { tipo: "ac", codigo: "AC-112", texto: "Leito 0112 ocupado. Leito do paciente {p} vazio.", nota: "esse é o meu número" },
  { tipo: "ev", codigo: "EV-FR", texto: "Paciente {p} conta os frascos da Farmácia e acha um a mais.", nota: "eu não contei nada" },
  { tipo: "ev", codigo: "EV-CB", texto: "Paciente {p} assina a ficha com as iniciais C. B.", nota: "não fui eu" },
  { tipo: "ev", codigo: "EV-██", texto: "Nada a registrar. (registro apagado)", nota: "apagado por quem?" },
];

/** Número estável a partir de um texto (mesma entrada, mesmo resultado). */
function semente(texto: string): number {
  let h = 7;
  for (const c of texto) h = (h * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  return h;
}

export function anotacaoDoDia(dia: string, prontuario: string): RegistroVisto {
  return { hora: "03:17", tipo: "fa", codigo: "0112", texto: ANOTACOES[semente(`${dia}|${prontuario}|a`) % ANOTACOES.length] };
}

export function previsaoDeAmanha(dia: string, prontuario: string): RegistroVisto {
  const p = PREVISOES[semente(`${dia}|${prontuario}|p`) % PREVISOES.length];
  return { ...p, hora: "03:17", futuro: true, texto: p.texto.replaceAll("{p}", prontuario) };
}
