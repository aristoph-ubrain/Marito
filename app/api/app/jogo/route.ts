import { alaAcessivel, listarAlas } from "@/lib/alas";
import { erro, json, opcoes, pacienteParaApp, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { revelaAlaZero } from "@/lib/habilidades";
import { sincronizarPaciente } from "@/lib/jogo";
import { listarMissoesPublicadas } from "@/lib/ordens";

export const OPTIONS = opcoes;

/** Nome da ala secreta se revela letra a letra a partir do nível 6 (igual ao site). */
function nomeSecreto(nome: string, nivel: number) {
  const n = Math.max(0, nivel - 5);
  return nome.slice(0, 4) + nome.slice(4).split("").map((c, i) => (i < n ? c : "█")).join("");
}

/**
 * GET (com token) → tudo o que o app guarda para jogar: paciente, quadro de missões e áreas.
 * O app chama ao abrir e depois de cada ação; entre uma e outra, joga com esta cópia.
 */
export async function GET(req: Request) {
  const prontuario = await prontuarioDoPedido(req);
  if (!prontuario) return SEM_TOKEN();
  const [p, alas, missoes] = await Promise.all([sincronizarPaciente(prontuario), listarAlas(), listarMissoesPublicadas()]);
  if (!p) return erro("Paciente não encontrado.", 404);

  const ve = revelaAlaZero(p.atributos);
  const areas = alas.map((a) => {
    const acessivel = alaAcessivel(a, p.nivel);
    const escondida = !!a.secreta && !ve && !acessivel;
    return {
      id: a.id,
      nome: a.secreta && !ve ? nomeSecreto(a.nome, p.nivel) : a.nome,
      sub: a.sub,
      nivel: a.secreta && !ve && !acessivel ? 0 : a.nivel,
      interditada: a.situacao === "interditada",
      secreta: !!a.secreta,
      acessivel,
      ocorrencias: escondida ? ["Registro inexistente."] : a.ocorrencias,
      missoes: a.secreta ? null : missoes.filter((m) => m.local === a.nome).length,
    };
  });
  // Missões da ala secreta só aparecem para quem já tem acesso.
  const secretas = new Set(alas.filter((a) => a.secreta && !alaAcessivel(a, p.nivel)).map((a) => a.nome));

  return json({
    ok: true,
    agora: Date.now(),
    paciente: pacienteParaApp(p),
    missoes: missoes.filter((m) => !secretas.has(m.local)),
    areas,
  });
}
