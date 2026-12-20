/**
 * Motor do jogo no servidor: aplica as regras do MVP sobre o paciente.
 * Toda escrita que mexe em XP, nível, pontos ou missões passa por `mutarPaciente`,
 * que usa o campo `versao` para evitar que duas requisições simultâneas se sobrescrevam.
 */
import { banco } from "./db";
import { registrar, type NovoRegistro } from "./historico";
import { buscarPaciente, colecaoPacientes, normalizar, type EmCurso, type Paciente, type PacienteJogo } from "./pacientes";
import {
  aplicarXp,
  BONUS_ACESSO_DIARIO,
  diaBrasilia,
  dois,
  missaoConcluida,
  PONTOS_POR_NIVEL,
} from "./regras";
import { CHAVES } from "./atributos";
import { CAPITULO_PAGINA, CHANCE_PAGINA, proximaPagina } from "./diario-base";
import { autorDosPapeis, CAPITULOS, capituloDoPaciente } from "./capitulos-base";
import { CHANCE_LUA } from "./entidades-base";
import { paginasPorArea } from "./diario";
import { CLASSE_COMPATIVEL, CLASSES_DA_HISTORIA, diagnosticoDa, ehCompativel, notasNovas } from "./aristoph";
import { automacaoLiberada, chanceDobro, xpComHabilidade, tetoOfflineMin } from "./habilidades";
import { receberClasse } from "./classes-recebidas";
import {
  areaDaFrascos,
  CAPITULO_CHEGADA,
  CAPITULOS_MAR,
  capituloMarDoPaciente,
  CHANCE_FRASCO_MAR,
  diagnosticoMar,
  ehAreaMar,
  PAGINAS_MAR,
  proximaPaginaMar,
} from "./paracuru-base";

/** Dados de fora do paciente que as regras precisam (lidos uma vez por gravação). */
export type Contexto = { paginasPorArea: Record<string, number[]> };
let cacheContexto: { em: number; ctx: Contexto } | null = null;
export async function contextoJogo(): Promise<Contexto> {
  if (cacheContexto && Date.now() - cacheContexto.em < 60_000) return cacheContexto.ctx;
  const ctx = { paginasPorArea: await paginasPorArea() };
  cacheContexto = { em: Date.now(), ctx };
  return ctx;
}
const SEM_CONTEXTO: Contexto = { paginasPorArea: {} };

export type Mudanca = { set: Partial<Paciente>; historico?: NovoRegistro[]; depois?: () => Promise<void> };
export type ResultadoMudanca = Mudanca | { erro: string } | null; // null = nada a mudar

/**
 * Lê o paciente, calcula a mudança e grava só se ninguém alterou o documento no meio.
 * Em caso de conflito, tenta de novo com o documento atualizado.
 */
export async function mutarPaciente(
  prontuario: string,
  calcular: (p: PacienteJogo, agora: Date, ctx: Contexto) => ResultadoMudanca,
): Promise<{ ok: true; paciente: PacienteJogo } | { ok: false; erro: string }> {
  const col = await colecaoPacientes();
  const ctx = await contextoJogo();
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const bruto = await col.findOne({ prontuario }, { projection: { _id: 0 } });
    if (!bruto) return { ok: false, erro: "Paciente não encontrado." };
    const p = normalizar(bruto);
    const agora = new Date();
    const r = calcular(p, agora, ctx);
    if (r && "erro" in r) return { ok: false, erro: r.erro };
    // (A distribuição automática dos pontos, antigo marco CON 10, saiu em 18/12/2026.)
    if (r === null) return { ok: true, paciente: p };

    const filtro = bruto.versao === undefined ? { prontuario, versao: { $exists: false } } : { prontuario, versao: bruto.versao };
    const res = await col.updateOne(filtro, { $set: { ...r.set, versao: p.versao + 1 } });
    if (res.modifiedCount === 1) {
      if (r.historico?.length) await registrar(prontuario, r.historico);
      if (r.depois) await r.depois();
      return { ok: true, paciente: { ...p, ...r.set, versao: p.versao + 1 } as PacienteJogo };
    }
  }
  return { ok: false, erro: "O sistema está ocupado. Tente novamente." };
}

