import Link from 'next/link';
import { Simulador } from '@/components/Simulador';

const PASSOS = [
  { titulo: 'Simule', texto: 'Veja o valor da parcela e o custo total antes de pedir.' },
  { titulo: 'Solicite', texto: 'Informe sua renda e envie os comprovantes em poucos minutos.' },
  { titulo: 'Acompanhe', texto: 'Saiba em que etapa está o pedido e o motivo de cada decisão.' },
];

export default function PaginaInicial() {
  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-3xl font-bold tracking-tight text-tinta">Crédito com clareza, do pedido à contratação</h1>
        <p className="mt-2 max-w-2xl text-tinta-suave">
          Simule agora, sem cadastro. Você vê quanto vai pagar por mês e no total antes de decidir.
        </p>
      </section>

      <section className="cartao" aria-labelledby="titulo-simulador">
        <h2 id="titulo-simulador" className="titulo-secao">
          Simule seu crédito
        </h2>
        <Simulador />
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-borda pt-4">
          <Link href="/cadastro" className="botao botao-primario">
            Criar conta e solicitar
          </Link>
          <Link href="/entrar" className="text-sm font-medium text-marca hover:underline">
            Já tenho conta
          </Link>
        </div>
      </section>

      <section aria-label="Como funciona" className="grid gap-4 sm:grid-cols-3">
        {PASSOS.map((passo, indice) => (
          <div key={passo.titulo} className="cartao">
            <p className="text-sm font-semibold text-marca">Passo {indice + 1}</p>
            <h3 className="mt-1 font-semibold">{passo.titulo}</h3>
            <p className="mt-1 text-sm text-tinta-suave">{passo.texto}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
