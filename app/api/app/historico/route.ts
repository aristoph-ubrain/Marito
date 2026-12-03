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
  for (const d of dias) {
    if (d.chave === hoje && !passou0317) continue;
    d.registros.push(anotacaoDoDia(d.chave, p.prontuario));
    d.registros.sort((a, b) => b.hora.localeCompare(a.hora));
  }
  if (dias.length >= 3) dias.splice(dias.length - 1, 0, { chave: "rasgo", data: "FOLHAS AUSENTES", rasgado: true, registros: [] });
  dias.unshift({ chave: "amanha", data: dataCurta(amanha), registros: [previsaoDeAmanha(diaBrasilia(amanha), p.prontuario)] });

  const missoes = Object.values(p.concluidas).reduce((s, n) => s + n, 0);
  const areasLiberadas = alas.filter((a) => !a.secreta && alaAcessivel(a, p.nivel)).length;
  return json({ ok: true, resumo: { nivel: p.nivel, xpTotal: p.xpTotal, missoes, areasLiberadas }, dias });
}