/** Soma um ganho de XP e devolve os campos alterados + registros de subida de nível. */
export function ganharXp(
  p: Pick<PacienteJogo, "nivel" | "xp" | "pontos" | "xpTotal">,
  ganho: number,
  em: Date,
): { campos: Pick<PacienteJogo, "nivel" | "xp" | "pontos" | "xpTotal">; registros: NovoRegistro[] } {
  const r = aplicarXp(p, ganho);
  const registros: NovoRegistro[] = [];
  for (let n = p.nivel; n < r.nivel; n++) {
    registros.push({
      em: new Date(em.getTime() + 1),
      tipo: "ev",
      codigo: `EV-N${dois(n + 1)}`,
      texto: `Nível ${dois(n)} → ${dois(n + 1)}. +${PONTOS_POR_NIVEL} pontos de atributo.`,
    });
  }
  return { campos: { nivel: r.nivel, xp: r.xp, pontos: r.pontos, xpTotal: p.xpTotal + ganho }, registros };
}

/** Intervalo mínimo entre gravações de `vistoEm` (evita escrever a cada página aberta). */
const VISTO_A_CADA_MS = 5 * 60 * 1000;
/** Tempo sem acesso que conta como ausência (barra do teto offline). Com o app aberto, os intervalos ficam bem abaixo disso. */
const AUSENCIA_MIN_MS = 15 * 60 * 1000;
/** Trava de segurança para cadeias muito longas de missões automáticas. */
const MAX_CONCLUSOES = 20000;

/**
 * Pendências que dependem do tempo: missões que terminaram (inclusive com o jogo fechado),
 * automações das habilidades (repetir, fila, pontos), virada do dia e bônus de acesso diário.
 */
