/**
 * Ato 2: a Unidade Paracuru, a realidade em que Cosme venceu em 1889 e ninguém morre.
 * Regras e textos sem banco (podem ir para o navegador e para o app).
 * O que é de cada unidade: áreas, ordens, papéis e sais. O resto (nível, XP, atributos,
 * habilidades, convívio, bilhetes, livro) é do paciente e vale nas duas.
 */

export type Unidade = "serra" | "paracuru";
export const UNIDADE_INICIAL: Unidade = "serra";

/** A transferência abre com este nível e a escolha do porão já feita. */
export const NIVEL_TRANSFERENCIA = 20;
/** Classe dada na chegada. */
export const CLASSE_PARACURU = "PARACURU, IMORTAL";
export const MOTIVO_PARACURU = "Nova realidade.";
/** Capítulo em que o paciente chega a Paracuru. */
export const CAPITULO_CHEGADA = 6;
/** Último capítulo de Paracuru já liberado nesta versão do jogo (os outros vêm nas próximas). */
export const CAPITULO_MAR_MAX = 7;
/** Área onde o paciente sai do porão. */
export const AREA_CHEGADA = "PRAIA";

export type CapituloMar = { n: number; titulo: string; data: string; nivel: number; areas: string[]; circular: string };

export const CAPITULOS_MAR: CapituloMar[] = [
  { n: 6, titulo: "A Semana Santa", data: "Sexta-feira da Paixão", nivel: 20, areas: ["PRAIA", "ENFERMARIA DAS DUNAS"], circular: "Bem-vindo à Unidade Paracuru. Aqui ninguém recebe alta. Ninguém precisa." },
  { n: 7, titulo: "São Pedro", data: "29 de junho", nivel: 25, areas: ["CAIS", "CAPELA DOS NAVEGANTES"], circular: "Procissão marítima no dia 29. Todos embarcam. Todos voltam." },
  { n: 8, titulo: "Finados", data: "2 de novembro", nivel: 30, areas: ["VILA DOS PESCADORES"], circular: "Não há cemitério na unidade. Quem quiser rezar, reze para os vivos." },
  { n: 9, titulo: "Réveillon", data: "31 de dezembro", nivel: 35, areas: ["FAROL"], circular: "À meia-noite o farol será aceso. Não olhe para a luz." },
  { n: 10, titulo: "A maré seca", data: "A maior maré baixa do ano", nivel: 40, areas: ["O MAR DE DENTRO"], circular: "A maré baixou como nunca. Apareceu uma porta na areia." },
];

export const AREAS_MAR = CAPITULOS_MAR.flatMap((c) => c.areas);
export const ehAreaMar = (nome: string | undefined | null) => !!nome && AREAS_MAR.includes(nome);
export const unidadeDaArea = (nome: string | undefined | null): Unidade => (ehAreaMar(nome) ? "paracuru" : "serra");
/** Capítulo em que uma área de Paracuru abre (0 = não é de Paracuru). */
export const capituloDaAreaMar = (nome: string) => CAPITULOS_MAR.find((c) => c.areas.includes(nome))?.n ?? 0;

/* ---------- Papéis da Irmã Celeste ---------- */

export type PaginaMar = { n: number; mes: string; area: string; capitulo: number; texto: string };

export const TOTAL_PAGINAS_MAR = 12;
export const ULTIMA_MAR = 13;

