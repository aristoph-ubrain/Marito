"use server";

import { capituloDoPaciente, nomeDoReduzido } from "@/lib/capitulos";
import { revalidatePath } from "next/cache";
import { alaAcessivel, listarAlas } from "@/lib/alas";
import { CHAVES, ehChave, nomeDe, type ChaveAtributo } from "@/lib/atributos";
import { buscarPacientes, colecaoConvivio, dispensarSugestao, idVinculo, type EstadoVinculo, type PacientePublico } from "@/lib/convivio";
import { MongoServerError } from "mongodb";
import { prontuarioDaSessao } from "@/lib/dal";
import { calcularPendencias, ganharXp, mutarPaciente } from "@/lib/jogo";
import { buscarOrdem, nivelDaOrdem } from "@/lib/ordens";
import { buscarPaciente } from "@/lib/pacientes";
import { registrar } from "@/lib/historico";
import { listarAvisos, marcarAvisosVistos, type Avisos } from "@/lib/avisos";
import { colecaoPacientes } from "@/lib/pacientes";
import { ehFotoJogo, fotoDoSal, fotoLiberada } from "@/lib/fotos-mar";
import { LIMITE_RELATO, validarIdentificacao, validarRelato } from "@/lib/cadastro";
import { classesRecebidas, receberClasse } from "@/lib/classes-recebidas";
import { enviarBilhete, LIMITE_BILHETE, rasgarBilhete } from "@/lib/bilhetes";
import { BONUS_PRIMEIRA_VISITA_ALA, diaBrasilia, dois } from "@/lib/regras";
import {
  AUTOMACOES,
  automacaoLiberada,
  duracaoComHabilidade,
  ehAutomacao,
  TAMANHO_FILA,
  vagasDe,
  xpComHabilidade,
  type Automacao,
  type Plano,
} from "@/lib/habilidades";
import type { Ordem } from "@/lib/ordens";
import type { PacienteJogo } from "@/lib/pacientes";
import {
  AREA_CHEGADA,
  CAPITULO_CHEGADA,
  CAPITULOS_MAR,
  celesteGarantida,
  CLASSE_PARACURU,
  diagnosticoMar,
  ehSalMar,
  MOTIVO_PARACURU,
  motivoSemTransferencia,
  SAIS_MAR,
  SAL_CELESTE,
  sortearSalMar,
  unidadeDaArea,
  type RaridadeMar,
} from "@/lib/paracuru-base";
import { ehEntidade, ENTIDADES_ORIGINAIS, listarEntidades, sortearEntidade, type Raridade } from "@/lib/entidades";
import { AUTOR_MEDICO, CLASSE_COSME, CLASSE_LIBERTO, DIAGNOSTICO_FINAL, NOTA_FINAL, padreGarantido, podeEscolher, REDUZIDO_PADRE } from "@/lib/aristoph";

export type Resposta = { ok: true; msg?: string } | { ok: false; erro: string };
const SEM_SESSAO: Resposta = { ok: false, erro: "Sessão expirada. Entre novamente." };

/* ---------- Atributos ---------- */

export async function registrarAvaliacao(alocacao: Record<string, unknown>): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;

  const valores: Partial<Record<ChaveAtributo, number>> = {};
  for (const [k, v] of Object.entries(alocacao ?? {})) {
    if (!ehChave(k) || typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 1000)
      return { ok: false, erro: "Distribuição inválida." };
    if (v > 0) valores[k] = v;
  }
  const total = Object.values(valores).reduce((s, n) => s + (n ?? 0), 0);
  if (total === 0) return { ok: false, erro: "Nenhum ponto distribuído." };

  const r = await mutarPaciente(prontuario, (p, agora) => {
    if (total > p.pontos) return { erro: "Pontos insuficientes. Recarregue a página." };
    const atributos = { ...p.atributos };
    for (const c of CHAVES) atributos[c] += valores[c] ?? 0;
    const resumo = CHAVES.filter((c) => valores[c]).map((c) => `+${valores[c]} ${nomeDe(c)}`).join(", ");
    return {
      set: { atributos, pontos: p.pontos - total, ultimaDistribuicao: valores },
      historico: [{ em: agora, tipo: "ev", codigo: "EV-AV", texto: `Avaliação registrada: ${resumo}.` }],
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true, msg: "Avaliação registrada." };
}

/* ---------- Foto da ficha ---------- */

export async function escolherFoto(opcao: number): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  if (!ehFotoJogo(opcao)) return { ok: false, erro: "Opção de foto inválida." };
  const col = await colecaoPacientes();
  if (opcao > 10) {
    const p = await col.findOne({ prontuario }, { projection: { saisMar: 1 } });
    if (!p || !fotoLiberada(p, opcao)) return { ok: false, erro: "Essa foto ainda está no mar." };
  }
  await col.updateOne({ prontuario }, { $set: { foto: opcao } });
  revalidatePath("/", "layout");
  return { ok: true };
}