export function calcularPendencias(p: PacienteJogo, agora: Date, ctx: Contexto = SEM_CONTEXTO): ResultadoMudanca {
  const hoje = diaBrasilia(agora);
  let estado = { nivel: p.nivel, xp: p.xp, pontos: p.pontos, xpTotal: p.xpTotal };
  const set: Partial<Paciente> = {};
  const historico: NovoRegistro[] = [];
  let missoesHoje = p.missoesHoje.dia === hoje ? p.missoesHoje : { dia: hoje, n: 0 };
  const atr = p.atributos;
  const auto = p.automacoes;

  if (missoesHoje !== p.missoesHoje) set.missoesHoje = missoesHoje;

  // Missões concluídas, em todas as vagas (VIT 10: até 3 ao mesmo tempo), na ordem em que terminaram.
  // Com a repetição (AGI 10), cada vaga recomeça a sua ordem, até o teto offline.
  const vagas: (EmCurso | null)[] = [p.emCurso, ...p.paralelas];
  const limiteAuto = new Date(p.vistoEm).getTime() + tetoOfflineMin(atr) * 60 * 1000;
  const vezesPorOrdem: Record<string, number> = {};
  // Conclusões iguais no mesmo dia viram um lançamento só (com "vezes"), para não lotar o histórico.
  const grupos = new Map<string, NovoRegistro>();
  let acasos: NovoRegistro | null = null;
  let paginas = p.paginas;
  let paginaNova = p.paginaNova ?? null;
  let luas = p.luas;
  let luasNovas = 0;
  let luaReg: NovoRegistro | null = null;
  let luaDia = "";
  // Paracuru: papéis da Irmã Celeste e frascos do mar, só nas ordens de lá.
  let paginasMar = p.paginasMar;
  let paginaNovaMar = p.paginaNovaMar ?? null;
  let frascosMar = p.frascosMar;
  let frascoMarReg: NovoRegistro | null = null;
  let frascoMarDia = "";
  let n = 0;
  while (n < MAX_CONCLUSOES) {
    // A vaga cuja missão terminou primeiro (e já terminou).
    let i = -1;
    let menor = Infinity;
    vagas.forEach((v, k) => {
      if (!v || !missaoConcluida(new Date(v.inicio), v.duracao, agora)) return;
      const t = new Date(v.inicio).getTime() + v.duracao * 1000;
      if (t < menor) [menor, i] = [t, k];
    });
    if (i < 0) break;
    n++;
    const em = vagas[i]!;
    const fim = new Date(new Date(em.inicio).getTime() + em.duracao * 1000);
    const dobro = Math.random() < chanceDobro(atr);
    const vezes = dobro ? 2 : 1;
    const ganho = em.xp * vezes;
    const g = ganharXp(estado, ganho, fim);
    estado = g.campos;
    // Conta no dia em que a missão terminou (só para exibição: não há limite diário).
    if (diaBrasilia(fim) === hoje) missoesHoje = { dia: hoje, n: missoesHoje.n + vezes };
    vezesPorOrdem[em.codigo] = (vezesPorOrdem[em.codigo] ?? 0) + vezes;

    const chave = `${diaBrasilia(fim)}|${em.codigo}`;
    const reg = grupos.get(chave);
    if (reg) Object.assign(reg, { em: fim, xp: (reg.xp ?? 0) + ganho, vezes: (reg.vezes ?? 1) + vezes });
    else {
      const novo: NovoRegistro = { em: fim, tipo: "os", codigo: em.codigo, texto: `${em.titulo} concluída.`, xp: ganho, vezes };
      grupos.set(chave, novo);
      historico.push(novo);
    }
    if (dobro) {
      if (acasos) Object.assign(acasos, { em: fim, vezes: (acasos.vezes ?? 1) + 1 });
      else historico.push((acasos = { em: fim, tipo: "ev", codigo: "EV-SOR", texto: "Acaso: a ordem contou duas vezes.", vezes: 1 }));
    }
    historico.push(...g.registros);

    const noMar = ehAreaMar(em.ala);
    // Papéis, em ordem: só a próxima página que falta, do capítulo já liberado, numa ordem da área dela (1% de chance).
    const proxima = proximaPagina(paginas.map((x) => x.n));
    if (!noMar && proxima && (CAPITULO_PAGINA[proxima] ?? 1) <= capituloDoPaciente({ nivel: estado.nivel, paginas }) && em.ala && (ctx.paginasPorArea[em.ala] ?? []).includes(proxima) && Math.random() < CHANCE_PAGINA) {
      const n = proxima;
      paginas = [...paginas, { n, em: fim, area: em.ala!, os: em.codigo }];
      paginaNova = n;
      historico.push({ em: new Date(fim.getTime() + 2), tipo: "ac", codigo: `DI-${dois(n)}`, texto: `Página ${dois(n)} dos papéis de ${autorDosPapeis(capituloDoPaciente({ nivel: estado.nivel, paginas }))} encontrada (${em.ala}).` });
    }

    // Frasco de sais (campo "luas"): 1% por ordem concluída, em qualquer área. Agrupado por dia no histórico.
    if (!noMar && Math.random() < CHANCE_LUA) {
      luas += 1;
      luasNovas += 1;
      const dia = diaBrasilia(fim);
      if (luaReg && luaDia === dia) Object.assign(luaReg, { em: fim, vezes: (luaReg.vezes ?? 1) + 1 });
      else {
        luaDia = dia;
        historico.push((luaReg = { em: new Date(fim.getTime() + 3), tipo: "ac", codigo: "LN", texto: "Um frasco de pó azulado entre os papéis de uma ordem.", vezes: 1 }));
      }
    }

    // Paracuru: a próxima página da Celeste (na área dela) e frascos do mar (nas áreas que têm sais).
    if (noMar) {
      const pg = PAGINAS_MAR.find((x) => x.n === proximaPaginaMar(paginasMar.map((y) => y.n)));
      const capMarAgora = capituloMarDoPaciente({ nivel: estado.nivel, transferidoEm: p.transferidoEm, paginasMar });
      if (pg && pg.capitulo <= capMarAgora && pg.area === em.ala && Math.random() < CHANCE_PAGINA) {
        paginasMar = [...paginasMar, { n: pg.n, em: fim, area: pg.area, os: em.codigo }];
        paginaNovaMar = pg.n;
        historico.push({ em: new Date(fim.getTime() + 2), tipo: "ac", codigo: `DM-${dois(pg.n)}`, texto: `Página ${dois(pg.n)} do diário da Irmã Celeste encontrada (${pg.area}).` });
      }
      if (areaDaFrascos(em.ala) && Math.random() < CHANCE_FRASCO_MAR) {
        frascosMar = [...frascosMar, em.ala!];
        const dia = diaBrasilia(fim);
        if (frascoMarReg && frascoMarDia === dia) Object.assign(frascoMarReg, { em: fim, vezes: (frascoMarReg.vezes ?? 1) + 1 });
        else {
          frascoMarDia = dia;
          historico.push((frascoMarReg = { em: new Date(fim.getTime() + 3), tipo: "ac", codigo: "FM", texto: "A maré deixou um frasco de sal entre os papéis de uma ordem.", vezes: 1 }));
        }
      }
    }

    // Repetição: a mesma ordem recomeça nesta vaga. Nada começa depois do teto offline.
    const podeAuto = fim.getTime() <= limiteAuto;
    // O XP do ciclo novo acompanha o Arquivo (CON): cada 100 conclusões da ordem, +1% (até o CON).
    const vezesAgora = (p.concluidas[em.codigo] ?? 0) + (vezesPorOrdem[em.codigo] ?? 0);
    const xp = em.xpBase !== undefined && em.duracaoBase !== undefined ? xpComHabilidade(em.xpBase, em.duracaoBase, atr, vezesAgora) : em.xp;
    vagas[i] = podeAuto && auto.repetir && automacaoLiberada("repetir", atr) ? { ...em, xp, inicio: fim } : null;
  }
  // As que seguem em andamento, sem buracos: a primeira fica em emCurso, as outras em paralelas.
  const rodando = vagas.filter((v): v is EmCurso => !!v);
  // A fila antiga (até 18/12/2026) some no primeiro cálculo.
  if (p.fila.length) set.fila = [];
  if (n > 0) {
    if (paginas !== p.paginas) Object.assign(set, { paginas, paginaNova });
    if (paginasMar !== p.paginasMar) Object.assign(set, { paginasMar, paginaNovaMar });
    if (frascosMar !== p.frascosMar) set.frascosMar = frascosMar;
    if (luasNovas)
      Object.assign(set, { luas, luasRecebidas: [...p.luasRecebidas, { em: agora, origem: "missao" as const, qtd: luasNovas }].slice(-20) });
    Object.assign(set, {
      emCurso: rodando[0] ?? null,
      paralelas: rodando.slice(1),
      missoesHoje,
      concluidas: Object.fromEntries(
        [...new Set([...Object.keys(p.concluidas), ...Object.keys(vezesPorOrdem)])].map((c) => [c, (p.concluidas[c] ?? 0) + (vezesPorOrdem[c] ?? 0)]),
      ),
    });
  }

  if (p.bonusDia !== hoje) {
    const g = ganharXp(estado, BONUS_ACESSO_DIARIO, agora);
    estado = g.campos;
    historico.push({ em: agora, tipo: "ev", codigo: "BN-D", texto: "Acesso diário registrado.", xp: BONUS_ACESSO_DIARIO }, ...g.registros);
    set.bonusDia = hoje;
  }

  const fora = agora.getTime() - new Date(p.vistoEm).getTime();
  if (fora >= AUSENCIA_MIN_MS) set.ultimaAusencia = { de: new Date(p.vistoEm), ate: agora };
  if (fora > VISTO_A_CADA_MS) set.vistoEm = agora;

  // História: o paciente entra num capítulo novo com o nível dele e os papéis do anterior.
  const comoFica = { ...p, ...set, ...estado } as PacienteJogo;
  const capitulo = capituloDoPaciente(comoFica);
  if (capitulo > p.capitulo) {
    set.capitulo = capitulo;
    for (let n = p.capitulo + 1; n <= capitulo; n++) {
      const c = CAPITULOS[n - 1];
      historico.push({ em: new Date(agora.getTime() + 3 + n), tipo: "ev", codigo: `CAP-${n}`, texto: `Capítulo ${n}: ${c.titulo}. ${c.circular}` });
    }
  }
  // O Programa confirma a compatibilidade com Vínculo 5 ou, no máximo, no capítulo 4 (reclassificação automática).
  if (ehCompativel(capitulo, comoFica.atributos?.VIN ?? 0) && !CLASSES_DA_HISTORIA.includes(comoFica.classe)) {
    Object.assign(set, { classe: CLASSE_COMPATIVEL, classeAnterior: comoFica.classe, classeEm: agora, classeMotivo: "Compatibilidade confirmada pelo Programa de Avaliação Contínua.", ...receberClasse(comoFica, CLASSE_COMPATIVEL, agora) });
    historico.push({ em: new Date(agora.getTime() + 4), tipo: "ev", codigo: "EV-CL", texto: `Reclassificação: ${comoFica.classe} → ${CLASSE_COMPATIVEL}. Compatibilidade confirmada pelo Programa de Avaliação Contínua.` });
    comoFica.classe = CLASSE_COMPATIVEL;
  }
  // Paracuru: capítulos de lá (o 6 entra na transferência; os seguintes, pelo nível e papéis da Celeste).
  const capMar = capituloMarDoPaciente(comoFica);
  if (capMar > Math.max(p.capituloMar, CAPITULO_CHEGADA)) {
    set.capituloMar = capMar;
    for (let n = Math.max(p.capituloMar, CAPITULO_CHEGADA) + 1; n <= capMar; n++) {
      const c = CAPITULOS_MAR.find((x) => x.n === n)!;
      historico.push({ em: new Date(agora.getTime() + 3 + n), tipo: "ev", codigo: `CAP-${n}`, texto: `Capítulo ${n}: ${c.titulo}. ${c.circular}` });
    }
  }
  comoFica.capituloMar = Math.max(comoFica.capituloMar, capMar);
  // Diagnóstico: acompanha o capítulo do paciente (e a escolha no porão); em Paracuru, o capítulo de lá.
  const diagnostico = comoFica.transferidoEm ? diagnosticoMar(capMar) : diagnosticoDa(capitulo, comoFica.final, comoFica.classe);
  if (comoFica.diagnostico !== diagnostico) set.diagnostico = diagnostico;
  // Anotações do Dr. Aristoph que o paciente acabou de destravar.
  const notas = notasNovas(comoFica, Math.max(capitulo, capMar), agora);
  if (notas.ids.length) Object.assign(set, { notas: [...p.notas, ...notas.ids], anotacoes: [...p.anotacoes, ...notas.anotacoes] });

  if (!Object.keys(set).length) return null;
  Object.assign(set, estado);
  const ordens = Object.entries(vezesPorOrdem);
  return {
    set,
    historico,
    depois: ordens.length
      ? async () => {
          await (await banco())
            .collection("ordens")
            .bulkWrite(ordens.map(([codigo, vezes]) => ({ updateOne: { filter: { codigo }, update: { $inc: { vezes } } } })));
        }
      : undefined,
  };
}


/** Lê o paciente já com as pendências aplicadas. */
export async function sincronizarPaciente(prontuario: string): Promise<PacienteJogo | null> {
  const r = await mutarPaciente(prontuario, calcularPendencias);
  if (r.ok) return r.paciente;
  // Muitos conflitos seguidos (várias abas): mostra o estado atual; as pendências entram no próximo acesso.
  return buscarPaciente(prontuario);
}
