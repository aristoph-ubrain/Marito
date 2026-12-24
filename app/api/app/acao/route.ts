import * as acoes from "@/app/(paciente)/actions";
import { corpo, erro, json, opcoes, pacienteParaApp, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { sincronizarPaciente } from "@/lib/jogo";

export const OPTIONS = opcoes;

/**
 * As ações que o app pode pedir. São as mesmas do site: cada uma confere a sessão
 * (aqui, o token do app) e as regras no servidor.
 */
const ACOES = {
  distribuir: (a: unknown[]) => acoes.registrarAvaliacao(a[0] as Record<string, unknown>),
  foto: (a: unknown[]) => acoes.escolherFoto(a[0] as number),
  relato: (a: unknown[]) => acoes.editarRelato(a[0] as string),
  classe: (a: unknown[]) => acoes.escolherClasse(a[0]),
  dados: (a: unknown[]) => acoes.editarDados(a[0]),
  iniciar: (a: unknown[]) => acoes.iniciarMissao(a[0] as string),
  // A fila saiu (18/12/2026): versões antigas do app que ainda pedem "enfileirar" iniciam em paralelo.
  enfileirar: (a: unknown[]) => acoes.iniciarMissao(a[0] as string),
  tirarDaFila: (a: unknown[]) => acoes.removerDaFila(a[0] as number),
  interromper: (a: unknown[]) => acoes.interromperMissao(typeof a[0] === "string" ? a[0] : undefined),
  sincronizar: () => acoes.sincronizar(),
  irParaArea: (a: unknown[]) => acoes.entrarNaAla(a[0] as string),
  automacao: (a: unknown[]) => acoes.alternarAutomacao(a[0] as Parameters<typeof acoes.alternarAutomacao>[0], a[1] as boolean),
  plano: (a: unknown[]) => acoes.escolherPlano(a[0] as Parameters<typeof acoes.escolherPlano>[0]),
  lerPagina: () => acoes.lerPaginaNova(),
  invocar: () => acoes.invocarEntidade(),
  invocarTodas: () => acoes.invocarTodas(),
  acompanhante: (a: unknown[]) => acoes.escolherAcompanhante(a[0] as string | null),
  pedirConvivio: (a: unknown[]) => acoes.solicitarConvivio(a[0] as string),
  responderConvivio: (a: unknown[]) => acoes.responderConvivio(a[0] as string, a[1] as boolean),
  dispensarSugestao: (a: unknown[]) => acoes.dispensar(a[0] as string),
  escreverBilhete: (a: unknown[]) => acoes.escreverBilhete(a[0] as string, a[1] as string),
  rasgarBilhete: (a: unknown[]) => acoes.rasgar(a[0] as string),
  cienteAvisos: () => acoes.cienteAvisos(),
  escolherFinal: (a: unknown[]) => acoes.escolherFinal(a[0] as "aceitar" | "resistir"),
  // Ato 2: Unidade Paracuru.
  transferir: () => acoes.transferir(),
  trocarUnidade: (a: unknown[]) => acoes.trocarUnidade(a[0]),
  lerPaginaMar: () => acoes.lerPaginaNovaMar(),
  queimarMar: () => acoes.queimarFrascoMar(),
  queimarTodosMar: () => acoes.queimarTodosMar(),
} as const;

/**
 * POST { acao, args } (com token) → resultado da ação + o paciente atualizado.
 * O app aplica o paciente que volta: o servidor é quem decide.
 */
export async function POST(req: Request) {
  const prontuario = await prontuarioDoPedido(req);
  if (!prontuario) return SEM_TOKEN();
  const d = await corpo(req);
  const nome = typeof d.acao === "string" ? d.acao : "";
  if (!Object.hasOwn(ACOES, nome)) return erro("Ação desconhecida.");
  const args = Array.isArray(d.args) ? d.args : [];

  const resultado = await ACOES[nome as keyof typeof ACOES](args);
  if (!resultado.ok) return json({ ...resultado }, resultado.erro.startsWith("Sessão expirada") ? 401 : 200);

  const p = await sincronizarPaciente(prontuario);
  return json({ ...resultado, agora: Date.now(), paciente: p ? pacienteParaApp(p) : null });
}
