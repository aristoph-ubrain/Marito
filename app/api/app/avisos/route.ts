import { listarAvisos } from "@/lib/avisos";
import { erro, json, opcoes, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { sincronizarPaciente } from "@/lib/jogo";

export const OPTIONS = opcoes;

/** GET (com token) → relatório de ausência: o que aconteceu desde o último "ciente". */
export async function GET(req: Request) {
  const eu = await prontuarioDoPedido(req);
  if (!eu) return SEM_TOKEN();
  await sincronizarPaciente(eu); // missões que terminaram com o app fechado entram no relatório
  const avisos = await listarAvisos(eu);
  if (!avisos) return erro("Paciente não encontrado.", 404);
  return json({ ok: true, ...avisos });
}
