/**
 * Avisos internos do paciente (relatório de ausência do app): o que mudou desde o último "CIENTE".
 */
import { naoLidos } from "./bilhetes";
import { colecaoConvivio } from "./convivio";
import { banco, umaVez } from "./db";
import { buscarPaciente, colecaoPacientes } from "./pacientes";
import { dataCurta, diaBrasilia, horaBrasilia } from "./regras";
import { autorDosPapeis, capituloDoPaciente } from "./capitulos-base";

export type Aviso = {
  tipo: "missao" | "nivel" | "capitulo" | "papel" | "sal" | "convivio" | "bilhete" | "classe" | "equipe" | "area";
  texto: string;
  detalhe?: string;
  /** Tela do app que trata do assunto. */
  href: string;
};
export type Avisos = { desde: string; itens: Aviso[]; linha0317: string | null };

async function colecaoAreas() {
  const col = (await banco()).collection<{ em: Date; texto: string }>("avisos_areas");
  await umaVez("idx:avisos_areas", () => col.createIndex({ em: 1 }, { expireAfterSeconds: 14 * 24 * 60 * 60 }));
  return col;
}

/** Chamado quando a coordenação muda uma área (vale para todos os pacientes). */
export async function registrarAvisosArea(textos: string[]) {
  if (!textos.length) return;
  const agora = new Date();
  await (await colecaoAreas()).insertMany(textos.map((texto) => ({ em: agora, texto })));
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const dois = (n: number) => String(n).padStart(2, "0");

/**
 * Relatório de ausência: o que aconteceu desde o último "CIENTE" (missões que terminaram com o app
 * fechado, níveis, capítulo novo, papéis, frascos, convívio, bilhetes, reclassificação, anotações).
 */
export async function listarAvisos(eu: string): Promise<Avisos | null> {
  const p = await buscarPaciente(eu);
  if (!p) return null;
  const desde = new Date(p.avisosVistosEm ?? p.criadoEm);
  const agora = new Date();
  const itens: Aviso[] = [];

  // Do livro de ocorrências: missões concluídas, níveis e capítulos desde então.
  const registros = await (await banco())
    .collection<{ prontuario: string; em: Date; tipo: string; codigo: string; texto: string; xp?: number; vezes?: number }>("historico")
    .find({ prontuario: eu, em: { $gt: desde } }, { projection: { _id: 0 } })
    .toArray();
  const missoes = registros.filter((r) => r.tipo === "os");
  if (missoes.length) {
    const vezes = missoes.reduce((s, r) => s + (r.vezes ?? 1), 0);
    const xp = missoes.reduce((s, r) => s + (r.xp ?? 0), 0);
    itens.push({ tipo: "missao", texto: plural(vezes, "ordem concluída", "ordens concluídas"), detalhe: `+${xp.toLocaleString("pt-BR")} XP`, href: "/missoes" });
  }
  const niveis = registros.filter((r) => r.codigo.startsWith("EV-N"));
  if (niveis.length) itens.push({ tipo: "nivel", texto: `Nível ${dois(p.nivel)}`, detalhe: plural(niveis.length * 3, "ponto de atributo novo", "pontos de atributo novos"), href: "/atributos" });
  for (const c of registros.filter((r) => r.codigo.startsWith("CAP-")).sort((a, b) => +a.em - +b.em))
    itens.push({ tipo: "capitulo", texto: c.texto.split(". ")[0], detalhe: c.texto.split(". ").slice(1).join(". "), href: "/missoes" });

  // Classificação.
  if (p.classeEm && new Date(p.classeEm) > desde) {
    itens.push({ tipo: "classe", texto: `Reclassificação: ${p.classeAnterior ?? "—"} → ${p.classe}`, detalhe: p.classeMotivo, href: "/ficha" });
  }

  // Papéis de Cosme achados nas ordens.
  const achadas = p.paginas.filter((x) => new Date(x.em) > desde);
  if (achadas.length) {
    itens.push({
      tipo: "papel",
      texto: plural(achadas.length, `papel de ${autorDosPapeis(capituloDoPaciente(p))} encontrado`, `papéis de ${autorDosPapeis(capituloDoPaciente(p))} encontrados`),
      detalhe: achadas.map((x) => `Pág. ${dois(x.n)} · ${x.area}`).join(" · "),
      href: "/papeis",
    });
  }

  // Frascos de sais achados nas ordens.
  const frascos = p.luasRecebidas.filter((x) => new Date(x.em) > desde).reduce((s, x) => s + x.qtd, 0);
  if (frascos) itens.push({ tipo: "sal", texto: plural(frascos, "frasco de pó azulado achado", "frascos de pó azulado achados"), detalhe: `Guardados: ${p.luas}`, href: "/sais" });

  // Convívio: pedidos recebidos e pedidos meus aceitos (e o 0112, que insiste até a escolha final).
  const conv = await colecaoConvivio();
  const [recebidos, aceitos] = await Promise.all([
    conv.find({ para: eu, estado: "pendente", criadoEm: { $gt: desde } }).toArray(),
    conv.find({ de: eu, estado: "aceito", aceitoEm: { $gt: desde } }).toArray(),
  ]);
  const nomes = async (ids: string[]) =>
    ids.length ? (await (await colecaoPacientes()).find({ prontuario: { $in: ids } }, { projection: { _id: 0, nome: 1 } }).toArray()).map((d) => d.nome.split(" ")[0]) : [];
  const pedidos = await nomes(recebidos.map((v) => v.de));
  if (!p.final && !p.aceitou0112 && p.recusou0112 !== diaBrasilia(agora)) pedidos.push("████████");
  if (pedidos.length) itens.push({ tipo: "convivio", texto: plural(pedidos.length, "pedido de convívio", "pedidos de convívio"), detalhe: pedidos.join(" · "), href: "/convivio" });
  if (aceitos.length) {
    const quem = await nomes(aceitos.map((v) => v.para));
    itens.push({ tipo: "convivio", texto: `${quem.join(", ")} ${aceitos.length === 1 ? "aceitou" : "aceitaram"} seu convívio`, href: "/convivio" });
  }

  // Bilhetes ainda não lidos.
  const bilhetes = await naoLidos(eu);
  if (bilhetes) itens.push({ tipo: "bilhete", texto: plural(bilhetes, "bilhete não lido", "bilhetes não lidos"), href: "/bilhetes" });

  // Áreas: mudanças feitas pela coordenação.
  const areas = await (await colecaoAreas()).find({ em: { $gt: desde } }).sort({ em: -1 }).limit(6).toArray();
  if (areas.length) itens.push({ tipo: "area", texto: [...new Set(areas.map((a) => a.texto))].join(" · "), href: "/areas" });

  // Anotações novas na ficha (Dr. Aristoph).
  const notas = p.anotacoes.filter((a) => new Date(a.em) > desde);
  if (notas.length) {
    const ultima = notas[notas.length - 1];
    itens.push({ tipo: "equipe", texto: `${plural(notas.length, "anotação nova", "anotações novas")} na sua ficha`, detalhe: `${ultima.autor}, ${dataCurta(new Date(ultima.em))} ${horaBrasilia(new Date(ultima.em))}`, href: "/ficha" });
  }

  return {
    desde: `${dataCurta(desde)}, ${horaBrasilia(desde)}`,
    itens,
    // Narrativa: depois das 03:17 do dia (e antes da escolha no porão).
    linha0317: !p.final && horaBrasilia(agora) >= "03:17" ? "03:17 · Seu prontuário foi consultado." : null,
  };
}

export async function marcarAvisosVistos(eu: string) {
  await (await colecaoPacientes()).updateOne({ prontuario: eu }, { $set: { avisosVistosEm: new Date() } });
}
