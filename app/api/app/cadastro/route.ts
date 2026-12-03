import { cadastrarPaciente } from "@/app/(acesso)/actions";
import { corpo, emitirToken, erro, json, opcoes, pacienteParaApp, texto } from "@/lib/app-api";
import { sincronizarPaciente } from "@/lib/jogo";

export const OPTIONS = opcoes;

/**
 * POST { nome, idade, sexo, altura, nacionalidade, profissao, relato, senha, senha2, termo }
 * → { ok, prontuario, quarto, token, paciente }. Mesmas regras do cadastro web (validação e limite por IP).
 */
export async function POST(req: Request) {
  const d = await corpo(req);
  const r = await cadastrarPaciente({
    nome: texto(d.nome),
    idade: texto(d.idade),
    sexo: texto(d.sexo),
    altura: texto(d.altura),
    nacionalidade: texto(d.nacionalidade),
    profissao: texto(d.profissao),
    relato: texto(d.relato),
    senha: texto(d.senha),
    senha2: texto(d.senha2),
    termo: d.termo === true,
  });
  if (!r.ok) return erro(r.erro);
  const p = await sincronizarPaciente(r.prontuario);
  if (!p) return erro("Não foi possível abrir o prontuário.", 500);
  return json({ ok: true, prontuario: r.prontuario, quarto: r.quarto, token: await emitirToken(r.prontuario), paciente: pacienteParaApp(p), agora: Date.now() }, 201);
}
