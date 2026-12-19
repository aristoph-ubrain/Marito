/**
 * Classes: classificação clínica dada pela coordenação. Só narrativa por enquanto
 * (não muda XP, atributos nem missões). O catálogo fica na coleção `classes`;
 * o paciente guarda o nome da classe em `classe`.
 */
import { banco, umaVez } from "./db";
import { emCache } from "./cache";
import { NOME_PADRAO, type Classe } from "./classes-base";

export * from "./classes-base";

const INICIAIS: Classe[] = [
  { id: "anomalo", nome: NOME_PADRAO, descricao: "Classificação de entrada do Programa de Avaliação Contínua. Dada a quem chega sem queixa que justifique a internação. Revista quando o caso se define.", cor: "#8a3b2e", figurinha: 1, padrao: true, ordem: 1 },
];

/** Classes do catálogo antigo, que não existem na história de Cosme (saem do banco; quem tinha volta à padrão). */
const ANTIGAS = [
  { id: "invocador", nome: "INVOCADOR" },
  { id: "ocultista", nome: "OCULTISTA" },
  { id: "possuido", nome: "POSSUÍDO" },
];
const DESCRICAO_ANTIGA_PADRAO = "Classificação de entrada. Comportamento fora dos padrões, ainda sem perfil definido.";

/** Classes que a história de Cosme dá ao paciente (criadas se faltarem, sem mexer nas outras). */
const DA_HISTORIA: Classe[] = [
  { id: "compativel", nome: "COMPATÍVEL", descricao: "Compatibilidade confirmada pelo Programa de Avaliação Contínua.", cor: "#8a3b2e", figurinha: 6, ordem: 10 },
  { id: "cosme", nome: "COSME", descricao: "Paciente reconhecido.", cor: "#2b2620", figurinha: 6, ordem: 11 },
  { id: "liberto", nome: "LIBERTO", descricao: "Paciente voltou a ser quem era.", cor: "#2f5d46", figurinha: 1, ordem: 12 },
  { id: "paracuru", nome: "PARACURU, IMORTAL", descricao: "Nova realidade.", cor: "#2c4a8a", figurinha: 1, ordem: 13 },
];

export async function colecaoClasses() {
  const col = (await banco()).collection<Classe>("classes");
  await umaVez("classes:iniciais", async () => {
    await col.createIndex({ id: 1 }, { unique: true });
    // Só cria o catálogo na primeira vez; depois, quem manda é o Mestre.
    if ((await col.countDocuments()) === 0) await col.insertMany(INICIAIS.map((c) => ({ ...c })));
  });
  await umaVez("classes:historia-2", async () => {
    await col.bulkWrite(
      DA_HISTORIA.map((c) => ({ updateOne: { filter: { id: c.id }, update: { $setOnInsert: { ...c } }, upsert: true } })),
      { ordered: false },
    );
  });
  await umaVez("classes:sem-antigas", async () => {
    const db = await banco();
    const padrao = (await col.findOne({ padrao: true }, { projection: { nome: 1 } }))?.nome ?? NOME_PADRAO;
    await db.collection("pacientes").updateMany(
      { classe: { $in: ANTIGAS.map((c) => c.nome) } },
      { $set: { classe: padrao, classeMotivo: "Classificação revista pelo Programa de Avaliação Contínua." } },
    );
    await col.deleteMany({ id: { $in: ANTIGAS.map((c) => c.id) } });
    // A descrição nova da classe de entrada só entra se o autor não tiver mudado a antiga.
    await col.updateOne({ id: "anomalo", descricao: DESCRICAO_ANTIGA_PADRAO }, { $set: { descricao: INICIAIS[0].descricao } });
  });
  return col;
}

export function listarClasses(): Promise<Classe[]> {
  return emCache("classes", async () => (await colecaoClasses()).find({}, { projection: { _id: 0 } }).sort({ ordem: 1 }).toArray());
}

/** Classe pelo nome guardado no paciente (sem catálogo, devolve um carimbo neutro). */
export async function classePorNome(nome: string): Promise<Classe> {
  const c = (await listarClasses()).find((x) => x.nome === nome);
  return c ?? { id: "", nome, descricao: "", cor: "#8a3b2e", figurinha: 1, ordem: 0 };
}

export async function nomeClassePadrao(): Promise<string> {
  const c = await (await colecaoClasses()).findOne({ padrao: true }, { projection: { nome: 1 } });
  return c?.nome ?? NOME_PADRAO;
}

