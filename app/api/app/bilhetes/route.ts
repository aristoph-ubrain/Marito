import { json, opcoes, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { BILHETES_POR_DIA, enviadosHoje, LIMITE_BILHETE, listarBilhetes, marcarLidos } from "@/lib/bilhetes";
import { listarConvivio } from "@/lib/convivio";

export const OPTIONS = opcoes;

/** GET (com token) → bilhetes recebidos e enviados, amigos para escrever e quantos restam hoje. Marca os recebidos como lidos. */
export async function GET(req: Request) {
  const eu = await prontuarioDoPedido(req);
  if (!eu) return SEM_TOKEN();
  const [{ recebidos, enviados }, { amigos }, hoje] = await Promise.all([listarBilhetes(eu), listarConvivio(eu), enviadosHoje(eu)]);
  await marcarLidos(eu); // lista primeiro (para mostrar o "não lido"), depois marca
  return json({
    ok: true,
    recebidos,
    enviados,
    amigos: amigos.filter((a) => a.prontuario !== "0112").map((a) => ({ prontuario: a.prontuario, nome: a.nome })),
    restam: Math.max(0, BILHETES_POR_DIA - hoje),
    limite: LIMITE_BILHETE,
  });
}
