import { consumir, ipAtual, zerar } from "@/lib/limite";
import { corpo, emitirToken, erro, json, opcoes, pacienteParaApp, texto } from "@/lib/app-api";
import { sincronizarPaciente } from "@/lib/jogo";
import { autenticarPaciente } from "@/lib/pacientes";

export const OPTIONS = opcoes;

/** POST { prontuario, senha } → { ok, token, paciente }. Mesmos limites de tentativa do login web. */
export async function POST(req: Request) {
  const d = await corpo(req);
  const prontuario = texto(d.prontuario).trim();
  const senha = texto(d.senha);
  if (!/^\d{4}$/.test(prontuario)) return erro("O prontuário tem 4 dígitos.");
  if (!senha) return erro("Preencha o prontuário e a senha.");

  const chaves = [`login:p:${prontuario}`, `login:ip:${await ipAtual()}`];
  const [porConta, porIp] = await Promise.all([consumir(chaves[0], 8, 15 * 60), consumir(chaves[1], 30, 15 * 60)]);
  if (!porConta || !porIp) return erro("Muitas tentativas. Aguarde 15 minutos.", 429);

  const p = await autenticarPaciente(prontuario, senha);
  if (!p) return erro("Prontuário ou senha incorretos.", 401);
  await zerar(chaves[0]);

  const atual = await sincronizarPaciente(p.prontuario);
  if (!atual) return erro("Paciente não encontrado.", 404);
  return json({ ok: true, token: await emitirToken(p.prontuario), paciente: pacienteParaApp(atual), agora: Date.now() });
}
