import Link from "next/link";

export const metadata = { title: "Hospital Marito · App" };

/** O jogo saiu do site: esta página explica como instalar o app. */
export default function PaginaApp() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="m-0 font-maquina text-lg font-normal">O HOSPITAL MARITO AGORA É UM APP</h1>
      <p className="m-0 text-sm leading-normal">
        A internação, as ordens, os papéis e os sais estão só no aplicativo do celular. O seu prontuário é o mesmo: entre no app com o
        número e a senha de sempre.
      </p>
      <div className="flex flex-col gap-1.5 border-[1.5px] border-tinta p-3">
        <span className="rotulo">ANDROID</span>
        <p className="m-0 text-sm leading-snug">Instale o arquivo do app (APK) que a equipe enviar. O link de download vai aparecer aqui.</p>
      </div>
      <div className="flex flex-col gap-1.5 border-[1.5px] border-tinta p-3">
        <span className="rotulo">IPHONE</span>
        <p className="m-0 text-sm leading-snug">Instale o Expo Go pela App Store e abra o link ou o QR code que a equipe enviar.</p>
      </div>
      <p className="m-0 font-mao text-xl leading-tight text-caneta">não adianta procurar o prontuário aqui. ele foi transferido.</p>
      <Link href="/login" className="btn min-h-11 text-xs tracking-[.5px]">ACESSO DA COORDENAÇÃO</Link>
    </section>
  );
}
