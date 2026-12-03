/**
 * Sais essenciais: os 8 reduzidos de Cosme Barbosa, trazidos de volta por instantes ao queimar um frasco.
 * (No código continuam se chamando "entidades" e o frasco, "lua", para não mexer no banco.)
 * Só coleção: não mudam XP nem missões. Dados originais e funções sem banco (podem ir para o navegador).
 */

export type Raridade = "comum" | "incomum" | "rara" | "lendaria";
/** `fala`: o que o reduzido diz na primeira vez que o frasco queima. */
export type Entidade = { id: string; nome: string; raridade: Raridade; descricao: string; fala: string };

/** Chance de achar um frasco de sais ao concluir uma ordem (qualquer área). */
export const CHANCE_LUA = 0.01;
/** Máximo de luas que o Mestre deixa de uma vez. */
export const MAX_LUAS_ENTREGA = 5;
export const LIMITE_NOME_ENTIDADE = 32;
export const LIMITE_DESCRICAO_ENTIDADE = 160;

export const RARIDADES: Record<Raridade, { rotulo: string; cor: string }> = {
  comum: { rotulo: "COMUM", cor: "#5e5344" },
  incomum: { rotulo: "INCOMUM", cor: "#2f5d46" },
  rara: { rotulo: "RARA", cor: "#2c4a8a" },
  lendaria: { rotulo: "LENDÁRIA", cor: "#8a3b2e" },
};

export const ENTIDADES_ORIGINAIS: Entidade[] = [
  { id: "severino", nome: "Severino", raridade: "comum", descricao: "Retirante de Quixeramobim. Pediu pouso no Susto em março de 1877.", fala: "Eu pedi pouso. Ele me deu a cama do fundo. Ainda estou deitado nela." },
  { id: "dores", nome: "Maria das Dores", raridade: "comum", descricao: "Subiu a serra com a filha em 1878. Só a filha desceu.", fala: "Diz à minha menina que eu fiquei porque quis. Não diz que é mentira." },
  { id: "calango", nome: "Calango", raridade: "comum", descricao: "Menino que vendia água a quem esperava o trem. Sumiu em 1879.", fala: "Quinze, dezesseis, dezessete... Ele mandou eu contar os vidros. Eu conto até hoje." },
  { id: "rita", nome: "Rita, a lavadeira", raridade: "incomum", descricao: "Lavou a roupa da casa grande por dez anos e viu o que havia nos lençóis.", fala: "Nos lençóis dele nunca teve suor. Só pó azul." },
  { id: "joaquim", nome: "Joaquim, o tropeiro", raridade: "incomum", descricao: "Trazia os caixotes de Fortaleza. Abriu um deles no caminho.", fala: "Abri só um caixote. Tinha gente dentro, dobrada feito roupa." },
  { id: "inacio", nome: "Padre Inácio", raridade: "rara", descricao: "Vigário da Conceição. Escreveu ao bispo sobre o Susto em 1880.", fala: "Escrevi ao bispo e o bispo não veio. Venha você. Para desfazer, diga ao contrário: dou te que nome pelo levanta, guardou se que sal." },
  { id: "teodoro", nome: "Dr. Teodoro Prado", raridade: "rara", descricao: "Primeiro médico do Hospital Marito. Desceu ao porão em 1974 e não voltou.", fala: "Prontuário 0001: eu. Desci por vontade própria. Não confie na coluna Vínculo, colega." },
  { id: "cosme", nome: "Cosme Barbosa, incompleto", raridade: "lendaria", descricao: "O que sobrou do frasco que faltou em 1889.", fala: "Ainda não. Falta o resto de mim. Falta você." },
];

export const ehEntidade = (id: unknown): id is string => typeof id === "string" && ENTIDADES_ORIGINAIS.some((e) => e.id === id);

/**
 * Peso de cada entidade no sorteio (em % por frasco). Somam 99: o sorteio é proporcional,
 * então cada uma sai com peso/99 (ex.: comum 20/99 ≈ 20,2%, lendária 1/99 ≈ 1%).
 */
export const PESO_ENTIDADE: Record<string, number> = {
  severino: 20,
  dores: 20,
  calango: 20,
  rita: 14,
  joaquim: 14,
  inacio: 5,
  teodoro: 5,
  cosme: 1,
};
const PESO_TOTAL = Object.values(PESO_ENTIDADE).reduce((s, n) => s + n, 0);

/** Chance real de cada reduzido por frasco (0 a 1). */
export const chanceEntidade = (id: string) => (PESO_ENTIDADE[id] ?? 0) / PESO_TOTAL;

/** Sorteia a entidade pelo peso de cada uma. `r` entre 0 e 1 (o segundo número é ignorado). */
export function sortearEntidade(r: number, _r2?: number): Entidade {
  void _r2;
  let resto = r * PESO_TOTAL;
  for (const e of ENTIDADES_ORIGINAIS) {
    resto -= PESO_ENTIDADE[e.id] ?? 0;
    if (resto < 0) return e;
  }
  return ENTIDADES_ORIGINAIS[0];
}

/** Desenho de cada entidade (conteúdo de um SVG 80×80). Conteúdo nosso, sem dados do usuário. */
/** Desenho simples do frasco (SVG 80×80) usado no site; o app usa os retratos em imagem. */
export const DESENHOS: Record<string, string> = {
  severino: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#7896b7\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
  dores: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#7896b7\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
  calango: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#7896b7\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
  rita: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#7896b7\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
  joaquim: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#7896b7\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
  inacio: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#7896b7\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
  teodoro: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#7896b7\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
  cosme: "<path d=\"M34 10h12v8c0 3 14 4 14 12v36c0 4-3 6-6 6H26c-3 0-6-2-6-6V30c0-8 14-9 14-12z\" fill=\"#efe8d6\" stroke=\"#2b2620\" stroke-width=\"2\"/><path d=\"M22 48h36v18c0 3-3 5-6 5H28c-3 0-6-2-6-5z\" fill=\"#3f5f84\"/><rect x=\"32\" y=\"4\" width=\"16\" height=\"8\" rx=\"2\" fill=\"#8b6a45\" stroke=\"#2b2620\" stroke-width=\"1.5\"/>",
};
