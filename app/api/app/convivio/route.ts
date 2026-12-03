import { json, opcoes, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { naoLidos } from "@/lib/bilhetes";
import { listarConvivio, sugerirConvivio } from "@/lib/convivio";

export const OPTIONS = opcoes;

/** As cores do site vêm como variáveis CSS; o app recebe a cor de verdade. */
const CORES: Record<string, string> = {
  "var(--color-verde)": "#2f5d46",
  "var(--color-tinta-suave)": "#5e5344",
  "var(--color-tinta)": "#2b2620",
  "var(--color-carimbo)": "#8a3b2e",
};
const cor = (c: string) => CORES[c] ?? c;

/** GET (com token) → amigos (fichas públicas), pedidos recebidos e enviados, sugestões e bilhetes não lidos. */
export async function GET(req: Request) {
  const eu = await prontuarioDoPedido(req);
  if (!eu) return SEM_TOKEN();
  const [{ amigos, recebidos, enviados }, sugestoes, bilhetes] = await Promise.all([listarConvivio(eu), sugerirConvivio(eu), naoLidos(eu)]);
  return json({
    ok: true,
    amigos: amigos.map((a) => ({ ...a, cor: cor(a.cor), classeCor: cor(a.classeCor) })),
    recebidos,
    enviados,
    sugestoes,
    bilhetesNaoLidos: bilhetes,
  });
}
