/** Figurinhas de Paracuru (11 a 13): saem na primeira queima do frasco de cada um nos sais do mar. */
import { ehOpcaoFoto, type OpcaoFoto } from "@/components/Figurinha";

export const FOTOS_MAR = { 11: "teiu", 12: "damiao", 13: "fatima" } as const;
export type OpcaoFotoMar = keyof typeof FOTOS_MAR;
/** Todas as fotos que o jogo aceita: as 10 da serra e as 3 de Paracuru. */
export type OpcaoFotoJogo = OpcaoFoto | OpcaoFotoMar;

export const ehFotoJogo = (v: unknown): v is OpcaoFotoJogo => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 13;

type ComSais = { saisMar?: Record<string, number> };

/** As da serra estão sempre liberadas; as de Paracuru, depois de queimar o frasco daquela pessoa. */
export const fotoLiberada = (p: ComSais, n: OpcaoFotoJogo) => n <= 10 || !!p.saisMar?.[FOTOS_MAR[n as OpcaoFotoMar]];

export const fotosMarLiberadas = (p: ComSais): OpcaoFotoMar[] =>
  ([11, 12, 13] as const).filter((n) => !!p.saisMar?.[FOTOS_MAR[n]]);

/** A figurinha que um sal libera, se ele tiver uma. */
export const fotoDoSal = (salId: string): OpcaoFotoMar | null => {
  const n = (Object.keys(FOTOS_MAR) as unknown as string[]).find((k) => FOTOS_MAR[Number(k) as OpcaoFotoMar] === salId);
  return n ? (Number(n) as OpcaoFotoMar) : null;
};

/** O site só desenha as 10 da serra: as de Paracuru ficam no app. */
export const fotoDoSite = (f: number | null | undefined): OpcaoFoto | null => (ehOpcaoFoto(f) ? f : null);
