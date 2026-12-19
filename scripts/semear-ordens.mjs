// Copia as ordens de exemplo para o MongoDB. Uso: npm run db:semear
import { MongoClient } from "mongodb";

const s = (mmss) => { const [m, ss] = mmss.split(":").map(Number); return m * 60 + ss; };
// Ordens da história de Cosme Barbosa: uma ou duas por área, no nível do capítulo dela.
// `cosme`: a mesma ordem na voz de Cosme (modo Cosme, depois de aceitar no porão).
const ordens = [
  { codigo: "OS-001", titulo: "Arquivar fichas de entrada", ala: "RECEPÇÃO", descricao: "Separar as fichas por data. Uma delas é de 1868.", nivel: 1, xp: 30, duracao: s("00:10"), cosme: { titulo: "Ler as fichas dos que chegaram", descricao: "Procurar sobrenomes conhecidos." } },
  { codigo: "OS-002", titulo: "Contar os leitos", ala: "DORMITÓRIO", descricao: "Ronda das 03:00. Conte duas vezes.", nivel: 1, xp: 30, duracao: s("00:10"), cosme: { titulo: "Escolher a cama do fundo", descricao: "Ver quem dorme mais fundo." } },
  { codigo: "OS-003", titulo: "Ajudar no café", ala: "REFEITÓRIO", descricao: "Servir o café da manhã aos internos.", nivel: 1, xp: 40, duracao: s("00:15"), cosme: { titulo: "Observar quem come de cabeça baixa", descricao: "Os que não têm ninguém comem assim." } },
  { codigo: "OS-004", titulo: "Trocar a água dos leitos", ala: "INTERNAÇÃO", descricao: "Encher as moringas da observação.", nivel: 1, xp: 40, duracao: s("00:15"), cosme: { titulo: "Levar água a quem pede pouso", descricao: "Ninguém mais sobe a serra com água." } },
  { codigo: "OS-005", titulo: "Organizar a medicação", ala: "FARMÁCIA", descricao: "Conferir o estoque controlado. Há frascos sem rótulo.", nivel: 2, xp: 90, duracao: s("00:20"), cosme: { titulo: "Separar os frascos que ainda respondem", descricao: "Os outros, guardar no frio." } },
  { codigo: "OS-006", titulo: "Sessão de avaliação", ala: "CONSULTÓRIO", descricao: "Responder às perguntas do Dr. Aristoph. Manter contato visual.", nivel: 2, xp: 120, duracao: s("00:30"), cosme: { titulo: "Responder ao doutor com calma", descricao: "Ele confere. Homens que conferem servem." } },
  { codigo: "OS-007", titulo: "Recolher a roupa de cama", ala: "SUBSOLO", descricao: "Separar os lençóis da lavanderia. Alguns têm um pó azulado.", nivel: 4, xp: 180, duracao: s("00:35"), cosme: { titulo: "Procurar pó azul nos lençóis", descricao: "A Rita sempre achava." } },
  { codigo: "OS-008", titulo: "Ronda na Ala C", ala: "ALA C", descricao: "Verificar as portas do 2º andar. Cheiro de palha e de caixote novo.", nivel: 4, xp: 220, duracao: s("00:40"), cosme: { titulo: "Abrir os caixotes de Fortaleza", descricao: "Com cuidado. Há gente dentro." } },
  { codigo: "OS-009", titulo: "Apagar as velas", ala: "CAPELA", descricao: "Verificar se as velas estão apagadas. Elas voltam a acender.", nivel: 6, xp: 300, duracao: s("00:50"), cosme: { titulo: "Acender as velas", descricao: "O padre gostava delas acesas." } },
  { codigo: "OS-010", titulo: "Descer ao porão", ala: "ALA ZERO", descricao: "Contar os frascos da prateleira. Não responder se chamarem pelo nome.", nivel: 8, xp: 420, duracao: s("01:00"), cosme: { titulo: "Contar os frascos", descricao: "Sempre faltava um. Não falta mais." } },
  // Ato 2: Unidade Paracuru, capítulo 6 (XP por segundo de capítulo: 8).
  { codigo: "OP-01", titulo: "Recolher o que a maré trouxe", ala: "PRAIA", descricao: "Anotar de cada um o nome, a idade e o que falta.", nivel: 20, xp: 480, duracao: s("01:00") },
  { codigo: "OP-02", titulo: "Trocar a areia dos leitos", ala: "ENFERMARIA DAS DUNAS", descricao: "Os leitos ficam virados para o mar. Não virar.", nivel: 20, xp: 1440, duracao: s("03:00") },
  { codigo: "OP-03", titulo: "Devolver ao mar o que não é de ninguém", ala: "PRAIA", descricao: "Um chinelo, uma rede, um nome sem dono.", nivel: 20, xp: 2400, duracao: s("05:00") },
  // Capítulo 7 (XP por segundo: 10).
  { codigo: "OP-04", titulo: "Contar os barcos que voltaram", ala: "CAIS", descricao: "Conferir duas vezes, sem olhar no rosto.", nivel: 25, xp: 900, duracao: s("01:30") },
  { codigo: "OP-05", titulo: "Acender as velas de quem não voltou", ala: "CAPELA DOS NAVEGANTES", descricao: "Um dos ex-votos tem o seu nome.", nivel: 25, xp: 2400, duracao: s("04:00") },
  { codigo: "OP-06", titulo: "Medir a febre de quem saiu da água", ala: "ENFERMARIA DAS DUNAS", descricao: "Anotar a temperatura. Nunca passa de 34 graus.", nivel: 25, xp: 1200, duracao: s("02:00") },
].map((o) => ({ ...o, situacao: "pub", vezes: 0, autor: "Dr. Aristoph" }));

const cliente = new MongoClient(process.env.MONGODB_URI);
try {
  const db = (await cliente.connect()).db(process.env.MONGODB_DB || "marito");
  const col = db.collection("ordens");
  await col.createIndex({ codigo: 1 }, { unique: true });
  for (const o of ordens) {
    await col.updateOne({ codigo: o.codigo }, { $setOnInsert: { ...o, criadaEm: new Date() } }, { upsert: true });
  }
  // O próximo código gerado será OS-011.
  await db.collection("contadores").updateOne({ _id: "ordens" }, { $max: { valor: 10 } }, { upsert: true });
  console.log(`✔ ${ordens.length} ordens no banco.`);
} finally {
  await cliente.close();
}
