// Apaga todos os pacientes, MENOS os prontuários informados, e o que é só deles
// (histórico, convívio, bilhetes e sugestões dispensadas). Ordens, áreas, textos e a equipe ficam.
// Uso (PowerShell ou terminal):
//   npm run db:apagar-pacientes 9938 9383
// Mostra o que será apagado e pede confirmação (digite APAGAR). Não há como desfazer.
import { createInterface } from "node:readline/promises";
import { stdin, stdout, argv } from "node:process";
import { MongoClient } from "mongodb";

const manter = [...new Set(argv.slice(2).filter((a) => /^\d{4}$/.test(a)))];
if (!manter.length) {
  console.log("✘ Informe os prontuários que ficam, por exemplo: npm run db:apagar-pacientes 9938 9383");
  console.log("  (para apagar todos, use npm run db:resetar)");
  process.exit(1);
}

const cliente = new MongoClient(process.env.MONGODB_URI);
try {
  const db = (await cliente.connect()).db(process.env.MONGODB_DB || "marito");
  const pacientes = db.collection("pacientes");

  // Os que ficam precisam existir: um número digitado errado apagaria quem devia ficar.
  const ficam = await pacientes.find({ prontuario: { $in: manter } }, { projection: { _id: 0, prontuario: 1, nome: 1 } }).toArray();
  const faltam = manter.filter((n) => !ficam.some((p) => p.prontuario === n));
  if (faltam.length) {
    console.log(`✘ Prontuário(s) não encontrado(s): ${faltam.join(", ")}. Nada foi apagado.`);
    process.exit(1);
  }

  const saem = await pacientes.find({ prontuario: { $nin: manter } }, { projection: { _id: 0, prontuario: 1, nome: 1 } }).sort({ prontuario: 1 }).toArray();
  const ids = saem.map((p) => p.prontuario);
  const deles = (campos) => ({ $or: campos.map((c) => ({ [c]: { $in: ids } })) });
  const alvos = [
    ["historico", { prontuario: { $in: ids } }],
    ["convivio", deles(["de", "para"])],
    ["bilhetes", deles(["de", "para"])],
    ["sugestoes_dispensadas", deles(["eu", "outro"])],
  ];

  console.log("\nBanco: " + (process.env.MONGODB_DB || "marito"));
  console.log(`\nFICAM (${ficam.length}):`);
  for (const p of ficam) console.log(`  ✔ ${p.prontuario} · ${p.nome}`);
  console.log(`\nSERÃO APAGADOS (${saem.length}):`);
  for (const p of saem.slice(0, 40)) console.log(`  - ${p.prontuario} · ${p.nome}`);
  if (saem.length > 40) console.log(`  … e mais ${saem.length - 40}`);
  if (!saem.length) {
    console.log("  (ninguém: só existem os que ficam)");
    process.exit(0);
  }
  console.log("\nE também, só desses pacientes:");
  for (const [c, filtro] of alvos) console.log(`  - ${c.padEnd(22)} ${await db.collection(c).countDocuments(filtro)} documento(s)`);
  console.log("\nOrdens, áreas, classes, textos e contas da coordenação não mudam.");
  console.log("Isto não pode ser desfeito.");

  const rl = createInterface({ input: stdin, output: stdout });
  const resposta = (await rl.question("Digite APAGAR para confirmar: ")).trim();
  rl.close();
  if (resposta !== "APAGAR") {
    console.log("✘ Cancelado. Nada foi apagado.");
    process.exit(0);
  }

  const r = await pacientes.deleteMany({ prontuario: { $in: ids } });
  console.log(`✔ ${r.deletedCount} paciente(s) apagado(s).`);
  for (const [c, filtro] of alvos) {
    const x = await db.collection(c).deleteMany(filtro);
    console.log(`✔ ${c}: ${x.deletedCount} documento(s) apagado(s).`);
  }
  console.log("\nQuem ficou continua com tudo. Pedidos e bilhetes trocados com os apagados sumiram junto.");
} finally {
  await cliente.close();
}
