import { AREA_INICIAL } from "./alas";
import type { OpcaoFotoJogo } from "./fotos-mar";
import bcrypt from "bcryptjs";
import { MongoServerError } from "mongodb";
import { ATRIBUTO_INICIAL, ATRIBUTOS_REMOVIDOS, atributosIniciais, atributosZerados, CHAVES, type ChaveAtributo } from "./atributos";
import { banco, umaVez } from "./db";
import { nomeClassePadrao } from "./classes";
import { PAGINA_INICIAL } from "./diario-base";
import type { Automacoes } from "./habilidades";
import { registrar } from "./historico";
import { PONTOS_POR_NIVEL } from "./regras";
import { UNIDADE_INICIAL, type Unidade } from "./paracuru-base";

const HASH_FALSO = bcrypt.hashSync("prontuario-inexistente", 10);

export type Anotacao = { em: Date; autor: string; texto: string };
export type EmCurso = { codigo: string; titulo: string; inicio: Date; duracao: number; xp: number; ala?: string; xpBase?: number; duracaoBase?: number }; // base: da ordem, sem habilidades (para recalcular ao repetir)
export type PaginaAchada = { n: number; em: Date; area: string; os?: string }; // os: ordem em que foi achada
/** Ordem na fila: duração e XP já com as habilidades aplicadas. */
export type NaFila = Omit<EmCurso, "inicio">;

export type Paciente = {
  prontuario: string; // "0347"
  nome: string;
  idade: number;
  sexo: "M" | "F" | "O";
  altura: string;
  nacionalidade: string;
  profissao: string;
  relato: string;
  senhaHash: string;
  classe: string;
  nivel: number;
  xp: number; // XP dentro do nível atual
  pontos: number; // pontos de atributo ainda não distribuídos
  ala: string; // leito (fixo)
  quarto: string;
  local?: string; // ala onde o paciente está agora
  criadoEm: Date;
  // Campos de jogo (opcionais para aceitar documentos criados antes deles).
  atributos?: Record<ChaveAtributo, number>;
  xpTotal?: number;
  versao?: number; // controle de concorrência otimista
  missoesHoje?: { dia: string; n: number };
  bonusDia?: string; // último dia (Brasília) em que recebeu o bônus de acesso
  alasVisitadas?: string[];
  emCurso?: EmCurso | null; // a primeira das missões em andamento
  paralelas?: EmCurso[]; // as outras missões ao mesmo tempo (VIT 10: até 2 além da primeira)
  concluidas?: Record<string, number>;
  diagnostico?: string;
  anotacoes?: Anotacao[];
  foto?: OpcaoFotoJogo; // figurinha escolhida na ficha (11–13: Paracuru)
  recusou0112?: string; // dia em que recusou o pedido do 0112
  aceitou0112?: boolean;
  avisosVistosEm?: Date; // último "CIENTE" nos avisos
  automacoes?: Automacoes; // interruptores das habilidades (marcos)
  fila?: NaFila[]; // fila antiga (saiu em 18/12/2026); esvaziada no próximo cálculo
  ultimaDistribuicao?: Partial<Record<ChaveAtributo, number>>; // para o plano "repetir minha última"
  vistoEm?: Date; // último acesso: as automações param no teto offline depois dele
  ultimaAusencia?: { de: Date; ate: Date }; // a última vez que ficou fora (barra do teto offline no app)
  classeAnterior?: string; // carimbo riscado na ficha
  classeEm?: Date; // última reclassificação
  classeMotivo?: string;
  classesRecebidas?: { nome: string; em: Date | null }[]; // classes dadas pela história (lib/classes-recebidas.ts)
  classeExibida?: string | null; // a que o paciente escolheu mostrar (null = a da história)
  paginas?: PaginaAchada[]; // páginas do diário encontradas
  paginaNova?: number | null; // achada e ainda não lida (aviso no diário)
  luas?: number; // Luas Negras guardadas (invocam entidades)
  luasRecebidas?: { em: Date; origem: "missao" | "mestre"; qtd: number }[]; // para os avisos (últimas 20)
  entidades?: Record<string, number>; // id → vezes invocada (acima de 1 = ecos)
  acompanhante?: string | null; // entidade mostrada na ficha
  notas?: string[]; // anotações do Dr. Aristoph já escritas (lib/aristoph.ts)
  capitulo?: number; // capítulo da história em que o paciente está (lib/capitulos-base.ts)
  final?: "cosme" | "liberto"; // escolha no porão (definitiva)
  finalEm?: Date;
  // Ato 2: Unidade Paracuru (lib/paracuru-base.ts).
  unidade?: Unidade; // unidade onde o paciente está agora (as vagas não misturam unidades)
  transferidoEm?: Date; // aceitou a ordem de transferência
  capituloMar?: number; // capítulo de Paracuru (0 = não transferido)
  paginasMar?: PaginaAchada[]; // páginas do diário da Irmã Celeste
  paginaNovaMar?: number | null;
  frascosMar?: string[]; // frascos do mar guardados (área de onde vieram)
  saisMar?: Record<string, number>; // id → vezes queimado
};

