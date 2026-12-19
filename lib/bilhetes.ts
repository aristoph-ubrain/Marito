/**
 * Bilhetes entre pacientes do mesmo convívio.
 * Regras: chegam na hora, 10 por dia por paciente, somem em 24 h (índice TTL),
 * cada lado pode rasgar o seu. A coordenação não tem acesso aos bilhetes.
 */
import { ObjectId, type Collection } from "mongodb";
import { colecaoConvivio, idVinculo } from "./convivio";
import { banco, umaVez } from "./db";
import { colecaoPacientes } from "./pacientes";
import { diaBrasilia, horaBrasilia } from "./regras";
import { CAPITULO_BILHETES_FORJADOS, FALAS_FORJADAS_MAR, FALAS_FORJADAS_SERRA } from "./paracuru-base";

export const LIMITE_BILHETE = 200;
export const BILHETES_POR_DIA = 10;
const VALIDADE_S = 24 * 60 * 60;

type Doc = {
  _id?: ObjectId;
  de: string;
  para: string;
  texto: string;
  em: Date;
  lidoEm?: Date;
  rasgadoDe?: boolean;
  rasgadoPara?: boolean;
  /** Só no bilhete do 0112: o dia dele e quantas vezes foi rasgado. */
  dia?: string;
  rasgos?: number;
  /** Ato 2: escrito pelo 0112 de Paracuru em nome de quem mandou (não conta no limite do dia). */
  forjado?: boolean;
};

export type BilheteVisto = {
  id: string;
  outro: string; // prontuário de quem mandou (recebidos) ou para quem foi (enviados)
  nome: string;
  texto: string;
  hora: string;
  hoje: boolean;
  lido: boolean;
  fantasma: boolean;
  forjado: boolean;
};

async function colecao() {
  const col = (await banco()).collection<Doc>("bilhetes");
  await umaVez("idx:bilhetes", async () => {
    await col.createIndex({ em: 1 }, { expireAfterSeconds: VALIDADE_S });
    await col.createIndex({ para: 1, em: -1 });
    await col.createIndex({ de: 1, em: -1 });
    // Um bilhete do 0112 por paciente por dia. Sem este índice, duas consultas ao mesmo tempo
    // (o jogo e a pasta de bilhetes) faziam o upsert duas vezes e o bilhete saía duplicado.
    await removerDuplicados0112(col);
    await col.createIndex({ de: 1, para: 1, dia: 1 }, { unique: true, partialFilterExpression: { de: "0112" }, name: "bilhete_0112_por_dia" });
  });
  return col;
}

/** Apaga os bilhetes do 0112 repetidos no mesmo dia (fica o mais antigo), para o índice único poder ser criado. */
async function removerDuplicados0112(col: Collection<Doc>) {
  const grupos = await col
    .aggregate<{ ids: ObjectId[] }>([
      { $match: { de: "0112" } },
      { $sort: { em: 1 } },
      { $group: { _id: { para: "$para", dia: "$dia" }, ids: { $push: "$_id" }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
    ])
    .toArray();
  const sobras = grupos.flatMap((g) => g.ids.slice(1));
  if (sobras.length) await col.deleteMany({ _id: { $in: sobras } });
}

/** Início do dia em Brasília (UTC−3 fixo, sem horário de verão). */
function inicioDoDia(agora: Date): Date {
  const [a, m, d] = diaBrasilia(agora).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d, 3));
}

const FALAS_0112 = [
  "guardei um lugar para você na mesa do porão",
  "sua letra está ficando parecida com a minha",
  "não conte ao doutor dos sonhos com a seca",
  "você rasgou o último. eu escrevo de novo. tenho tempo",
  "trouxe água para você. ninguém mais sobe a serra com água",
  "olhe as suas mãos. estão frias?",
  "o frasco está pronto. falta a sua voz",
];