/** O paciente reescreve o próprio relato de entrada (o diagnóstico continua com a coordenação). */
export async function editarRelato(texto: string): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const relato = typeof texto === "string" ? texto.replace(/\r\n/g, "\n").trim() : "";
  const erro = validarRelato(relato);
  if (erro) return { ok: false, erro };
  const r = await (await colecaoPacientes()).updateOne({ prontuario }, { $set: { relato: relato.slice(0, LIMITE_RELATO) } });
  if (!r.matchedCount) return SEM_SESSAO;
  if (r.modifiedCount) await registrar(prontuario, [{ em: new Date(), tipo: "ev", codigo: "RL", texto: "Relato de entrada reescrito pelo paciente." }]);
  revalidatePath("/ficha");
  revalidatePath("/historico");
  revalidatePath("/coordenacao/pacientes");
  return { ok: true, msg: "Relato atualizado." };
}

/** O carimbo da ficha: o paciente escolhe entre as classes que já recebeu (a história não muda). */
export async function escolherClasse(nome: unknown): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  if (typeof nome !== "string" || !nome) return { ok: false, erro: "Classe inválida." };
  const r = await mutarPaciente(prontuario, (p) => {
    if (!classesRecebidas(p).some((c) => c.nome === nome)) return { erro: "Você ainda não recebeu esta classe." };
    const exibida = nome === p.classe ? null : nome;
    if ((p.classeExibida ?? null) === exibida) return null;
    return { set: { classeExibida: exibida } };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true, msg: `Carimbo da ficha: ${nome}.` };
}

/** O paciente corrige os próprios dados pessoais (prontuário, leito e internação não mudam). */
export async function editarDados(d: unknown): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const x = (d ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof x[k] === "string" ? (x[k] as string) : typeof x[k] === "number" ? String(x[k]) : "");
  const v = validarIdentificacao({ nome: s("nome"), idade: s("idade"), sexo: s("sexo"), altura: s("altura").replace(/\s*m$/, ""), nacionalidade: s("nacionalidade"), profissao: s("profissao") });
  if (typeof v === "string") return { ok: false, erro: v };
  const col = await colecaoPacientes();
  const antes = await col.findOne({ prontuario }, { projection: { _id: 0, nome: 1, idade: 1, sexo: 1, altura: 1, nacionalidade: 1, profissao: 1 } });
  if (!antes) return SEM_SESSAO;
  const rotulos: Record<keyof typeof v, string> = { nome: "nome", idade: "idade", sexo: "sexo", altura: "altura", nacionalidade: "nacionalidade", profissao: "profissão" };
  const mudou = (Object.keys(v) as (keyof typeof v)[]).filter((k) => String(antes[k]) !== String(v[k]));
  if (!mudou.length) return { ok: true, msg: "Nada mudou." };
  await col.updateOne({ prontuario }, { $set: v });
  await registrar(prontuario, [{ em: new Date(), tipo: "ev", codigo: "DP", texto: `Dados pessoais corrigidos pelo paciente: ${mudou.map((k) => rotulos[k]).join(", ")}.` }]);
  revalidatePath("/", "layout");
  return { ok: true, msg: "Dados atualizados." };
}

/* ---------- Missões ---------- */

/** Confere se o paciente pode fazer a ordem agora (ala e nível). */
function podeFazer(ordem: Ordem, ala: Awaited<ReturnType<typeof listarAlas>>[number] | undefined, p: Pick<PacienteJogo, "nivel" | "paginas">): string | null {
  if (!ala) return "Ala da ordem não encontrada. Procure a coordenação.";
  if (!alaAcessivel(ala, p)) return `Acesso à ${ala.nome} não autorizado.`;
  if (p.nivel < nivelDaOrdem(ordem)) return `Nível insuficiente: esta ordem pede nível ${dois(nivelDaOrdem(ordem))}.`;
  return null;
}

/** A ordem como entra em curso ou na fila: duração e XP com as habilidades do paciente. */
const comHabilidades = (ordem: Ordem, p: Pick<PacienteJogo, "atributos" | "concluidas">) => ({
  codigo: ordem.codigo,
  ala: ordem.ala,
  titulo: ordem.titulo,
  duracao: duracaoComHabilidade(ordem.duracao, p.atributos),
  // Arquivo (CON): o bônus cresce com as conclusões desta ordem.
  xp: xpComHabilidade(ordem.xp, ordem.duracao, p.atributos, p.concluidas[ordem.codigo] ?? 0),
  xpBase: ordem.xp,
  duracaoBase: ordem.duracao,
});

async function ordemPublicada(codigo: unknown) {
  if (typeof codigo !== "string") return null;
  const ordem = await buscarOrdem(codigo);
  if (!ordem || ordem.situacao !== "pub") return null;
  const ala = (await listarAlas()).find((a) => a.nome === ordem.ala);
  return { ordem, ala };
}