/** Paciente com todos os campos de jogo preenchidos. */
type Opcionais = "recusou0112" | "aceitou0112" | "foto" | "avisosVistosEm" | "classeAnterior" | "classeEm" | "classeMotivo" | "paginaNova" | "acompanhante" | "final" | "finalEm" | "ultimaAusencia" | "transferidoEm" | "paginaNovaMar" | "classesRecebidas" | "classeExibida";
export type PacienteJogo = Required<Omit<Paciente, Opcionais | "emCurso">> & Pick<Paciente, Opcionais> & { emCurso: EmCurso | null };

export function normalizar(p: Paciente): PacienteJogo {
  return {
    ...p,
    // Só os atributos atuais (ignora chaves antigas que ainda estejam no banco).
    atributos: Object.fromEntries(CHAVES.map((c) => [c, p.atributos?.[c] ?? atributosZerados()[c]])) as Record<ChaveAtributo, number>,
    xpTotal: p.xpTotal ?? p.xp,
    versao: p.versao ?? 0,
    missoesHoje: p.missoesHoje ?? { dia: "", n: 0 },
    bonusDia: p.bonusDia ?? "",
    alasVisitadas: p.alasVisitadas ?? [AREA_INICIAL],
    local: p.local ?? p.ala,
    emCurso: p.emCurso ?? null,
    paralelas: p.paralelas ?? [],
    concluidas: p.concluidas ?? {},
    diagnostico: p.diagnostico ?? "Em avaliação",
    anotacoes: p.anotacoes ?? [],
    automacoes: p.automacoes ?? {},
    fila: p.fila ?? [],
    ultimaDistribuicao: p.ultimaDistribuicao ?? {},
    vistoEm: p.vistoEm ?? p.criadoEm,
    // Todo paciente começa com a página 1 do diário (também gravada na internação e na migração).
    paginas: p.paginas?.some((x) => x.n === PAGINA_INICIAL)
      ? p.paginas
      : [{ n: PAGINA_INICIAL, em: p.criadoEm, area: "RECEPÇÃO" }, ...(p.paginas ?? [])],
    luas: p.luas ?? 0,
    luasRecebidas: p.luasRecebidas ?? [],
    entidades: p.entidades ?? {},
    notas: p.notas ?? [],
    capitulo: p.capitulo ?? 1,
    unidade: p.unidade ?? UNIDADE_INICIAL,
    capituloMar: p.capituloMar ?? 0,
    paginasMar: p.paginasMar ?? [],
    frascosMar: p.frascosMar ?? [],
    saisMar: p.saisMar ?? {},
  };
}

export type NovoPaciente = Pick<Paciente, "nome" | "idade" | "sexo" | "altura" | "nacionalidade" | "profissao" | "relato">;

export async function colecaoPacientes() {
  const col = (await banco()).collection<Paciente>("pacientes");
  await umaVez("idx:pacientes", () => col.createIndex({ prontuario: 1 }, { unique: true }));
  await umaVez("migracao:atributos-6", () => migrarAtributos());
  // Página 1 do diário para quem foi internado antes dela existir.
  await umaVez("migracao:diario-p1", () =>
    col.updateMany({ "paginas.n": { $ne: PAGINA_INICIAL } }, [
      { $set: { paginas: { $concatArrays: [[{ n: PAGINA_INICIAL, em: "$criadoEm", area: "RECEPÇÃO" }], { $ifNull: ["$paginas", []] }] } } },
    ]),
  );
  return col;
}

/**
 * Migração única para os 6 atributos: os pontos acima do inicial em AFI, COM, RIT, DOM e SIM
 * voltam como pontos para distribuir; VIT começa no valor inicial. Marca feita em `contadores`.
 */