/** O 0112 deixa um bilhete por dia, depois das 03:17, para quem aceitou o convívio dele (um só na pasta). */
async function talvez0112(col: Awaited<ReturnType<typeof colecao>>, eu: string) {
  const agora = new Date();
  if (horaBrasilia(agora) < "03:17") return;
  const p = await (await colecaoPacientes()).findOne({ prontuario: eu }, { projection: { aceitou0112: 1, final: 1 } });
  if (!p?.aceitou0112 || p.final) return;
  const dia = diaBrasilia(agora);
  try {
    await col.updateOne(
      { de: "0112", para: eu, dia },
      { $setOnInsert: { de: "0112", para: eu, dia, texto: FALAS_0112[0], em: agora, rasgos: 0 } },
      { upsert: true },
    );
  } catch (e) {
    // Outra consulta criou o bilhete no mesmo instante: o índice único barrou a cópia.
    if ((e as { code?: number }).code !== 11000) throw e;
  }
  // Só um bilhete do 0112 na pasta: o de ontem (que ainda não venceu as 24 h) sai quando chega o de hoje.
  await col.deleteMany({ de: "0112", para: eu, dia: { $ne: dia } });
}

export async function enviadosHoje(eu: string): Promise<number> {
  return (await colecao()).countDocuments({ de: eu, forjado: { $ne: true }, em: { $gte: inicioDoDia(new Date()) } });
}

export async function naoLidos(eu: string): Promise<number> {
  const col = await colecao();
  await talvez0112(col, eu);
  await talvezForjados(col, eu);
  return col.countDocuments({ para: eu, lidoEm: { $exists: false }, rasgadoPara: { $ne: true } });
}

/** Recebidos e enviados do paciente (sem os que ele rasgou). */
export async function listarBilhetes(eu: string) {
  const col = await colecao();
  await talvez0112(col, eu);
  await talvezForjados(col, eu);
  const agora = new Date();
  const [rec, env] = await Promise.all([
    col.find({ para: eu, rasgadoPara: { $ne: true } }).sort({ em: -1 }).limit(50).toArray(),
    col.find({ de: eu, rasgadoDe: { $ne: true } }).sort({ em: -1 }).limit(50).toArray(),
  ]);
  const ids = [...new Set([...rec.map((b) => b.de), ...env.map((b) => b.para)])].filter((id) => id !== "0112");
  const pacs = ids.length
    ? await (await colecaoPacientes()).find({ prontuario: { $in: ids } }, { projection: { _id: 0, prontuario: 1, nome: 1 } }).toArray()
    : [];
  const nome = (id: string) => (id === "0112" ? "" : (pacs.find((p) => p.prontuario === id)?.nome.split(" ")[0] ?? "—"));
  const hoje = diaBrasilia(agora);
  const vista = (b: Doc, outro: string): BilheteVisto => ({
    id: String(b._id),
    outro,
    nome: nome(outro),
    texto: b.texto,
    hora: horaBrasilia(b.em),
    hoje: diaBrasilia(b.em) === hoje,
    lido: !!b.lidoEm,
    fantasma: outro === "0112",
    forjado: !!b.forjado,
  });
  return {
    recebidos: rec.map((b) => vista(b, b.de)),
    enviados: env.map((b) => vista(b, b.para)),
  };
}

export async function marcarLidos(eu: string) {
  await (await colecao()).updateMany({ para: eu, lidoEm: { $exists: false } }, { $set: { lidoEm: new Date() } });
}

export async function enviarBilhete(eu: string, para: string, texto: string): Promise<string | null> {
  if (para === "0112") return "Remetente sem internação. Resposta indisponível.";
  const vinculo = await (await colecaoConvivio()).findOne({ _id: idVinculo(eu, para), estado: "aceito" });
  if (!vinculo) return "Só é possível escrever para pacientes do seu convívio.";
  if ((await enviadosHoje(eu)) >= BILHETES_POR_DIA)
    return `Você já enviou os ${BILHETES_POR_DIA} bilhetes de hoje. Novos bilhetes após a meia-noite.`;
  await (await colecao()).insertOne({ de: eu, para, texto, em: new Date() });
  return null;
}