export async function iniciarMissao(codigo: string): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const achada = await ordemPublicada(codigo);
  if (!achada) return { ok: false, erro: "Esta ordem não está mais disponível." };
  const { ordem, ala } = achada;

  const r = await mutarPaciente(prontuario, (p, agora, ctx) => {
    // Aplica primeiro o que estiver pendente (missão anterior terminada, virada do dia).
    const pend = calcularPendencias(p, agora, ctx);
    const ok = pend && !("erro" in pend) ? pend : null;
    const atual = ok ? { ...p, ...ok.set } : p;

    // VIT 10: até 3 missões ao mesmo tempo (diferentes); sem ela, uma por vez.
    const rodando = [atual.emCurso, ...atual.paralelas].filter((x): x is NonNullable<typeof x> => !!x);
    if (rodando.some((x) => x.codigo === ordem.codigo)) return { erro: "Esta ordem já está em andamento." };
    const vagas = vagasDe(atual.atributos);
    if (rodando.length >= vagas) return { erro: vagas > 1 ? `Já há ${vagas} atividades em andamento.` : "Já existe uma atividade em andamento." };
    if (unidadeDaArea(ordem.ala) !== atual.unidade) return { erro: "Esta ordem é da outra unidade. Troque a unidade em ÁREAS." };
    const erro = podeFazer(ordem, ala, atual);
    if (erro) return { erro };
    const lista = [...rodando, { ...comHabilidades(ordem, atual), inicio: agora }];

    return {
      set: { ...(ok?.set ?? {}), vistoEm: agora, emCurso: lista[0], paralelas: lista.slice(1) },
      historico: ok?.historico,
      depois: ok?.depois,
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  if (ala) await visitar(prontuario, ala.nome);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Põe a ordem na fila (VIT 10). Sem nada em andamento, ela começa na hora. */
export async function enfileirarMissao(codigo: string): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const achada = await ordemPublicada(codigo);
  if (!achada) return { ok: false, erro: "Esta ordem não está mais disponível." };
  const { ordem, ala } = achada;
  let comecar = false;
  const r = await mutarPaciente(prontuario, (p, agora, ctx) => {
    comecar = false;
    const pend = calcularPendencias(p, agora, ctx);
    const ok = pend && !("erro" in pend) ? pend : null;
    const atual = ok ? { ...p, ...ok.set } : p;
    if (!automacaoLiberada("fila", atual.atributos)) return { erro: "A fila de ordens abre com Vitalidade 10." };
    if (!atual.automacoes.fila) return { erro: "Ligue a fila de ordens em ATRIBUTOS." };
    if (!atual.emCurso) {
      comecar = true;
      return null;
    }
    if (atual.fila.length >= TAMANHO_FILA) return { erro: `A fila já tem ${TAMANHO_FILA} ordens.` };
    const erro = podeFazer(ordem, ala, atual);
    if (erro) return { erro };
    return { set: { ...(ok?.set ?? {}), fila: [...atual.fila, comHabilidades(ordem, atual)] }, historico: ok?.historico, depois: ok?.depois };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  if (comecar) return iniciarMissao(codigo);
  revalidatePath("/", "layout");
  return { ok: true, msg: `${ordem.codigo} na fila.` };
}

export async function removerDaFila(indice: number): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  if (!Number.isInteger(indice) || indice < 0) return { ok: false, erro: "Ordem não encontrada na fila." };
  const r = await mutarPaciente(prontuario, (p) => {
    if (indice >= p.fila.length) return null;
    return { set: { fila: p.fila.filter((_, i) => i !== indice) } };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Interrompe uma das missões em andamento (pelo código; sem código, a primeira). */
export async function interromperMissao(codigo?: string): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const r = await mutarPaciente(prontuario, (p, agora, ctx) => {
    // Primeiro conclui o que já terminou (a ordem pedida pode ter acabado agora).
    const pend = calcularPendencias(p, agora, ctx);
    const ok = pend && !("erro" in pend) ? pend : null;
    const atual = ok ? { ...p, ...ok.set } : p;
    const rodando = [atual.emCurso, ...atual.paralelas].filter((x): x is NonNullable<typeof x> => !!x);
    const alvo = typeof codigo === "string" ? rodando.findIndex((x) => x.codigo === codigo) : 0;
    if (alvo < 0 || !rodando.length) return ok;
    const resto = rodando.filter((_, i) => i !== alvo);
    return { set: { ...(ok?.set ?? {}), emCurso: resto[0] ?? null, paralelas: resto.slice(1) }, historico: ok?.historico, depois: ok?.depois };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** O que a tela de Missões precisa para se atualizar sem recarregar a página. */
export type EstadoMissoes = {
  nivel: number;
  xp: number;
  feitasHoje: number;
  concluidas: Record<string, number>;
  emCurso: { codigo: string; inicio: number; duracao: number } | null;
  luas: number;
};

/**
 * Chamado pelo cronômetro do navegador: o servidor confere o horário e conclui o que terminou
 * (inclusive várias repetições de uma vez). Devolve o estado novo para a tela se atualizar sozinha;
 * `recarregar` só quando muda algo que a tela não sabe montar (nível, fila, página do diário).
 */
export async function sincronizar(): Promise<Resposta & { restanteMs?: number; estado?: EstadoMissoes; recarregar?: boolean }> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  let mudou = false;
  let recarregar = false;
  const r = await mutarPaciente(prontuario, (p, agora, ctx) => {
    const pend = calcularPendencias(p, agora, ctx);
    mudou = !!pend && !("erro" in pend) && pend.set.emCurso !== undefined;
    if (pend && !("erro" in pend)) {
      const d = pend.set;
      recarregar =
        (d.nivel !== undefined && d.nivel !== p.nivel) ||
        (d.fila !== undefined && d.fila.length !== p.fila.length) ||
        (d.paginaNova !== undefined && d.paginaNova !== p.paginaNova) ||
        (d.atributos !== undefined);
    }
    return pend;
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  const p = r.paciente;
  const em = p.emCurso;
  if (em && !mudou) {
    // Ainda não terminou pelo relógio do servidor: devolve quanto falta.
    const restanteMs = new Date(em.inicio).getTime() + em.duracao * 1000 - Date.now();
    if (restanteMs > 0) return { ok: true, restanteMs };
  }
  if (recarregar) revalidatePath("/", "layout");
  const hoje = diaBrasilia(new Date());
  return {
    ok: true,
    recarregar,
    estado: {
      nivel: p.nivel,
      xp: p.xp,
      feitasHoje: p.missoesHoje.dia === hoje ? p.missoesHoje.n : 0,
      concluidas: p.concluidas,
      emCurso: em ? { codigo: em.codigo, inicio: new Date(em.inicio).getTime(), duracao: em.duracao } : null,
      luas: p.luas,
    },
  };
}

/* ---------- Alas ---------- */

/**
 * Leva o paciente para a ala (muda a localização atual).
 * Na primeira entrada em cada ala: +200 XP, uma única vez por ala.
 */
async function visitar(prontuario: string, nomeAla: string): Promise<number> {
  let ganho = 0;
  const r = await mutarPaciente(prontuario, (p, agora) => {
    ganho = 0; // recalculado a cada tentativa
    const primeira = !p.alasVisitadas.includes(nomeAla);
    if (!primeira && p.local === nomeAla) return null;
    if (!primeira) return { set: { local: nomeAla } };
    const g = ganharXp(p, BONUS_PRIMEIRA_VISITA_ALA, agora);
    ganho = BONUS_PRIMEIRA_VISITA_ALA;
    return {
      set: { ...g.campos, local: nomeAla, alasVisitadas: [...p.alasVisitadas, nomeAla] },
      historico: [
        { em: agora, tipo: "ac", codigo: "AC-V", texto: `Primeira entrada: ${nomeAla}.`, xp: BONUS_PRIMEIRA_VISITA_ALA, diaBrasilia },
        ...g.registros,
      ],
    };
  });
  return r.ok ? ganho : 0;
}

export async function entrarNaAla(id: string): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const ala = (await listarAlas()).find((a) => a.id === id);
  const p = await buscarPaciente(prontuario);
  if (!ala || !p) return { ok: false, erro: "Ala não encontrada." };
  if (!alaAcessivel(ala, p)) return { ok: false, erro: ala.secreta ? "Este setor não existe. Solicitação registrada." : "Acesso não autorizado." };
  if (unidadeDaArea(ala.nome) !== p.unidade) return { ok: false, erro: "Esta área é da outra unidade. Troque a chave no topo da planta." };
  const ganho = await visitar(prontuario, ala.nome);
  revalidatePath("/", "layout");
  const onde = ala.secreta ? "um setor que não consta na planta" : ala.nome;
  return { ok: true, msg: ganho ? `Você está em ${onde}. Primeira entrada: +${ganho} XP.` : `Você está em ${onde}.` };
}

/* ---------- Convívio ---------- */

export async function solicitarConvivio(numero: string): Promise<Resposta> {
  const eu = await prontuarioDaSessao();
  if (!eu) return SEM_SESSAO;
  const n = typeof numero === "string" ? numero.trim() : "";
  if (!/^\d{4}$/.test(n)) return { ok: false, erro: "Informe os 4 dígitos do prontuário." };
  if (n === eu) return { ok: false, erro: "Este é o seu prontuário." };
  if (n === "0112") return { ok: false, erro: "Prontuário sem internação registrada." };
  if (!(await buscarPaciente(n))) return { ok: false, erro: "Prontuário não encontrado." };

  const col = await colecaoConvivio();
  const _id = idVinculo(eu, n);
  const existente = await col.findOne({ _id });
  if (existente?.estado === "aceito") return { ok: false, erro: "Paciente já está no convívio." };
  if (existente?.de === eu) return { ok: false, erro: "Solicitação já enviada." };
  if (existente?.de === n) {
    // O outro já tinha pedido: aceitar direto.
    const r = await col.updateOne({ _id, estado: "pendente" }, { $set: { estado: "aceito", aceitoEm: new Date() } });
    if (r.modifiedCount === 1) await registrarConvivio(eu, n);
    revalidatePath("/convivio");
    return { ok: true, msg: "Vocês já estão no convívio." };
  }
  try {
    await col.insertOne({ _id, de: eu, para: n, estado: "pendente", criadoEm: new Date() });
  } catch (e) {
    if (e instanceof MongoServerError && e.code === 11000) return { ok: false, erro: "Solicitação já registrada." };
    throw e;
  }
  revalidatePath("/convivio");
  return { ok: true, msg: "Solicitação enviada ao paciente." };
}

export async function responderConvivio(de: string, aceitar: boolean): Promise<Resposta> {
  const eu = await prontuarioDaSessao();
  if (!eu) return SEM_SESSAO;
  if (typeof de !== "string" || !/^\d{4}$/.test(de)) return { ok: false, erro: "Solicitação inválida." };

  if (de === "0112") {
    // O pedido do 0112 não vem de um paciente real: é parte da narrativa.
    let novo = false;
    await mutarPaciente(eu, (p) => {
      novo = false;
      if (aceitar) {
        if (p.aceitou0112) return null;
        novo = true;
        return { set: { aceitou0112: true } };
      }
      return { set: { recusou0112: diaBrasilia(new Date()) } };
    });
    if (novo) await registrar(eu, [{ em: new Date(), tipo: "cv", codigo: "CV-0112", texto: "Convívio aceito: Pront. 0112. Sem internação registrada." }]);
    revalidatePath("/convivio");
    return { ok: true };
  }

  const col = await colecaoConvivio();
  const filtro = { _id: idVinculo(de, eu), de, para: eu, estado: "pendente" as const };
  if (aceitar) {
    const r = await col.updateOne(filtro, { $set: { estado: "aceito", aceitoEm: new Date() } });
    if (r.modifiedCount !== 1) return { ok: false, erro: "Solicitação não encontrada." };
    await registrarConvivio(eu, de);
  } else {
    const r = await col.deleteOne(filtro);
    if (r.deletedCount !== 1) return { ok: false, erro: "Solicitação não encontrada." };
  }
  revalidatePath("/convivio");
  return { ok: true };
}

async function registrarConvivio(a: string, b: string) {
  const [pa, pb] = await Promise.all([buscarPaciente(a), buscarPaciente(b)]);
  const agora = new Date();
  await registrar(a, [{ em: agora, tipo: "cv", codigo: `CV-${b}`, texto: `Convívio aceito: Pront. ${b}${pb ? ` · ${pb.nome}` : ""}.` }]);
  await registrar(b, [{ em: agora, tipo: "cv", codigo: `CV-${a}`, texto: `Convívio aceito: Pront. ${a}${pa ? ` · ${pa.nome}` : ""}.` }]);
}

/* ---------- Bilhetes ---------- */

export async function escreverBilhete(para: string, texto: string): Promise<Resposta> {
  const eu = await prontuarioDaSessao();
  if (!eu) return SEM_SESSAO;
  const p = typeof para === "string" ? para.trim() : "";
  if (!/^\d{4}$/.test(p) || p === eu) return { ok: false, erro: "Escolha um paciente do seu convívio." };
  const t = typeof texto === "string" ? texto.replace(/\s+/g, " ").trim() : "";
  if (!t) return { ok: false, erro: "Escreva o bilhete antes de enviar." };
  if (t.length > LIMITE_BILHETE) return { ok: false, erro: `O bilhete pode ter no máximo ${LIMITE_BILHETE} caracteres.` };
  const erro = await enviarBilhete(eu, p, t);
  if (erro) return { ok: false, erro };
  revalidatePath("/convivio", "layout");
  return { ok: true, msg: "Bilhete dobrado e entregue." };
}

export async function rasgar(id: string): Promise<Resposta> {
  const eu = await prontuarioDaSessao();
  if (!eu) return SEM_SESSAO;
  if (typeof id !== "string") return { ok: false, erro: "Bilhete não encontrado." };
  const erro = await rasgarBilhete(eu, id);
  if (erro) return { ok: false, erro };
  revalidatePath("/convivio", "layout");
  return { ok: true };
}

/* ---------- Busca e sugestões de convívio ---------- */

export async function buscarConvivio(termo: string): Promise<(PacientePublico & { estado: EstadoVinculo })[]> {
  const eu = await prontuarioDaSessao();
  if (!eu || typeof termo !== "string") return [];
  return buscarPacientes(eu, termo);
}

export async function dispensar(prontuario: string): Promise<Resposta> {
  const eu = await prontuarioDaSessao();
  if (!eu) return SEM_SESSAO;
  if (typeof prontuario !== "string" || !/^\d{4}$/.test(prontuario)) return { ok: false, erro: "Sugestão inválida." };
  await dispensarSugestao(eu, prontuario);
  revalidatePath("/convivio");
  return { ok: true };
}

/* ---------- Avisos ---------- */

export async function buscarAvisos(): Promise<Avisos | null> {
  const eu = await prontuarioDaSessao();
  if (!eu) return null;
  return listarAvisos(eu);
}

export async function cienteAvisos(): Promise<Resposta> {
  const eu = await prontuarioDaSessao();
  if (!eu) return SEM_SESSAO;
  await marcarAvisosVistos(eu);
  return { ok: true };
}

/* ---------- Habilidades (automações dos marcos) ---------- */

export async function alternarAutomacao(chave: Automacao, ligado: boolean): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  if (!ehAutomacao(chave) || typeof ligado !== "boolean") return { ok: false, erro: "Opção inválida." };
  const r = await mutarPaciente(prontuario, (p) => {
    if (!automacaoLiberada(chave, p.atributos)) {
      const a = AUTOMACOES[chave];
      return { erro: `Abre com ${nomeDe(a.chave)} ${dois(a.marco)}.` };
    }
    if (!!p.automacoes[chave] === ligado) return null;
    return { set: { automacoes: { ...p.automacoes, [chave]: ligado }, ...(chave === "fila" && !ligado ? { fila: [] } : {}) } };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  // Ao ligar a distribuição automática, os pontos parados já são distribuídos.
  if (ligado && chave === "pontos") await mutarPaciente(prontuario, calcularPendencias);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function escolherPlano(plano: Plano): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const valido =
    plano && typeof plano === "object" &&
    (plano.tipo === "igual" || plano.tipo === "ultima" || (plano.tipo === "um" && ehChave(plano.chave)));
  if (!valido) return { ok: false, erro: "Plano inválido." };
  const limpo: Plano = plano.tipo === "um" ? { tipo: "um", chave: plano.chave } : { tipo: plano.tipo };
  const r = await mutarPaciente(prontuario, (p) => ({ set: { automacoes: { ...p.automacoes, plano: limpo } } }));
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true, msg: "Plano registrado." };
}

/* ---------- Diário ---------- */

/** O paciente abriu a página nova: some o aviso do diário. */
export async function lerPaginaNova(): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  await (await colecaoPacientes()).updateOne({ prontuario, paginaNova: { $ne: null } }, { $set: { paginaNova: null } });
  revalidatePath("/diario");
  return { ok: true };
}

/* ---------- Entidades (Lua Negra) ---------- */

export type ResultadoInvocacao =
  | { ok: true; id: string; eco: boolean; nome: string; raridade: Raridade; descricao: string; fala: string }
  | { ok: false; erro: string };

/** Queima uma Lua Negra e invoca uma entidade (sorteio no servidor). */
export async function invocarEntidade(): Promise<ResultadoInvocacao> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return { ok: false, erro: "Sessão expirada. Entre novamente." };
  const sorteado = sortearEntidade(Math.random(), Math.random());
  const editadas = await listarEntidades();
  let ent = sorteado;
  let eco = false;
  let nome = ent.nome;
  let editada = ent;
  const r = await mutarPaciente(prontuario, (p, agora) => {
    if (p.luas < 1) return { erro: "Nenhum frasco guardado." };
    // Com os 12 papéis e sem o padre, o próximo frasco é o dele (ele ensina a fórmula ao contrário).
    ent = padreGarantido(p) ? ENTIDADES_ORIGINAIS.find((e) => e.id === REDUZIDO_PADRE)! : sorteado;
    editada = editadas.find((e) => e.id === ent.id) ?? ent;
    nome = nomeDoReduzido(ent.id, editada.nome, capituloDoPaciente(p));
    const vezes = (p.entidades[ent.id] ?? 0) + 1;
    eco = vezes > 1;
    return {
      set: { luas: p.luas - 1, entidades: { ...p.entidades, [ent.id]: vezes }, ...(p.acompanhante ? {} : { acompanhante: ent.id }) },
      historico: [{ em: agora, tipo: "ev", codigo: "EV-ENT", texto: eco ? `Frasco repetido: ${nome} (×${vezes}).` : `Frasco queimado: ${nome} voltou por instantes.` }],
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true, id: ent.id, eco, nome, raridade: ent.raridade, descricao: editada.descricao, fala: ent.fala };
}

/** Escolhe a entidade que acompanha a ficha (null = nenhuma). */
export async function escolherAcompanhante(id: string | null): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  if (id !== null && !ehEntidade(id) && !ehSalMar(id)) return { ok: false, erro: "Entidade inválida." };
  const r = await mutarPaciente(prontuario, (p) => {
    if (id && !p.entidades[id] && !p.saisMar[id]) return { erro: "Você ainda não invocou esta entidade." };
    if ((p.acompanhante ?? null) === id) return null;
    return { set: { acompanhante: id } };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true };
}

export type ResultadoRitual =
  | { ok: true; queimadas: number; resultados: { id: string; nome: string; raridade: Raridade; vezes: number; nova: boolean; fala: string }[] }
  | { ok: false; erro: string };

/** Queima todas as Luas Negras de uma vez: uma invocação por lua, resumo por entidade. */
export async function invocarTodas(): Promise<ResultadoRitual> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return { ok: false, erro: "Sessão expirada. Entre novamente." };
  const nomes = await listarEntidades();
  let resultados: { id: string; nome: string; raridade: Raridade; vezes: number; nova: boolean; fala: string }[] = [];
  let queimadas = 0;
  const r = await mutarPaciente(prontuario, (p, agora) => {
    if (p.luas < 1) return { erro: "Nenhum frasco guardado." };
    queimadas = p.luas;
    const entidades = { ...p.entidades };
    const contagem = new Map<string, number>();
    const padre = padreGarantido(p);
    for (let i = 0; i < p.luas; i++) {
      const e = i === 0 && padre ? ENTIDADES_ORIGINAIS.find((x) => x.id === REDUZIDO_PADRE)! : sortearEntidade(Math.random(), Math.random());
      contagem.set(e.id, (contagem.get(e.id) ?? 0) + 1);
    }
    resultados = [...contagem.entries()].map(([id, vezes]) => {
      const e = nomes.find((x) => x.id === id)!;
      const nova = !entidades[id];
      entidades[id] = (entidades[id] ?? 0) + vezes;
      return { id, nome: nomeDoReduzido(id, e.nome, capituloDoPaciente(p)), raridade: e.raridade, vezes, nova, fala: e.fala };
    });
    const novas = resultados.filter((x) => x.nova);
    const primeira = novas[0]?.id ?? resultados[0].id;
    return {
      set: { luas: 0, entidades, ...(p.acompanhante ? {} : { acompanhante: primeira }) },
      historico: [{
        em: agora,
        tipo: "ev",
        codigo: "EV-ENT",
        texto: `${p.luas} frascos queimados: ${resultados.map((x) => `${x.nome}${x.vezes > 1 ? ` ×${x.vezes}` : ""}`).join(", ")}.`,
      }],
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  const ordem = ["lendaria", "rara", "incomum", "comum"];
  resultados.sort((a, b) => Number(b.nova) - Number(a.nova) || ordem.indexOf(a.raridade) - ordem.indexOf(b.raridade));
  return { ok: true, queimadas, resultados };
}

/* ---------- Escolha final (porão) ---------- */

/** Diz a fórmula no porão: "aceitar" (Cosme volta pelo seu corpo) ou "resistir" (ao contrário). Definitiva. */
export async function escolherFinal(escolha: "aceitar" | "resistir"): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  if (escolha !== "aceitar" && escolha !== "resistir") return { ok: false, erro: "Escolha inválida." };
  const final = escolha === "aceitar" ? "cosme" : "liberto";
  const classe = escolha === "aceitar" ? CLASSE_COSME : CLASSE_LIBERTO;
  const r = await mutarPaciente(prontuario, (p, agora) => {
    const erro = podeEscolher(p, escolha);
    if (erro) return { erro };
    return {
      set: {
        final,
        finalEm: agora,
        diagnostico: DIAGNOSTICO_FINAL[final],
        classe,
        classeAnterior: p.classe,
        classeEm: agora,
        classeMotivo: escolha === "aceitar" ? "Paciente reconhecido." : "Paciente voltou a ser quem era.",
        ...receberClasse(p, classe, agora),
        notas: [...p.notas, `c5-final-${final}`],
        anotacoes: [...p.anotacoes, { em: new Date(agora.getTime() + 5), autor: AUTOR_MEDICO, texto: NOTA_FINAL[final] }],
        // Quem resiste não ouve mais o 0112.
        ...(final === "liberto" ? { aceitou0112: false } : {}),
      },
      historico: [
        { em: agora, tipo: "ev", codigo: "EV-FIM", texto: escolha === "aceitar" ? "Fórmula dita no porão." : "Fórmula dita ao contrário no porão." },
        { em: new Date(agora.getTime() + 1), tipo: "ev", codigo: "EV-CL", texto: `Reclassificação: ${p.classe} → ${classe}.` },
      ],
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ---------- Ato 2: Unidade Paracuru ---------- */

/** Aceita a ordem de transferência: desce pelo porão e sai na praia de Paracuru (capítulo 6). */
export async function transferir(): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  const r = await mutarPaciente(prontuario, (p, agora, ctx) => {
    const pend = calcularPendencias(p, agora, ctx);
    const ok = pend && !("erro" in pend) ? pend : null;
    const atual = ok ? { ...p, ...ok.set } : p;
    const motivo = motivoSemTransferencia(atual);
    if (motivo) return { erro: motivo };
    const c = CAPITULOS_MAR.find((x) => x.n === CAPITULO_CHEGADA)!;
    const rodando = [atual.emCurso, ...atual.paralelas].filter((x) => !!x);
    const ms = agora.getTime();
    return {
      set: {
        ...(ok?.set ?? {}),
        transferidoEm: agora,
        unidade: "paracuru" as const,
        capituloMar: CAPITULO_CHEGADA,
        local: AREA_CHEGADA,
        alasVisitadas: atual.alasVisitadas.includes(AREA_CHEGADA) ? atual.alasVisitadas : [...atual.alasVisitadas, AREA_CHEGADA],
        classe: CLASSE_PARACURU,
        classeAnterior: atual.classe,
        classeEm: agora,
        classeMotivo: MOTIVO_PARACURU,
        ...receberClasse(atual, CLASSE_PARACURU, agora),
        diagnostico: diagnosticoMar(CAPITULO_CHEGADA),
        emCurso: null,
        paralelas: [],
      },
      historico: [
        ...(ok?.historico ?? []),
        ...(rodando.length ? [{ em: agora, tipo: "ev" as const, codigo: "EV-INT", texto: "Atividades da serra interrompidas pela transferência." }] : []),
        { em: new Date(ms + 1), tipo: "ev" as const, codigo: "TR-PA", texto: "Remoção para a Unidade Paracuru. Trajeto: pelo porão." },
        { em: new Date(ms + 2), tipo: "ev" as const, codigo: "EV-CL", texto: `Reclassificação: ${atual.classe} → ${CLASSE_PARACURU}. ${MOTIVO_PARACURU}` },
        { em: new Date(ms + 3), tipo: "ev" as const, codigo: `CAP-${c.n}`, texto: `Capítulo ${c.n}: ${c.titulo}. ${c.circular}` },
      ],
      depois: ok?.depois,
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true, msg: "Você saiu na areia." };
}

/** A chave do topo de ÁREAS: troca de unidade. As ordens em andamento da unidade anterior param. */
export async function trocarUnidade(unidade: unknown): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  if (unidade !== "serra" && unidade !== "paracuru") return { ok: false, erro: "Unidade inválida." };
  const r = await mutarPaciente(prontuario, (p, agora, ctx) => {
    const pend = calcularPendencias(p, agora, ctx);
    const ok = pend && !("erro" in pend) ? pend : null;
    const atual = ok ? { ...p, ...ok.set } : p;
    if (atual.unidade === unidade) return ok;
    if (unidade === "paracuru" && !atual.transferidoEm) return { erro: "A transferência ainda não foi feita." };
    const rodando = [atual.emCurso, ...atual.paralelas].filter((x) => !!x);
    return {
      set: { ...(ok?.set ?? {}), unidade, local: unidade === "paracuru" ? AREA_CHEGADA : atual.ala, emCurso: null, paralelas: [] },
      historico: [
        ...(ok?.historico ?? []),
        ...(rodando.length ? [{ em: agora, tipo: "ev" as const, codigo: "EV-INT", texto: `Atividades interrompidas na troca de unidade (${rodando.length}).` }] : []),
      ],
      depois: ok?.depois,
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true, msg: unidade === "paracuru" ? "Você desceu pelo porão e saiu na praia." : "Você subiu pelo porão e voltou à serra." };
}

/** O paciente abriu a página nova da Irmã Celeste: some o aviso. */
export async function lerPaginaNovaMar(): Promise<Resposta> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return SEM_SESSAO;
  await (await colecaoPacientes()).updateOne({ prontuario, paginaNovaMar: { $ne: null } }, { $set: { paginaNovaMar: null } });
  return { ok: true };
}

export type ResultadoSalMar =
  | { ok: true; id: string; eco: boolean; nome: string; raridade: RaridadeMar; descricao: string; fala: string; figurinha: number | null }
  | { ok: false; erro: string };

/** Queima o frasco do mar mais antigo: o sal sai da área de onde ele veio (a Celeste, garantida depois dos 12 papéis). */
export async function queimarFrascoMar(): Promise<ResultadoSalMar> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return { ok: false, erro: "Sessão expirada. Entre novamente." };
  let sal = SAIS_MAR[0];
  let eco = false;
  const r = await mutarPaciente(prontuario, (p, agora) => {
    if (!p.frascosMar.length) return { erro: "Nenhum frasco do mar guardado." };
    sal = celesteGarantida(p) ? SAIS_MAR.find((s) => s.id === SAL_CELESTE)! : sortearSalMar(p.frascosMar[0], Math.random());
    const vezes = (p.saisMar[sal.id] ?? 0) + 1;
    eco = vezes > 1;
    return {
      set: { frascosMar: p.frascosMar.slice(1), saisMar: { ...p.saisMar, [sal.id]: vezes }, ...(p.acompanhante ? {} : { acompanhante: sal.id }) },
      historico: [{ em: agora, tipo: "ev" as const, codigo: "EV-SAL", texto: eco ? `Frasco do mar repetido: ${sal.nome} (×${vezes}).` : `Frasco do mar queimado: ${sal.nome} voltou por instantes.` }],
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  return { ok: true, id: sal.id, eco, nome: sal.nome, raridade: sal.raridade, descricao: sal.descricao, fala: sal.fala, figurinha: eco ? null : fotoDoSal(sal.id) };
}

export type ResultadoRitualMar =
  | { ok: true; queimadas: number; resultados: { id: string; nome: string; raridade: RaridadeMar; vezes: number; nova: boolean; fala: string }[]; figurinhas: number[] }
  | { ok: false; erro: string };

/** Queima todos os frascos do mar de uma vez: cada um sorteia na área de onde veio; resumo por sal. */
export async function queimarTodosMar(): Promise<ResultadoRitualMar> {
  const prontuario = await prontuarioDaSessao();
  if (!prontuario) return { ok: false, erro: "Sessão expirada. Entre novamente." };
  let resultados: { id: string; nome: string; raridade: RaridadeMar; vezes: number; nova: boolean; fala: string }[] = [];
  let queimadas = 0;
  const r = await mutarPaciente(prontuario, (p, agora) => {
    if (!p.frascosMar.length) return { erro: "Nenhum frasco do mar guardado." };
    queimadas = p.frascosMar.length;
    const saisMar = { ...p.saisMar };
    const contagem = new Map<string, number>();
    p.frascosMar.forEach((area, i) => {
      // A Celeste continua garantida no primeiro frasco, como na queima de um por um.
      const sal = i === 0 && celesteGarantida(p) ? SAIS_MAR.find((s) => s.id === SAL_CELESTE)! : sortearSalMar(area, Math.random());
      contagem.set(sal.id, (contagem.get(sal.id) ?? 0) + 1);
    });
    resultados = [...contagem.entries()].map(([id, vezes]) => {
      const sal = SAIS_MAR.find((s) => s.id === id)!;
      const nova = !saisMar[id];
      saisMar[id] = (saisMar[id] ?? 0) + vezes;
      return { id, nome: sal.nome, raridade: sal.raridade, vezes, nova, fala: sal.fala };
    });
    const primeira = resultados.find((x) => x.nova)?.id ?? resultados[0].id;
    return {
      set: { frascosMar: [], saisMar, ...(p.acompanhante ? {} : { acompanhante: primeira }) },
      historico: [{
        em: agora,
        tipo: "ev" as const,
        codigo: "EV-SAL",
        texto: `${queimadas} frascos do mar queimados: ${resultados.map((x) => `${x.nome}${x.vezes > 1 ? ` ×${x.vezes}` : ""}`).join(", ")}.`,
      }],
    };
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  revalidatePath("/", "layout");
  const ordem = ["lendaria", "rara", "incomum", "comum"];
  resultados.sort((a, b) => Number(b.nova) - Number(a.nova) || ordem.indexOf(a.raridade) - ordem.indexOf(b.raridade));
  const figurinhas = resultados.filter((x) => x.nova).map((x) => fotoDoSal(x.id)).filter((n): n is NonNullable<typeof n> => n !== null);
  return { ok: true, queimadas, resultados, figurinhas };
}