export const PAGINAS_MAR: PaginaMar[] = [
  { n: 1, mes: "Janeiro", area: "PRAIA", capitulo: 6, texto: "O ano começou com sete na areia. Anotei de cada um o nome, a idade e o que faltava: a um, o apelido; a outro, a mão esquerda lembrar de segurar a rede.\nO 0112 perguntou de novo pela porta de cima. Disse que porta de cima não existe. Ele riu com uma boca que não era a dele." },
  { n: 2, mes: "Fevereiro", area: "ENFERMARIA DAS DUNAS", capitulo: 6, texto: "Esqueci o rosto da minha mãe. Escrevo o que ainda sei, antes da próxima volta: o cheiro de renda nova, a mão no meu cabelo.\nLembro também de uma febre na serra, em 1879, e de um homem de mãos frias que me curou. Não sei por que lembro dele e não dela." },
  { n: 3, mes: "Março", area: "PRAIA", capitulo: 6, texto: "Sexta-feira da Paixão. O mar não devolve ninguém até o domingo, e a vila espera na areia com as redes vazias.\nO 0112 diz que este ano alguém vai chegar pela porta de cima. Acendi uma vela sem saber para quem." },
  { n: 4, mes: "Abril", area: "ENFERMARIA DAS DUNAS", capitulo: 7, texto: "Chegou. Saiu da areia de manhã, com o nome que o 0112 dizia e o rosto dele também.\nContei ao 0112 antes de contar ao doutor. Que Deus me perdoe a pressa." },
  { n: 5, mes: "Maio", area: "CAIS", capitulo: 7, texto: "Ensino o 0112 a escrever. Copio os bilhetes do novo, e ele copia a minha cópia. O R ainda sai torto.\nNo cais a contagem nunca fecha. Já não corrijo." },
  { n: 6, mes: "Junho", area: "CAPELA DOS NAVEGANTES", capitulo: 7, texto: "Procissão de São Pedro. As jangadas saíram com seis e voltaram com sete, e ninguém soube dizer quem era o sétimo.\nAcendi uma vela no altar dos afogados, para que dê certo." },
  { n: 7, mes: "Julho", area: "VILA DOS PESCADORES", capitulo: 8, texto: "Visitei a casa onde nasci e não a reconheci. A rede da varanda era minha.\nO 0112 diz que lá fora ninguém volta, e que isso é liberdade. Ele diz liberdade como quem diz um nome." },
  { n: 8, mes: "Agosto", area: "VILA DOS PESCADORES", capitulo: 8, texto: "Os amigos do novo recebem bilhetes que ele não escreveu. Sei porque fui eu que ensinei a letra.\nSinto culpa e não paro. Rezo à noite e, de manhã, copio outra página." },
  { n: 9, mes: "Setembro", area: "CAIS", capitulo: 8, texto: "Mestre Arlindo me contou que o meu primeiro sal, o de 1889, está guardado no farol. Fui ver.\nLembrei de tudo o que esqueci nestas trinta e uma voltas. Lembrei também de como se prende um afogado." },
  { n: 10, mes: "Outubro", area: "CAPELA DOS NAVEGANTES", capitulo: 8, texto: "Confessei na capela: estou ajudando a tirar um menino do mar e a pôr outro no lugar.\nO padre refeito não me deu penitência. Disse que aqui ninguém precisa." },
  { n: 11, mes: "Novembro", area: "VILA DOS PESCADORES", capitulo: 8, texto: "Finados sem túmulos. Os refeitos batem à porta das próprias casas.\nRezei pelos vivos, como manda a circular, e rezei pelo novo, que ainda não sabe que é vivo." },
  { n: 12, mes: "Dezembro", area: "FAROL", capitulo: 9, texto: "À meia-noite ele vai pedir que você assine. Escrevi tudo isto para te trazer até aqui. Se não quiser trocar, queime o meu primeiro sal." },
  { n: 13, mes: "Março seguinte", area: "O MAR DE DENTRO", capitulo: 10, texto: "Escrevo com a sua letra, {nome}, que já é quase a minha.\nA maré secou e a porta está aberta. Um de nós sai, o outro fica com o leito.\nEu espero do lado de dentro. Sempre esperei." },
];

/** Frase final da página 12, conforme a escolha do porão. */
export const FIM_PAGINA_12: Record<"cosme" | "liberto", string> = {
  cosme: "Ele sabe quem você é agora. É por isso que quer o seu lugar: lá fora, o doutor já tem corpo.",
  liberto: "Você desfez a fórmula uma vez. Ele tem medo de que desfaça de novo. Por isso tem pressa.",
};

