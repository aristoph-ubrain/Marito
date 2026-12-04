"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Carimbo } from "@/components/ui";
import { entrarCoordenacao, sair } from "../actions";

/** Acesso ao painel do autor (coordenação). O jogo dos pacientes é só pelo app. */
export function FormLogin() {
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState(false);
  const [entrando, iniciar] = useTransition();

  const entrar = (e: React.FormEvent) => {
    e.preventDefault();
    const u = usuario.trim();
    if (!u || !senha) return setErro("Preencha o usuário e a senha.");
    setErro("");
    iniciar(async () => {
      const r = await entrarCoordenacao(u, senha);
      if (!r.ok) return setErro(r.erro);
      setOk(true);
    });
  };

  if (ok) {
    return (
      <div className="flex flex-col gap-3.5">
        <Carimbo cor="verde" giro={-3} tamanho={16}>ACESSO AUTORIZADO</Carimbo>
        <p className="m-0 text-sm leading-normal">Membro da equipe identificado. Bem-vindo à coordenação.</p>
        <Link href="/coordenacao/capitulos" className="btn btn-pri min-h-[50px] text-[15px] tracking-[1.5px]">
          ABRIR PAINEL →
        </Link>
        <form action={sair} className="flex flex-col">
          <button type="submit" className="btn">SAIR</button>
        </form>
      </div>
    );
  }

  return (
    <form onSubmit={entrar} className="flex flex-col gap-3.5">
      <h1 className="m-0 font-maquina text-lg font-normal">ACESSO DA COORDENAÇÃO</h1>
      <p className="m-0 text-xs leading-snug opacity-85">
        Pacientes: o Hospital Marito agora funciona só pelo app. <Link href="/app">Como instalar</Link>.
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="usuario" className="rotulo">USUÁRIO DA EQUIPE</label>
        <input id="usuario" autoComplete="username" placeholder="nome.sobrenome" value={usuario}
          onChange={(e) => { setUsuario(e.target.value); setErro(""); }}
          className={`campo text-lg ${erro ? "campo-erro anim-erro" : ""}`} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="senha" className="rotulo">SENHA</label>
        <div className="flex">
          <input id="senha" type={verSenha ? "text" : "password"} autoComplete="current-password" value={senha}
            onChange={(e) => { setSenha(e.target.value); setErro(""); }}
            className={`campo min-w-0 flex-1 border-r-0 text-lg ${erro ? "campo-erro anim-erro" : ""}`} />
          <button type="button" className="btn w-[60px] px-0 text-[11px]" aria-label={verSenha ? "Ocultar senha" : "Mostrar senha"}
            onClick={() => setVerSenha((v) => !v)}>{verSenha ? "OCULTAR" : "VER"}</button>
        </div>
      </div>
      {erro && <p role="alert" className="anim-erro m-0 text-xs text-carimbo">{erro}</p>}
      <button type="submit" disabled={entrando} className="btn btn-pri min-h-[50px] text-[15px] tracking-[1.5px]">
        {entrando ? "VERIFICANDO…" : "ACESSAR O PAINEL"}
      </button>
      <p className="m-0 text-xs leading-snug opacity-75">Contas da coordenação são criadas pela diretoria (npm run db:equipe).</p>
    </form>
  );
}
