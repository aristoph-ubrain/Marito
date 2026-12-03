import { Suspense } from "react";
import { Carregando } from "@/components/Carregando";
import { CAPITULOS, capituloLiberado } from "@/lib/capitulos";
import { coordenadorAtual } from "@/lib/dal";
import { colecaoPacientes } from "@/lib/pacientes";
import { liberarCapitulo } from "./actions";

async function Painel() {
  await coordenadorAtual();
  const [atual, total] = await Promise.all([capituloLiberado(), (await colecaoPacientes()).estimatedDocumentCount()]);
  return (
    <section className="flex flex-col gap-4">
      <h2 className="m-0 font-maquina text-lg font-normal">CAPÍTULOS DA HISTÓRIA</h2>
      <p className="m-0 text-xs leading-snug opacity-85">
        Cada capítulo liberado vale para os {total} paciente(s) ao mesmo tempo: abre as áreas dele (cada uma ainda pede o seu nível) e as
        páginas dos papéis de Cosme Barbosa. Libere um por vez.
      </p>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {CAPITULOS.map((c) => {
          const liberado = c.n <= atual;
          const proximo = c.n === atual + 1;
          return (
            <li key={c.n} className={`flex flex-col gap-2 border-[1.5px] p-3 ${liberado ? "border-tinta" : "border-dashed border-tinta/60"}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-maquina text-base">
                  {c.n}. {c.titulo.toUpperCase()}
                </span>
                <span className={`text-[11px] tracking-[1px] ${liberado ? "text-verde" : "opacity-70"}`}>{liberado ? "LIBERADO" : "FECHADO"}</span>
              </div>
              <span className="text-[11px] opacity-75">
                {c.anos} · áreas: {c.areas.join(", ")}
              </span>
              <span className="text-xs leading-snug">Circular: {c.circular}</span>
              {proximo && (
                <form action={liberarCapitulo.bind(null, c.n)}>
                  <button type="submit" className="btn btn-pri min-h-12 w-full">
                    LIBERAR O CAPÍTULO {c.n} PARA TODOS
                  </button>
                </form>
              )}
              {c.n === atual && atual > 1 && (
                <form action={liberarCapitulo.bind(null, c.n - 1)}>
                  <button type="submit" className="btn min-h-11 w-full text-xs">
                    RECOLHER (VOLTAR AO CAPÍTULO {c.n - 1})
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function CoordCapitulosPage() {
  return (
    <Suspense fallback={<Carregando texto="Abrindo os capítulos…" />}>
      <Painel />
    </Suspense>
  );
}
