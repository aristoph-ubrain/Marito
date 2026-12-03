import { json, opcoes, pacienteParaApp, prontuarioDoPedido, SEM_TOKEN, erro } from "@/lib/app-api";
import { sincronizarPaciente } from "@/lib/jogo";

export const OPTIONS = opcoes;

/** GET (com token) → { ok, paciente, agora }. Aplica as pendências (missões concluídas, bônus diário…) antes de responder. */
export async function GET(req: Request) {
  const prontuario = await prontuarioDoPedido(req);
  if (!prontuario) return SEM_TOKEN();
  const p = await sincronizarPaciente(prontuario);
  if (!p) return erro("Paciente não encontrado.", 404);
  return json({ ok: true, paciente: pacienteParaApp(p), agora: Date.now() });
}
