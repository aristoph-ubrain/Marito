"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { dois, duracaoTexto, DURACOES_MISSAO } from "@/lib/regras";
import { salvarOrdem } from "../actions";

const ALAS = ["RECEPÇÃO", "FARMÁCIA", "REFEITÓRIO", "DORMITÓRIO", "INTERNAÇÃO", "CONSULTÓRIO", "SUBSOLO", "ALA C", "CAPELA"];

export type OrdemInicial = {
  codigo: string;
  titulo: string;
  ala: string;
  descricao: string;
  nivel: number;
  xp: number;
  duracao: number;
  cosme: { titulo: string; descricao: string } | null;
  publicada: boolean;
  protegida: boolean;
};

export function EditorOrdem({ inicial }: { inicial: OrdemInicial | null }) {
  const router = useRouter();
  const [titulo, setTitulo] = useState(inicial?.titulo ?? "");
  const [ala, setAla] = useState(inicial?.ala ?? ALAS[0]);
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [nivel, setNivel] = useState(inicial?.nivel ?? 1);
  const [xp, setXp] = useState(inicial?.xp ?? 50);
  const [duracao, setDuracao] = useState(inicial?.duracao ?? 20);
  const [cosmeTitulo, setCosmeTitulo] = useState(inicial?.cosme?.titulo ?? "");
  const [cosmeDescricao, setCosmeDescricao] = useState(inicial?.cosme?.descricao ?? "");
  const [salvando, iniciar] = useTransition();
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const bloqueada = !!inicial?.protegida;
  const opcoesDuracao = [...new Set([...DURACOES_MISSAO, duracao])].sort((a, b) => a - b);

  const salvar = (publicar: boolean) => {
    setMsg(null);
    iniciar(async () => {
      const r = await salvarOrdem({ titulo, ala, descricao, nivel, xp, duracao, cosme: { titulo: cosmeTitulo, descricao: cosmeDescricao } }, publicar, inicial?.codigo);
      if (!r.ok) return setMsg({ texto: r.erro, ok: false });
      router.push("/coordenacao/missoes");
      router.refresh();
    });
  };

  const corSit = inicial?.publicada ? "var(--color-verde)" : "var(--color-ocre)";

  return (
    <>
      <Link href="/coordenacao/missoes" className="text-xs">← Voltar às ordens</Link>
      <div className="flex items-end justify-between border-b border-tinta pb-2">
        <div className="flex flex-col gap-0.5">
          <span className="rotulo">{inicial ? "EDIÇÃO DE ORDEM" : "NOVA ORDEM"}</span>
          <span className="font-maquina text-2xl leading-none">{inicial?.codigo ?? "OS-···"}</span>
        </div>
        <span className="border-2 px-1.5 py-0.5 text-[11px] tracking-[1px]" style={{ borderColor: corSit, color: corSit }}>
          {inicial ? (inicial.publicada ? "PUBLICADA" : "RASCUNHO") : "NÃO SALVA"}
        </span>
      </div>

      {bloqueada && (
        <p role="alert" className="m-0 border border-dashed border-carimbo p-2 text-xs text-carimbo">
          Ordem protegida. Edição bloqueada. Responsável não identificado.
        </p>
      )}

      <fieldset disabled={bloqueada || salvando} className="m-0 flex flex-col gap-5 border-0 p-0">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="titulo" className="rotulo">TÍTULO</label>
          <input id="titulo" className="campo" maxLength={80} value={titulo} onChange={(e) => { setTitulo(e.target.value); setMsg(null); }} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ala" className="rotulo">ALA</label>
          <select id="ala" className="campo" value={ala} onChange={(e) => setAla(e.target.value)}>
            {ALAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="descricao" className="rotulo">DESCRIÇÃO (visível ao paciente)</label>
          <textarea id="descricao" className="campo" rows={3} maxLength={500} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="rotulo" id="nivel-rotulo">NÍVEL MÍNIMO DO PACIENTE</span>
          <div className="flex items-center gap-1" role="group" aria-labelledby="nivel-rotulo">
            <button type="button" className="btn h-11 w-11 p-0 text-lg" aria-label="Diminuir nível" onClick={() => setNivel((n) => Math.max(1, n - 1))}>−</button>
            <b className="flex-1 text-center font-maquina text-lg" aria-live="polite">Nv. {dois(nivel)}</b>
            <button type="button" className="btn h-11 w-11 p-0 text-lg" aria-label="Aumentar nível" onClick={() => setNivel((n) => Math.min(999, n + 1))}>+</button>
          </div>
          <span className="text-[11px] leading-snug opacity-70">O paciente também precisa ter acesso à ala da ordem.</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1.5">
            <span className="rotulo">RECOMPENSA (XP)</span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn h-11 w-11 p-0 text-lg" aria-label="Menos XP" onClick={() => setXp((x) => Math.max(0, x - 10))}>−</button>
              <b className="flex-1 text-center font-maquina text-lg">{xp}</b>
              <button type="button" className="btn h-11 w-11 p-0 text-lg" aria-label="Mais XP" onClick={() => setXp((x) => x + 10)}>+</button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="duracao" className="rotulo">DURAÇÃO</label>
            <select id="duracao" className="campo" value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
              {opcoesDuracao.map((d) => <option key={d} value={d}>{duracaoTexto(d)}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-[1.5px] border-dashed border-tinta p-3">
          <span className="rotulo">VOZ DE COSME (opcional)</span>
          <span className="text-[11px] leading-snug opacity-75">
            Como a ordem aparece no modo Cosme, para quem aceitou no porão: a mesma tarefa, escrita por ele. Em branco, vale o texto normal.
          </span>
          <label htmlFor="cosme-titulo" className="rotulo">TÍTULO NA VOZ DE COSME</label>
          <input id="cosme-titulo" className="campo" maxLength={80} placeholder="Ex.: Separar os frascos que ainda respondem" value={cosmeTitulo} onChange={(e) => { setCosmeTitulo(e.target.value); setMsg(null); }} />
          <label htmlFor="cosme-descricao" className="rotulo">DESCRIÇÃO NA VOZ DE COSME</label>
          <textarea id="cosme-descricao" className="campo" rows={2} maxLength={500} placeholder="Ex.: Os outros, guardar no frio." value={cosmeDescricao} onChange={(e) => setCosmeDescricao(e.target.value)} />
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <span className="rotulo">PRÉ-VISUALIZAÇÃO · COMO O PACIENTE VÊ</span>
        <div className="flex flex-col gap-1.5 border-[1.5px] border-tinta bg-papel-claro p-3 shadow-[3px_3px_0_rgba(43,38,32,.25)]">
          <div className="flex justify-between border-b border-dashed border-tinta pb-1 text-[11px]"><span>{inicial?.codigo ?? "OS-···"}</span><span>{ala}</span></div>
          <b className="font-maquina text-base font-normal">{titulo || "(sem título)"}</b>
          {descricao && <p className="m-0 text-xs leading-snug opacity-90">{descricao}</p>}
          <div className="flex flex-wrap gap-1.5">
            <span className="border-[1.5px] border-tinta px-1.5 py-0.5 text-[11px]">NÍVEL MÍNIMO {dois(nivel)}</span>
          </div>
          <div className="flex justify-between border-t border-dashed border-tinta pt-1 text-xs">
            <span><b>Recompensa:</b> +{xp} XP</span><span>Duração {duracaoTexto(duracao)}</span>
          </div>
        </div>
        {cosmeTitulo.trim() && (
          <div className="flex flex-col gap-1 border-[1.5px] border-tinta bg-[#ead9ae] p-3 text-[#4a3220]">
            <span className="text-[11px] tracking-[1px]">NO MODO COSME</span>
            <b className="font-normal italic">{cosmeTitulo}</b>
            {cosmeDescricao && <p className="m-0 text-xs italic leading-snug">{cosmeDescricao}</p>}
          </div>
        )}
      </div>

      {msg && (
        <p role="status" className={`m-0 border border-dashed p-2 text-xs ${msg.ok ? "border-verde text-verde" : "border-carimbo text-carimbo"}`}>{msg.texto}</p>
      )}

      <div className="flex flex-col gap-2">
        <button type="button" className="btn btn-pri min-h-12 text-sm tracking-[1px]" disabled={bloqueada || salvando} onClick={() => salvar(true)}>
          {salvando ? "SALVANDO…" : "PUBLICAR ORDEM"}
        </button>
        <div className="flex gap-2">
          <button type="button" className="btn min-h-12 flex-1" disabled={bloqueada || salvando} onClick={() => salvar(false)}>SALVAR RASCUNHO</button>
          <Link href="/coordenacao/missoes" className="btn min-h-12 flex-1">CANCELAR</Link>
        </div>
      </div>
      <p className="m-0 text-[11px] leading-snug opacity-70">
        Ordens publicadas ficam visíveis imediatamente; só pacientes com o nível mínimo e acesso à ala podem iniciá-las.
      </p>
    </>
  );
}