async function migrarAtributos() {
  const db = await banco();
  const marca = db.collection<{ _id: string; feito: Date }>("contadores");
  if (await marca.findOne({ _id: "migracao-atributos-6" })) return;
  // Documento sem tipo fixo: a migração lida com campos que não existem mais no tipo Paciente.
  const col = db.collection<{ prontuario: string; atributos?: Record<string, number>; pontos?: number; versao?: number }>("pacientes");
  const filtro = { $or: ATRIBUTOS_REMOVIDOS.map((k) => ({ [`atributos.${k}`]: { $exists: true } })) };
  for (const p of await col.find(filtro, { projection: { prontuario: 1, atributos: 1 } }).toArray()) {
    const devolver = ATRIBUTOS_REMOVIDOS.reduce((s, k) => s + Math.max(0, (p.atributos?.[k] ?? 0) - ATRIBUTO_INICIAL), 0);
    const unset = Object.fromEntries(ATRIBUTOS_REMOVIDOS.map((k) => [`atributos.${k}`, ""] as const)) as Record<string, "">;
    await col.updateOne(
      { prontuario: p.prontuario },
      { $inc: { pontos: devolver, versao: 1 }, $unset: unset, ...(p.atributos?.VIT === undefined ? { $set: { "atributos.VIT": ATRIBUTO_INICIAL } } : {}) },
    );
  }
  await marca.updateOne({ _id: "migracao-atributos-6" }, { $set: { feito: new Date() } }, { upsert: true });
}

/** Prontuário aleatório de 0120 a 9999 (9.880 números). O 0112 é reservado. */
function sortearProntuario() {
  let n: string;
  do n = String(120 + Math.floor(Math.random() * 9880)).padStart(4, "0");
  while (n === "0112");
  return n;
}

/** Cria o paciente com senha criptografada e um prontuário único. */
export async function criarPaciente(dados: NovoPaciente, senha: string): Promise<Paciente> {
  const col = await colecaoPacientes();
  const senhaHash = await bcrypt.hash(senha, 10);
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    const prontuario = sortearProntuario();
    const agora = new Date();
    const paciente: Paciente = {
      ...dados,
      prontuario,
      senhaHash,
      classe: await nomeClassePadrao(),
      nivel: 1,
      xp: 0,
      // Pontos iniciais: o nível 1 concede os mesmos 3 pontos de cada nível.
      pontos: PONTOS_POR_NIVEL,
      ala: AREA_INICIAL,
      quarto: prontuario.slice(1),
      criadoEm: agora,
      atributos: atributosIniciais(), // todos começam com 1
      xpTotal: 0,
      versao: 0,
      missoesHoje: { dia: "", n: 0 },
      bonusDia: "",
      alasVisitadas: [AREA_INICIAL],
      local: AREA_INICIAL,
      emCurso: null,
      foto: 1, // figurinha 01 já escolhida ao criar a conta
      concluidas: {},
      diagnostico: "Em avaliação",
      paginas: [{ n: PAGINA_INICIAL, em: agora, area: "RECEPÇÃO" }],
      anotacoes: [{ em: agora, autor: "Triagem", texto: "Internação registrada. Paciente aguarda avaliação da equipe." }],
    };
    try {
      await col.insertOne({ ...paciente });
      await registrar(prontuario, [
        { em: agora, tipo: "ac", codigo: "AC-D", texto: `Internação registrada. Dormitório, leito ${paciente.quarto}.` },
        { em: new Date(agora.getTime() + 1000), tipo: "ev", codigo: "EV-01", texto: `Classificação inicial registrada: ${paciente.classe}.` },
      ]);
      return paciente;
    } catch (e) {
      // Prontuário já usado: sorteia outro.
      if (e instanceof MongoServerError && e.code === 11000) continue;
      throw e;
    }
  }
  throw new Error("Não há prontuário livre. Procure a enfermaria.");
}

/** Confere prontuário e senha. Devolve o paciente ou null. */
export async function autenticarPaciente(prontuario: string, senha: string): Promise<Paciente | null> {
  const col = await colecaoPacientes();
  const paciente = await col.findOne({ prontuario }, { projection: { _id: 0 } });
  if (!paciente) {
    // Compara mesmo assim: o tempo de resposta não revela se o prontuário existe.
    await bcrypt.compare(senha, HASH_FALSO);
    return null;
  }
  return (await bcrypt.compare(senha, paciente.senhaHash)) ? paciente : null;
}

/** Lê um paciente (sem a senha). */
export async function buscarPaciente(prontuario: string): Promise<PacienteJogo | null> {
  const col = await colecaoPacientes();
  const p = await col.findOne({ prontuario }, { projection: { _id: 0 } });
  return p ? normalizar(p) : null;
}
