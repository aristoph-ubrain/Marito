import { redirect } from "next/navigation";

/**
 * As telas do paciente no site foram desativadas: o jogo é só pelo app.
 * As ações em ./actions.ts continuam valendo: a API do app (/api/app/acao) usa as mesmas.
 */
export default function LayoutPaciente(): never {
  redirect("/app");
}