export const capituloDaPaginaMar = (n: number) => PAGINAS_MAR.find((x) => x.n === n)?.capitulo ?? 99;
export const paginasDoCapituloMar = (n: number) => PAGINAS_MAR.filter((x) => x.capitulo === n && x.n <= TOTAL_PAGINAS_MAR).map((x) => x.n);
/** A próxima página da Celeste que pode ser achada (saem em ordem). */
export function proximaPaginaMar(tem: number[]): number | null {
  for (let n = 1; n <= TOTAL_PAGINAS_MAR; n++) if (!tem.includes(n)) return n;
  return null;
}
export const temAsDozeMar = (tem: number[]) => Array.from({ length: TOTAL_PAGINAS_MAR }, (_, i) => i + 1).every((n) => tem.includes(n));

/* ---------- Capítulo e transferência ---------- */

type QuemEstaNoMar = { nivel: number; transferidoEm?: Date | string | null; paginasMar?: { n: number }[] };

/** Capítulo de Paracuru (0 = ainda não transferido). */
export function capituloMarDoPaciente(p: QuemEstaNoMar): number {
  if (!p.transferidoEm) return 0;
  const tem = new Set((p.paginasMar ?? []).map((x) => x.n));
  let atual = CAPITULO_CHEGADA;
  for (const c of CAPITULOS_MAR) {
    if (c.n <= CAPITULO_CHEGADA || c.n > CAPITULO_MAR_MAX) continue;
    if (p.nivel >= c.nivel && paginasDoCapituloMar(c.n - 1).every((n) => tem.has(n))) atual = c.n;
    else break;
  }
  return atual;
}

/** Pode receber a ordem de transferência? Devolve o motivo se não puder. */
export function motivoSemTransferencia(p: { nivel: number; final?: string | null; transferidoEm?: Date | string | null }): string | null {
  if (p.transferidoEm) return "A transferência já foi feita.";
  if (!p.final) return "A escolha do porão ainda não foi feita.";
  if (p.nivel < NIVEL_TRANSFERENCIA) return `A transferência abre no nível ${NIVEL_TRANSFERENCIA}.`;
  return null;
}

/* ---------- Sais do mar ---------- */

export type RaridadeMar = "comum" | "incomum" | "rara" | "lendaria";
export type SalMar = { id: string; nome: string; raridade: RaridadeMar; descricao: string; fala: string; area: string | null };

/** Chance de um frasco do mar por ordem concluída, nas áreas que têm sais. */
export const CHANCE_FRASCO_MAR = 0.01;
export const PESO_RARIDADE_MAR: Record<RaridadeMar, number> = { comum: 20, incomum: 14, rara: 5, lendaria: 1 };

export const SAIS_MAR: SalMar[] = [
  { id: "damiao", nome: "Seu Damião", raridade: "comum", area: "CAIS", descricao: "Jangadeiro, o primeiro a voltar em 1889.", fala: "o mar me devolve toda manhã. eu já não sei o que ele fica" },
  { id: "fatima", nome: "Dona Fátima", raridade: "comum", area: "VILA DOS PESCADORES", descricao: "Rendeira de bilro.", fala: "um ponto por volta. a renda já dá a volta na vila" },
  { id: "ze", nome: "Zé Pequeno", raridade: "comum", area: "PRAIA", descricao: "Menino das dunas.", fala: "pega eu, que eu volto" },
  { id: "arlindo", nome: "Mestre Arlindo", raridade: "incomum", area: "VILA DOS PESCADORES", descricao: "Salgador: secava os mortos ao sol.", fala: "sal bom é o que guarda o nome" },
  { id: "maria", nome: "Maria do Farol", raridade: "incomum", area: "FAROL", descricao: "Faroleira.", fala: "acendo para quem não quer voltar também" },
  { id: "celeste", nome: "Irmã Celeste (1889)", raridade: "rara", area: null, descricao: "O primeiro sal dela, antes das 31 voltas.", fala: "eu lembro de tudo que ela esqueceu. até de como se prende um afogado" },
  { id: "aristoph", nome: "Dr. Aristoph, refeito", raridade: "rara", area: "ENFERMARIA DAS DUNAS", descricao: "O médico, morto em 1998, que não sabe.", fala: "já examinei você. ontem. há setenta anos" },
  { id: "teiu", nome: "Teiú, o que troca de pele", raridade: "lendaria", area: "O MAR DE DENTRO", descricao: "Lagarto humanoide das dunas, mais velho que a vila.", fala: "toda pele é emprestada. a sua também" },
];
export const SAL_CELESTE = "celeste";
export const ehSalMar = (id: unknown): id is string => typeof id === "string" && SAIS_MAR.some((s) => s.id === id);
/** A área devolve frascos? (só as que têm sais próprios) */
export const areaDaFrascos = (area: string | undefined | null) => !!area && SAIS_MAR.some((s) => s.area === area);

