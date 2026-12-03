import { json, opcoes, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { buscarPacientes } from "@/lib/convivio";

export const OPTIONS = opcoes;

/** GET ?q= (com token) → até 8 pacientes pelo nome ou nº do prontuário, com o estado do vínculo. */
export async function GET(req: Request) {
  const eu = await prontuarioDoPedido(req);
  if (!eu) return SEM_TOKEN();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 40);
  return json({ ok: true, resultados: q.length < 2 ? [] : await buscarPacientes(eu, q) });
}
