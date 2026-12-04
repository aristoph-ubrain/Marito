import { redirect } from "next/navigation";

/** Os capítulos agora avançam sozinhos para cada paciente (nível + papéis): não há o que liberar. */
export default function Pagina(): never {
  redirect("/coordenacao/missoes");
}
