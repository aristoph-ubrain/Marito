/**
 * Papéis de Cosme Barbosa (1868–1974): 12 páginas achadas nas missões + a última entrada,
 * escrita com a letra do próprio jogador. Textos originais e funções sem banco (podem ir
 * para o navegador). O autor pode editar data, área e texto; as edições ficam em lib/diario.ts.
 * (No código continua se chamando "diário".)
 */

export type Pagina = {
  n: number; // 1 a 12; 13 = última entrada
  data: string;
  area: string; // nome da área (igual ao campo `ala` das ordens)
  texto: string; // [tarja]…[/tarja] vira tarja preta; \n separa parágrafos
  outra: boolean; // letra de outra pessoa (não a de Cosme)
};

/** Caligrafia de cada página no app: Cosme, o padre (09), o médico (12) e o jogador (última). */
export type Letra = "cosme" | "padre" | "medico" | "paciente";
export const LETRA: Record<number, Letra> = { 9: "padre", 12: "medico", 13: "paciente" };
export const letraDa = (n: number): Letra => LETRA[n] ?? "cosme";
/** Verso de uma página (a 11 traz a fórmula de chamar atrás). */
export const VERSO: Record<number, string> = { 11: "Sal que se guardou, levanta pelo nome que te dou." };
/** Capítulo em que cada página pode aparecer. */
export const CAPITULO_PAGINA: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 2, 6: 3, 7: 3, 8: 3, 9: 4, 10: 4, 11: 4, 12: 5, 13: 5 };
/** Troca {nome} e {hoje} da última entrada pelos dados do jogador. */
export const personalizar = (texto: string, nome: string, hoje: string) => texto.replaceAll("{nome}", nome).replaceAll("{hoje}", hoje);

export const TOTAL_PAGINAS = 12;
export const ULTIMA = 13;
/** Página que todo paciente já recebe na internação. */
export const PAGINA_INICIAL = 1;
/** Chance de achar uma página ao concluir uma ordem (na área da ordem). */
export const CHANCE_PAGINA = 0.01;
export const LIMITE_TEXTO_PAGINA = 1200;
/** Áreas que não podem ser trocadas pelo Mestre (página da Ala Zero e a última). */
export const AREA_FIXA: Record<number, string> = { 12: "ALA ZERO", 13: "ALA ZERO" };

