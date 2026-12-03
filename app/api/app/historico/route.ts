import { anotacaoDoDia, previsaoDeAmanha } from "@/app/(paciente)/historico/fantasma";
import { alaAcessivel, listarAlas } from "@/lib/alas";
import { erro, json, opcoes, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { listarHistorico } from "@/lib/historico";
import { sincronizarPaciente } from "@/lib/jogo";
import { montarDias } from "@/lib/livro";
import { dataCurta, diaBrasilia, horaBrasilia } from "@/lib/regras";

export const OPTIONS = opcoes;

/** GET (com token) → livro de ocorrências, montado como no site (com as anotações do 0112). */
export async function GET(req: Request) {
  const prontuario = await prontuarioDoPedido(req);
  if (!prontuario) return SEM_TOKEN();
  const p = await sincronizarPaciente(prontuario);
  if (!p) return erro("Paciente não encontrado.", 404);
  const [registros, alas] = await Promise.all([listarHistorico(p.prontuario, 1000), listarAlas()]);
  const agora = new Date();
  const hoje = diaBrasilia(agora);
  const amanha = new Date(agora.getTime() + 24 * 60 * 60 * 1000);

  const dias = montarDias(registros, p.anotacoes, agora);
  const passou0317 = horaBrasilia(agora) >= "03:17";
  // Depois da escolha no porão, o 0112 deixa só a última linha (no dia da escolha) e para de prever.
  const diaFinal = p.finalEm ? diaBrasilia(new Date(p.finalEm)) : null;
  for (const d of dias) {
    if (d.chave === hoje && !passou0317 && d.chave !== diaFinal) continue;
    if (diaFinal && d.chave > diaFinal) continue;
    d.registros.push(
      diaFinal && d.chave === diaFinal
        ? { hora: "03:17", tipo: "fa", codigo: "0112", texto: p.final === "cosme" ? "obrigado pelo corpo" : "████ ███ ████. a contagem fecha" }
        : anotacaoDoDia(d.chave, p.prontuario),
    );
    d.registros.sort((a, b) => b.hora.localeCompare(a.hora));
  }
  if (dias.length >= 3) dias.splice(dias.length - 1, 0, { chave: "rasgo", data: "FOLHAS AUSENTES", rasgado: true, registros: [] });
  if (!p.final) dias.unshift({ chave: "amanha", data: dataCurta(amanha), registros: [previsaoDeAmanha(diaBrasilia(amanha), p.prontuario)] });

  const missoes = Object.values(p.concluidas).reduce((s, n) => s + n, 0);
  const areasLiberadas = alas.filter((a) => !a.secreta && alaAcessivel(a, p.nivel)).length;
  return json({ ok: true, resumo: { nivel: p.nivel, xpTotal: p.xpTotal, missoes, areasLiberadas }, dias });
}
