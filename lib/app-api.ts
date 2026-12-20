/**
 * API em JSON para o app (React Native / Expo).
 * O app não usa cookie: entra com POST /api/app/login e manda o token em
 * `Authorization: Bearer <token>` nas chamadas seguintes. As regras continuam
 * todas no servidor, as mesmas do jogo web.
 */
import { fotosMarLiberadas } from "./fotos-mar";
import { jwtVerify, SignJWT } from "jose";
import type { PacienteJogo } from "./pacientes";
import { xpParaProximoNivel } from "./regras";
import { motivoSemTransferencia } from "./paracuru-base";
import { classesRecebidas, classeVisivel } from "./classes-recebidas";

const DIAS_TOKEN = 30;
const PUBLICO = "marito-app";

/** Lida na hora do uso (o build não exige a variável). */
function chave(): Uint8Array {
  const segredo = process.env.SESSION_SECRET;
  if (!segredo || segredo.length < 32) throw new Error("SESSION_SECRET ausente ou curta (mínimo 32 caracteres)");
  return new TextEncoder().encode(segredo);
}

/** Token do app para um paciente (30 dias). */
export async function emitirToken(prontuario: string): Promise<string> {
  return new SignJWT({ perfil: "paciente", prontuario })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(PUBLICO)
    .setIssuedAt()
    .setExpirationTime(`${DIAS_TOKEN}d`)
    .sign(chave());
}

/** Prontuário do token em `Authorization: Bearer …`, ou null. */
export const prontuarioDoPedido = (req: Request) => prontuarioDoCabecalho(req.headers.get("authorization"));

/** Confere o cabeçalho `Authorization: Bearer <token do app>` e devolve o prontuário. */
export async function prontuarioDoCabecalho(cabecalho: string | null): Promise<string | null> {
  const m = /^Bearer\s+(.+)$/i.exec(cabecalho ?? "");
  if (!m) return null;
  try {
    const { payload } = await jwtVerify(m[1], chave(), { audience: PUBLICO, algorithms: ["HS256"] });
    return payload.perfil === "paciente" && typeof payload.prontuario === "string" && /^\d{4}$/.test(payload.prontuario)
      ? payload.prontuario
      : null;
  } catch {
    return null;
  }
}

/** O app pode rodar no navegador (Expo web): libera chamadas de outra origem, sem cookies. */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export const json = (dados: unknown, status = 200) =>
  Response.json(dados, { status, headers: { ...CORS, "Cache-Control": "no-store" } });
export const erro = (mensagem: string, status = 400) => json({ ok: false, erro: mensagem }, status);
export const opcoes = () => new Response(null, { status: 204, headers: CORS });
export const SEM_TOKEN = () => erro("Sessão expirada. Entre novamente.", 401);

/** Corpo JSON do pedido (objeto vazio se vier inválido). */
export async function corpo(req: Request): Promise<Record<string, unknown>> {
  try {
    const d = await req.json();
    return d && typeof d === "object" && !Array.isArray(d) ? (d as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const texto = (v: unknown) => (typeof v === "string" ? v : "");

const ms = (d: Date | string | undefined | null) => (d ? new Date(d).getTime() : null);

/** O paciente como o app vê: sem senha, sem controles internos; datas em milissegundos. */
export function pacienteParaApp(p: PacienteJogo) {
  return {
    prontuario: p.prontuario,
    nome: p.nome,
    idade: p.idade,
    sexo: p.sexo,
    altura: p.altura,
    nacionalidade: p.nacionalidade,
    profissao: p.profissao,
    relato: p.relato,
    diagnostico: p.diagnostico,
    classe: classeVisivel(p),
    classeHistoria: p.classe,
    classesRecebidas: classesRecebidas(p).map((c) => ({ nome: c.nome, em: ms(c.em) })),
    foto: p.foto ?? null,
    fotosLiberadas: fotosMarLiberadas(p),
    leito: p.ala,
    quarto: p.quarto,
    local: p.local,
    internadoEm: ms(p.criadoEm),
    nivel: p.nivel,
    xp: p.xp,
    xpProximo: xpParaProximoNivel(p.nivel),
    xpTotal: p.xpTotal,
    pontos: p.pontos,
    atributos: p.atributos,
    ultimaDistribuicao: p.ultimaDistribuicao,
    vistoEm: ms(p.vistoEm),
    ultimaAusencia: p.ultimaAusencia ? { de: ms(p.ultimaAusencia.de), ate: ms(p.ultimaAusencia.ate) } : null,
    automacoes: p.automacoes,
    emCurso: p.emCurso ? { ...p.emCurso, inicio: ms(p.emCurso.inicio) } : null,
    paralelas: p.paralelas.map((x) => ({ ...x, inicio: ms(x.inicio) })),
    fila: p.fila,
    missoesHoje: p.missoesHoje,
    concluidas: p.concluidas,
    alasVisitadas: p.alasVisitadas,
    anotacoes: p.anotacoes.map((a) => ({ em: ms(a.em), autor: a.autor, texto: a.texto })),
    paginas: p.paginas.map((x) => ({ n: x.n, em: ms(x.em), area: x.area })),
    paginaNova: p.paginaNova ?? null,
    final: p.final ?? null,
    finalEm: ms(p.finalEm),
    luas: p.luas,
    entidades: p.entidades,
    acompanhante: p.acompanhante ?? null,
    // Ato 2: Unidade Paracuru.
    unidade: p.unidade,
    transferidoEm: ms(p.transferidoEm),
    podeTransferir: !motivoSemTransferencia(p),
    capituloMar: p.capituloMar,
    paginasMar: p.paginasMar.map((x) => ({ n: x.n, em: ms(x.em), area: x.area })),
    paginaNovaMar: p.paginaNovaMar ?? null,
    frascosMar: p.frascosMar.length,
    saisMar: p.saisMar,
  };
}
export type PacienteApp = ReturnType<typeof pacienteParaApp>;