export const PAGINAS_ORIGINAIS: Pagina[] = [
  { n: 1, data: "14/03/1868", area: "RECEPÇÃO", outra: false, texto: "Comprei hoje, por quarenta mil-réis e uma promessa, as terras ao sul da vila, no caminho de Antônio Diogo. Ainda não têm nome. Hão de ter.\nA casa grande está de pé. O porão é seco e fundo, e a terra lá embaixo guarda o frio como quem guarda segredo.\nDisse ao escrivão que sou boticário vindo de Pernambuco. Ele escreveu sem levantar os olhos. Melhor assim: quem não me olha não me lembra.\nTrouxe onze frascos e o caderno do meu mestre. Viajaram bem. Um deles bateu na tampa a noite inteira, mas isso é costume. Amanhã começo a cavar." },
  { n: 2, data: "02/06/1868", area: "DORMITÓRIO", outra: false, texto: "Subiu a ladeira uma mulher com febre de três dias, o menino amarrado nas costas. Dei a ela chá de casca de [tarja]aroeira[/tarja] e a febre baixou antes da noite. Não cobrei. Ela beijou minha mão e disse que eu tenho as mãos frias de santo.\nHão de vir mais. Os doentes são a melhor estrada que há: ninguém pergunta para onde vai quem sobe doente, e ninguém estranha quando ele não desce.\nAinda não. Por ora, só curo. Preciso que gostem de mim.\nMedi o porão: nove passos por doze. Cabe uma vila inteira, se for reduzida direito." },
  { n: 3, data: "18/08/1870", area: "FARMÁCIA", outra: false, texto: "Meu mestre escrevia que tudo o que vive deixa um sal, como a lenha deixa cinza. A cinza é o que sobra; o sal é o que fica.\nQuem recolhe o sal inteiro, sem perder um grão, guarda a pessoa num frasco do tamanho de um dedo. E quem sabe a fórmula de chamar pode tê-la de volta, sentada à mesa, enquanto durar a vela.\nExperimentei hoje com um bode. Voltou. Ficou de pé no meio da sala me olhando, depois deitou e virou pó de novo.\nO pó é azulado. Não esperava a cor." },
  { n: 4, data: "09/04/1872", area: "CONSULTÓRIO", outra: false, texto: "O vigário da Conceição subiu para agradecer a febre do sacristão. Ficou na porta, não quis entrar. Perguntou de onde vem tanto vidro.\nRespondi que de Pernambuco, como eu. Perguntou de onde em Pernambuco. Disse Olinda, e ele sorriu como quem guarda a resposta para conferir depois. Gosto dele. Homens que conferem são os que mais tarde mais servem.\nNota: a fórmula de chamar tem duas partes. A primeira traz. A mesma, dita ao contrário, desfaz. Nunca escrever as duas na mesma folha." },
  { n: 5, data: "03/12/1876", area: "FARMÁCIA", outra: false, texto: "Não chove. O povo da vila diz que é castigo e olha para cima. Eu olho para baixo: a terra do porão continua fria, mesmo agora.\nA obra grande não é guardar os outros. É guardar a mim. Este corpo começa a pesar nos joelhos, e nenhum sal se recolhe direito de quem já está gasto.\nPreciso de tempo, e o tempo, aprendi, se compra com sangue do mesmo sangue. Deixei um filho em Olinda, em 1821. Ele terá filhos. Os filhos dele terão filhos.\nUm deles há de servir." },
  { n: 6, data: "21/03/1877", area: "SUBSOLO", outra: false, texto: "Dia de São José e nem uma nuvem. Já passam pela estrada famílias inteiras vindas de Quixeramobim e de Canindé, deixando os bichos mortos pelo caminho. Sobem a serra atrás de água. Pedem pouso. Eu dou.\nHoje ficou um homem chamado Severino, que fala pouco e come de cabeça baixa. Perguntei se tem parentes à espera. Disse que não tem mais ninguém. Anotei o nome.\nNa vila começaram a dizer que no meu sítio não se ouve cachorro latir. Não é verdade. Eu não tenho cachorro." },
  { n: 7, data: "09/07/1878", area: "ALA C", outra: false, texto: "Subiu uma mulher, Maria das Dores, com a filha. A filha desceu sozinha dois dias depois e contou na vila que a mãe tinha ficado para me ajudar na casa. Não contou que eu lhe dei [tarja]água de dormideira[/tarja] para esquecer o caminho.\nAgora, na venda, chamam este lugar de Sítio do Susto. Um tropeiro me contou rindo, sem saber do que ria. Achei o nome justo e passei a usá-lo nas cartas.\nContagem do porão: catorze frascos com nome. Não guardo os que não têm nome. Sal sem nome não responde quando se chama." },
  { n: 8, data: "02/10/1880", area: "SUBSOLO", outra: false, texto: "O trem chegou a Acarape e, com ele, os meus caixotes de Fortaleza, trazidos pelo tropeiro Joaquim.\nJoaquim abriu um deles no caminho. Sei porque a palha voltou arrumada demais. Não falou nada, mas na última viagem não quis café, e quem recusa café no sertão já decidiu alguma coisa.\nJoaquim agora está na prateleira de baixo, entre a Rita e o menino das águas.\nO vigário escreveu ao bispo. Soube pelo sacristão, que ainda me deve a febre. Fez mal: o bispo está longe, e eu estou perto." },
  { n: 9, data: "25/03/1883", area: "CAPELA", outra: true, texto: "Escrevo pela mão do Padre Inácio, que chamei esta noite para isso. Obedece mal, mas tem letra bonita.\nHoje Acarape libertou todos os seus cativos, a primeira vila do Império a fazê-lo. Desci para ver a festa. Havia fogos, banda e um velho liberto chamado Benedito, que me olhou e disse alto, na frente de todos: “Esse homem está no retrato da casa do meu antigo senhor, pintado em mil oitocentos e vinte. Do mesmo jeito.”\nRiram dele. Eu não ri.\nPode largar a pena, padre." },
  { n: 10, data: "11/04/1886", area: "INTERNAÇÃO", outra: false, texto: "Os libertos não esquecem. Benedito e os filhos andam pelas estradas perguntando pelos retirantes de 77, de casa em casa, e escrevem os nomes num caderno, como eu. Somos dois contadores agora. Fiz a conta deles e a minha: batem.\nLevei a obra mais para o fundo, onde a terra do porão desce por si e eu não cavei. Achei lá embaixo uma parede que não fiz.\nEncostei o ouvido. Do outro lado alguém contava baixinho, em voz de menino: quinze, dezesseis, dezessete." },
  { n: 11, data: "16/06/1889", area: "CAPELA", outra: false, texto: "A vila agora se chama Redenção, por causa deles. Ouço do porão os tambores subindo a ladeira.\nNão há tempo de ensinar ninguém. Esta noite faço em mim o que fiz nos outros. O meu frasco vai com a menina C., que curei de febre em 1879 e que desde então me chama de santo. Leva-o ao primeiro neto do meu filho que aparecer, com um bilhete: guardar no frio, não abrir, não chamar. Ela não sabe o que leva. Melhor assim. O resto queima comigo. Não me importo. Fogo não desfaz sal; só a fórmula desfaz.\nEscrevo a fórmula de chamar no verso desta folha. A de desfazer fica com o padre, e o padre fica aqui.\nSe você está lendo, já está perto." },
  { n: 12, data: "03/09/1974", area: "ALA ZERO", outra: true, texto: "Escrevo pela mão do Dr. Teodoro Prado, que desceu hoje ao porão com uma lanterna e a curiosidade de homem estudado. A lanterna apagou primeiro.\nOitenta e cinco anos de frio me ensinaram paciência, mas não me ensinaram a contar gente. Preciso que contem por mim.\nPedi um hospital, e fizeram um hospital. Pedi seis colunas na ficha, e uma delas chamada Vínculo. Pedi um leito sem internação. Quem tiver o meu sangue há de dar ponto alto onde eu dei, e o sistema vai medir cada um que entrar até achar o corpo que me comporte.\nO leito 0112 fica reservado. Assinei a doação como sempre assinei." },
  { n: 13, data: "{hoje}", area: "ALA ZERO", outra: true, texto: "Escrevo com a sua mão, {nome}, e ela é boa: firme, de quem aprendeu a obedecer à ficha.\nVocê fez tudo o que pedimos. Mediu a força, a sorte, o vínculo. Andou pelas salas que eram minhas. Queimou os meus sais e ouviu cada um deles dizer o meu nome. Não foi acaso. Nada aqui é acaso desde 1868.\nO frasco que falta está com você agora. Você conhece as duas partes: uma está no verso da folha da Capela, a outra o padre disse quando você o queimou.\nDiga a primeira, e eu entro. Diga ao contrário, e eu acabo. Qualquer uma das duas, diga em voz alta.\nEu espero. Sempre esperei." },
];

/** A próxima página que pode ser achada: a primeira que falta (as páginas saem em ordem). */
export function proximaPagina(tem: number[]): number | null {
  for (let n = 1; n <= TOTAL_PAGINAS; n++) if (!tem.includes(n)) return n;
  return null;
}

export const ehNumeroPagina = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= ULTIMA;

/** Divide o texto em trechos normais e tarjados, para desenhar a tarja preta. */
export function trechos(texto: string): { t: string; tarja: boolean }[] {
  const out: { t: string; tarja: boolean }[] = [];
  const re = /\[tarja\]([\s\S]*?)\[\/tarja\]/g;
  let i = 0;
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    if (m.index > i) out.push({ t: texto.slice(i, m.index), tarja: false });
    out.push({ t: m[1], tarja: true });
    i = m.index + m[0].length;
  }
  if (i < texto.length) out.push({ t: texto.slice(i), tarja: false });
  return out;
}

/** Texto sem as marcas de tarja (a parte tarjada vira █). */
export const semMarcas = (texto: string) => texto.replace(/\[tarja\]([\s\S]*?)\[\/tarja\]/g, (_, x: string) => "█".repeat(Math.max(4, x.length)));