/** Sorteia o sal de um frasco achado na área (pesos por raridade). `r` entre 0 e 1. */
export function sortearSalMar(area: string, r: number): SalMar {
  const daArea = SAIS_MAR.filter((s) => s.area === area);
  const lista = daArea.length ? daArea : SAIS_MAR.filter((s) => s.area);
  const total = lista.reduce((t, s) => t + PESO_RARIDADE_MAR[s.raridade], 0);
  let resto = r * total;
  for (const s of lista) {
    resto -= PESO_RARIDADE_MAR[s.raridade];
    if (resto < 0) return s;
  }
  return lista[0];
}

/** Depois dos 12 papéis, se o sal da Celeste ainda faltar, o próximo frasco é o dela. */
export const celesteGarantida = (p: { paginasMar: { n: number }[]; saisMar: Record<string, number> }) =>
  temAsDozeMar(p.paginasMar.map((x) => x.n)) && !p.saisMar[SAL_CELESTE];

/* ---------- Ficha ---------- */

/** Diagnóstico de Paracuru por capítulo, em tom burocrático. */
export const DIAGNOSTICOS_MAR: Record<number, string> = {
  6: "Transferência regular. Previsão de alta: não se aplica.",
  7: "Paciente apto às atividades da unidade. Registro de óbito: pendente de confirmação.",
  8: "Ficha em duplicidade no sistema. Aguardando unificação.",
  9: "Unificação das fichas agendada para a próxima maré seca.",
  10: "Unificação em andamento. Manter apenas um registro.",
};
export const diagnosticoMar = (capitulo: number) => DIAGNOSTICOS_MAR[Math.min(10, Math.max(6, capitulo))];

/* ---------- Bilhetes do 0112 em nome do jogador (capítulo 7) ---------- */

/**
 * A partir do capítulo 7, o 0112 de Paracuru escreve aos amigos de quem foi transferido,
 * assinando com o nome dele. Avisa sobre o jogador, como se o impostor fosse o outro.
 * Regras: textos fixos (iguais para todos), em ordem, sem repetir; no máximo um por dia por amigo;
 * sem resposta; nada de ameaça, dados ou vida real. Quem ainda está na serra só recebe pistas vagas.
 */
export const CAPITULO_BILHETES_FORJADOS = 7;
export const FALAS_FORJADAS_SERRA = [
  "Se chegar bilhete meu com areia dentro, não fui eu que dobrei.",
  "O que anda assinando por mim tem cheiro de sal. Eu nunca fui à praia.",
  "Eu dobro meus bilhetes em três. Se vier dobrado em quatro, é dele.",
  "Ele aprendeu a minha letra pelas costas. Repare no R.",
  "Se eu disser que o mar é bonito, não sou eu.",
  "Estou mais longe do que pareço. O que ficou no meu leito escreve melhor do que eu.",
];
export const FALAS_FORJADAS_MAR: { capitulo: number; texto: string }[] = [
  { capitulo: 7, texto: "O de Paracuru não sou eu. Ele chegou com a maré, e eu, antes dela." },
  { capitulo: 7, texto: "Se ele perguntar pelo seu leito, diga que está ocupado." },
  { capitulo: 7, texto: "Ele está aprendendo a minha letra. Esta aqui já é quase a dele." },
  { capitulo: 8, texto: "No Dia de Finados ele acendeu uma vela com o meu nome. Eu ainda estou aqui." },
  { capitulo: 8, texto: "Não aceite nada que ele mandar acender." },
  { capitulo: 9, texto: "Quando a maré secar, ele vai dizer que precisa ficar. Deixe ele ficar." },
  { capitulo: 9, texto: "Eu sei que este bilhete parece meu. Esse é o problema." },
  { capitulo: 10, texto: "Se você está lendo isto, ele já assina melhor do que eu." },
];