/** Rasga o bilhete só para quem rasgou. O do 0112 volta com outro texto. */
export async function rasgarBilhete(eu: string, id: string): Promise<string | null> {
  if (!ObjectId.isValid(id)) return "Bilhete não encontrado.";
  const col = await colecao();
  const _id = new ObjectId(id);
  const b = await col.findOne({ _id, $or: [{ de: eu }, { para: eu }] });
  if (!b) return "Bilhete não encontrado.";
  if (b.de === "0112") {
    const n = Math.min((b.rasgos ?? 0) + 1, FALAS_0112.length - 1);
    await col.updateOne({ _id }, { $set: { rasgos: n, texto: FALAS_0112[n], em: new Date() }, $unset: { lidoEm: "" } });
    return null;
  }
  await col.updateOne({ _id }, { $set: b.de === eu ? { rasgadoDe: true } : { rasgadoPara: true } });
  return null;
}

/* ---------- Ato 2: bilhetes do 0112 em nome do jogador ---------- */

type Sequencia = { _id: string; n: number; dia: string };
/** Última conferência por paciente (nesta instância do servidor): evita consultar a cada abertura do jogo. */
const conferidoEm = new Map<string, number>();
const CONFERIR_A_CADA_MS = 10 * 60 * 1000;

/**
 * Capítulo 7 de Paracuru: o 0112 escreve aos amigos de quem foi transferido, assinando por ele.
 * Roda para os dois lados (quem escreve e quem recebe), no máximo a cada 10 min por paciente.
 * Um por dia por amigo; textos em ordem, sem repetir (a sequência fica em `bilhetes_forjados`).
 */
async function talvezForjados(col: Collection<Doc>, eu: string) {
  const agora = new Date();
  if (agora.getTime() - (conferidoEm.get(eu) ?? 0) < CONFERIR_A_CADA_MS) return;
  conferidoEm.set(eu, agora.getTime());
  const vinculos = await (await colecaoConvivio())
    .find({ estado: "aceito", $or: [{ de: eu }, { para: eu }] }, { projection: { de: 1, para: 1 } })
    .toArray();
  const amigos = vinculos.map((v) => (v.de === eu ? v.para : v.de)).filter((x) => x !== "0112");
  if (!amigos.length) return;
  const pacs = await (await colecaoPacientes())
    .find({ prontuario: { $in: [eu, ...amigos] } }, { projection: { _id: 0, prontuario: 1, transferidoEm: 1, capituloMar: 1 } })
    .toArray();
  const por = new Map(pacs.map((p) => [p.prontuario, p]));
  const escreve = (id: string) => {
    const p = por.get(id);
    return !!p?.transferidoEm && (p.capituloMar ?? 0) >= CAPITULO_BILHETES_FORJADOS;
  };
  const pares: [string, string][] = [];
  if (escreve(eu)) for (const f of amigos) if (por.has(f)) pares.push([eu, f]);
  for (const x of amigos) if (escreve(x)) pares.push([x, eu]);
  if (!pares.length) return;

  const dia = diaBrasilia(agora);
  const seq = (await banco()).collection<Sequencia>("bilhetes_forjados");
  for (const [de, para] of pares) {
    const capAutor = por.get(de)?.capituloMar ?? 0;
    const leitorNoMar = !!por.get(para)?.transferidoEm;
    // Quem ainda está na serra só recebe pistas vagas de praia; quem está em Paracuru, a lista do capítulo.
    const lista = leitorNoMar ? FALAS_FORJADAS_MAR.filter((f) => f.capitulo <= capAutor).map((f) => f.texto) : FALAS_FORJADAS_SERRA;
    const _id = `${de}>${para}>${leitorNoMar ? "mar" : "serra"}`;
    const atual = await seq.findOne({ _id });
    const n = atual?.n ?? 0;
    if (atual?.dia === dia || n >= lista.length) continue;
    try {
      // Reserva o texto n: se outra requisição chegou antes, n já mudou e esta desiste.
      const r = atual
        ? await seq.updateOne({ _id, n }, { $set: { n: n + 1, dia } })
        : await seq.insertOne({ _id, n: 1, dia }).then(() => ({ modifiedCount: 1 }));
      if (!r.modifiedCount) continue;
    } catch (e) {
      if ((e as { code?: number }).code === 11000) continue;
      throw e;
    }
    await col.insertOne({ de, para, texto: lista[n], em: agora, forjado: true });
  }
}
