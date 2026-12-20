import { createHash } from "node:crypto";
import { listarAvisos } from "@/lib/avisos";
import { aguardaCapitulo, alaAcessivel, listarAlas } from "@/lib/alas";
import { erro, json, opcoes, pacienteParaApp, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { revelaAlaZero } from "@/lib/habilidades";
import { sincronizarPaciente } from "@/lib/jogo";
import { listarMissoesPublicadas } from "@/lib/ordens";
import { CAPITULOS, capituloDoPaciente, nomeDoReduzido, papeisDoCapitulo } from "@/lib/capitulos";
import { CAPITULO_PAGINA, letraDa, listarPaginas, personalizar, proximaPagina, ULTIMA, VERSO } from "@/lib/diario";
import { listarEntidades } from "@/lib/entidades";
import { diaBrasilia } from "@/lib/regras";
import { naoLidos } from "@/lib/bilhetes";
import { contarPedidos } from "@/lib/convivio";
import { listarClasses } from "@/lib/classes";
import {
  CAPITULO_MAR_MAX,
  CAPITULOS_MAR,
  capituloMarDoPaciente,
  capituloDaPaginaMar,
  ehAreaMar,
  FIM_PAGINA_12,
  PAGINAS_MAR,
  paginasDoCapituloMar,
  proximaPaginaMar,
  SAIS_MAR,
  TOTAL_PAGINAS_MAR,
  ULTIMA_MAR,
} from "@/lib/paracuru-base";

export const OPTIONS = opcoes;

/** Nome da ala secreta se revela letra a letra a partir do nível 6 (igual ao site). */
function nomeSecreto(nome: string, nivel: number) {
  const n = Math.max(0, nivel - 5);
  return nome.slice(0, 4) + nome.slice(4).split("").map((c, i) => (i < n ? c : "█")).join("");
}

/**
 * GET (com token) → tudo o que o app guarda para jogar: paciente, quadro de missões e áreas.
 * O app chama ao abrir, ao voltar depois de um tempo fora e quando o nível/papéis/sais mudam.
 *
 * ?v=<versão>: o app já tem esse quadro (missões, áreas, capítulo, papéis, sais); se nada mudou,
 *   volta só o paciente e as marcas, sem repetir o resto.
 * ?avisos=1: inclui o relatório de ausência (evita uma segunda consulta ao abrir o app).
 */
export async function GET(req: Request) {
  const prontuario = await prontuarioDoPedido(req);
  if (!prontuario) return SEM_TOKEN();
  const url = new URL(req.url);
  const [p, alas, missoes, paginas, reduzidos, bilhetes, classes] = await Promise.all([
    sincronizarPaciente(prontuario),
    listarAlas(),
    listarMissoesPublicadas(),
    listarPaginas(),
    listarEntidades(),
    naoLidos(prontuario),
    listarClasses(),
  ]);
  if (!p) return erro("Paciente não encontrado.", 404);
  const [pedidos, relatorio] = await Promise.all([
    contarPedidos(prontuario, p),
    url.searchParams.get("avisos") === "1" ? listarAvisos(prontuario) : null,
  ]);
  const cap = capituloDoPaciente(p);

  const ve = revelaAlaZero(p.atributos);
  // As áreas de Paracuru só existem para quem foi transferido.
  const noMar = !!p.transferidoEm;
  const areas = alas.filter((a) => noMar || a.unidade !== "paracuru").map((a) => {
    const acessivel = alaAcessivel(a, p);
    const escondida = !!a.secreta && !ve && !acessivel;
    return {
      id: a.id,
      unidade: a.unidade ?? "serra",
      nome: a.secreta && !ve ? nomeSecreto(a.nome, p.nivel) : a.nome,
      sub: a.sub,
      nivel: a.secreta && !ve && !acessivel ? 0 : a.nivel,
      interditada: a.situacao === "interditada",
      secreta: !!a.secreta,
      acessivel,
      capitulo: a.capitulo ?? 1,
      aguardando: aguardaCapitulo(a, p),
      ocorrencias: escondida ? ["Registro inexistente."] : a.ocorrencias,
      missoes: a.secreta ? null : missoes.filter((m) => m.local === a.nome).length,
    };
  });
  // Missões da ala secreta só aparecem para quem já tem acesso.
  const secretas = new Set(alas.filter((a) => a.secreta && !alaAcessivel(a, p)).map((a) => a.nome));

  // Papéis: só o texto das páginas que o paciente já tem (a última entrada, com as 12).
  const tem = new Set(p.paginas.map((x) => x.n));
  if (tem.size >= ULTIMA - 1) tem.add(ULTIMA);
  const [d, m, a] = diaBrasilia(new Date()).split("-").reverse();
  const hoje = `${d}/${m}/${a}`;
  const nome = p.nome.split(" ")[0];
  const papeis = paginas
    .filter((x) => tem.has(x.n))
    .map((x) => ({
      n: x.n,
      data: personalizar(x.data, nome, hoje),
      area: x.area,
      texto: personalizar(x.texto, nome, hoje),
      letra: letraDa(x.n),
      verso: VERSO[x.n] ?? null,
    }));
  // Próxima página que pode aparecer (número e área), se o capítulo dela já foi liberado.
  const nProx = proximaPagina([...tem]);
  const prox = nProx && (CAPITULO_PAGINA[nProx] ?? 1) <= cap ? paginas.find((x) => x.n === nProx) : undefined;
  // Reduzidos: todos com nome e raridade; a fala só de quem já foi queimado.
  // O nome de Cosme só aparece no capítulo 5; antes, o frasco dele traz só as iniciais.
  const sais = reduzidos.map((r) => ({ id: r.id, nome: nomeDoReduzido(r.id, r.nome, cap), raridade: r.raridade, descricao: r.descricao, fala: p.entidades[r.id] ? r.fala : null }));

  const quadro = {
    missoes: missoes.filter((m) => !secretas.has(m.local) && (noMar || !ehAreaMar(m.local))),
    areas,
    capitulo: {
      atual: cap,
      // Para cada capítulo: nível e papéis do anterior que ainda faltam (o que falta para entrar).
      lista: CAPITULOS.map(({ n, titulo, anos, circular, nivel }) => ({
        n,
        titulo,
        anos,
        circular,
        nivel,
        liberado: n <= cap,
        faltamPapeis: n > 1 ? papeisDoCapitulo(n - 1).filter((x) => !tem.has(x)) : [],
      })),
    },
    papeis,
    proximaPagina: prox ? { n: prox.n, area: prox.area } : null,
    sais,
    paracuru: noMar ? quadroMar(p, nome) : null,
    // Cor do carimbo de cada classe (o autor escolhe no painel): a ficha usa a do paciente.
    classes: classes.map((c) => ({ nome: c.nome, cor: c.cor, descricao: c.descricao })),
  };
  const v = createHash("sha1").update(JSON.stringify(quadro)).digest("base64url").slice(0, 16);
  const igual = url.searchParams.get("v") === v;

  return json({
    ok: true,
    agora: Date.now(),
    paciente: pacienteParaApp(p),
    v,
    ...(igual ? {} : quadro),
    // Marcas da guia MAIS: bilhetes não lidos e pedidos de convívio esperando resposta.
    pendencias: { bilhetes, pedidos },
    ...(relatorio?.itens.length ? { relatorio } : {}),
  });
}

/** O que o app precisa de Paracuru: capítulos, papéis da Irmã Celeste e a prateleira do mar. */
function quadroMar(p: NonNullable<Awaited<ReturnType<typeof sincronizarPaciente>>>, nome: string) {
  const cap = capituloMarDoPaciente(p);
  const tem = new Set(p.paginasMar.map((x) => x.n));
  if (tem.size >= TOTAL_PAGINAS_MAR) tem.add(ULTIMA_MAR);
  const papeis = PAGINAS_MAR.filter((x) => tem.has(x.n)).map((x) => ({
    n: x.n,
    mes: x.mes,
    area: x.area,
    texto: (x.n === 12 && p.final ? `${x.texto}\n${FIM_PAGINA_12[p.final]}` : x.texto).replaceAll("{nome}", nome),
  }));
  const nProx = proximaPaginaMar([...tem]);
  const prox = nProx && capituloDaPaginaMar(nProx) <= cap ? PAGINAS_MAR.find((x) => x.n === nProx) : undefined;
  return {
    capitulo: {
      atual: cap,
      max: CAPITULO_MAR_MAX,
      lista: CAPITULOS_MAR.map(({ n, titulo, data, circular, nivel }) => ({
        n,
        titulo,
        data,
        circular,
        nivel,
        liberado: n <= cap,
        disponivel: n <= CAPITULO_MAR_MAX,
        faltamPapeis: n > CAPITULOS_MAR[0].n ? paginasDoCapituloMar(n - 1).filter((x) => !tem.has(x)) : [],
      })),
    },
    papeis,
    proximaPagina: prox ? { n: prox.n, mes: prox.mes, area: prox.area } : null,
    sais: SAIS_MAR.map((s) => ({ id: s.id, nome: s.nome, raridade: s.raridade, descricao: s.descricao, area: s.area, fala: p.saisMar[s.id] ? s.fala : null })),
  };
}
