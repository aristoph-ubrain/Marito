import { aguardaCapitulo, alaAcessivel, listarAlas } from "@/lib/alas";
import { erro, json, opcoes, pacienteParaApp, prontuarioDoPedido, SEM_TOKEN } from "@/lib/app-api";
import { revelaAlaZero } from "@/lib/habilidades";
import { sincronizarPaciente } from "@/lib/jogo";
import { listarMissoesPublicadas } from "@/lib/ordens";
import { CAPITULOS, capituloDoPaciente, papeisDoCapitulo } from "@/lib/capitulos";
import { CAPITULO_PAGINA, letraDa, listarPaginas, personalizar, proximaPagina, ULTIMA, VERSO } from "@/lib/diario";
import { listarEntidades } from "@/lib/entidades";
import { diaBrasilia } from "@/lib/regras";
import { naoLidos } from "@/lib/bilhetes";
import { listarConvivio } from "@/lib/convivio";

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
  const [p, alas, missoes, paginas, reduzidos, bilhetes, convivio] = await Promise.all([
    sincronizarPaciente(prontuario),
    listarAlas(),
    listarMissoesPublicadas(),
    listarPaginas(),
    listarEntidades(),
    naoLidos(prontuario),
    listarConvivio(prontuario),
  ]);
  if (!p) return erro("Paciente não encontrado.", 404);
  const cap = capituloDoPaciente(p);

  const ve = revelaAlaZero(p.atributos);
  const areas = alas.map((a) => {
    const acessivel = alaAcessivel(a, p);
    const escondida = !!a.secreta && !ve && !acessivel;
    return {
      id: a.id,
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
  const sais = reduzidos.map((r) => ({ id: r.id, nome: r.nome, raridade: r.raridade, descricao: r.descricao, fala: p.entidades[r.id] ? r.fala : null }));

  return json({
    ok: true,
    agora: Date.now(),
    paciente: pacienteParaApp(p),
    missoes: missoes.filter((m) => !secretas.has(m.local)),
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
    // Marcas da guia MAIS: bilhetes não lidos e pedidos de convívio esperando resposta.
    pendencias: { bilhetes, pedidos: convivio.recebidos.length },
  });
}
