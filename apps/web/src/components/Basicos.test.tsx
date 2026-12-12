import { render, screen } from '@testing-library/react';
import { Alerta, AvisoComprometimento, Carregando, Dado, SeloRisco, SeloStatus } from './Basicos';
import { CampoMoeda } from './CampoMoeda';
import { LinhaDoTempo } from './LinhaDoTempo';
import { solicitacao } from '@/test/ajuda';
import userEvent from '@testing-library/user-event';

describe('componentes básicos', () => {
  it('selos mostram o texto, não só a cor', () => {
    render(
      <>
        <SeloStatus status="APROVADA" rotulo="Aprovada" />
        <SeloRisco nivel="ALTO" />
        <SeloRisco nivel={null} />
        <AvisoComprometimento />
        <AvisoComprometimento compacto />
      </>,
    );
    expect(screen.getByText('Aprovada')).toBeInTheDocument();
    expect(screen.getByText('Risco: Alto')).toBeInTheDocument();
    expect(screen.getByText('Risco: Não classificado')).toBeInTheDocument();
    expect(screen.getByText('Parcela acima de 30% da renda')).toBeInTheDocument();
    expect(screen.getByText('Acima de 30%')).toBeInTheDocument();
  });

  it('alerta de erro é anunciado; os demais são status', () => {
    render(
      <>
        <Alerta>Deu errado</Alerta>
        <Alerta tipo="sucesso">Deu certo</Alerta>
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Deu errado');
    expect(screen.getByRole('status')).toHaveTextContent('Deu certo');
  });

  it('Dado e Carregando', () => {
    render(
      <dl>
        <Dado rotulo="Prazo">12 parcelas</Dado>
      </dl>,
    );
    render(<Carregando />);
    expect(screen.getByText('Prazo')).toBeInTheDocument();
    expect(screen.getByText('12 parcelas')).toBeInTheDocument();
    expect(screen.getByText('Carregando…')).toBeInTheDocument();
  });

  it('CampoMoeda só aceita dígitos, ponto e vírgula, e liga a ajuda ou o erro ao campo', async () => {
    const aoMudar = jest.fn();
    const usuario = userEvent.setup();
    const { rerender } = render(<CampoMoeda rotulo="Valor" valor="" aoMudar={aoMudar} ajuda="Em reais" />);
    const campo = screen.getByLabelText('Valor');
    expect(campo).toHaveAccessibleDescription('Em reais');
    await usuario.type(campo, 'a');
    expect(aoMudar).toHaveBeenLastCalledWith('');
    await usuario.type(campo, '7');
    expect(aoMudar).toHaveBeenLastCalledWith('7');

    rerender(<CampoMoeda rotulo="Valor" valor="x" aoMudar={aoMudar} erro="Valor inválido" sufixo="% a.m." prefixo="" />);
    expect(screen.getByLabelText('Valor')).toHaveAccessibleDescription('Valor inválido');
    expect(screen.getByLabelText('Valor')).toBeInvalid();
    expect(screen.getByText('% a.m.')).toBeInTheDocument();
  });

  it('LinhaDoTempo mostra a mudança mais recente primeiro, com quem fez e a observação', () => {
    const historico = [
      ...solicitacao().historico!,
      {
        statusAnterior: 'SOLICITADA' as const,
        statusAnteriorRotulo: 'Solicitada',
        novoStatus: 'EM_ANALISE' as const,
        novoStatusRotulo: 'Em análise',
        dataHora: '2026-12-02T13:00:00.000Z',
        usuarioId: 'a1',
        usuarioNome: 'Ana Analista',
        ator: 'ANALISTA' as const,
        observacao: null,
      },
      {
        statusAnterior: 'APROVADA' as const,
        statusAnteriorRotulo: 'Aprovada',
        novoStatus: 'CANCELADA' as const,
        novoStatusRotulo: 'Cancelada',
        dataHora: '2026-12-10T13:00:00.000Z',
        usuarioId: null,
        usuarioNome: 'Sistema',
        ator: 'SISTEMA' as const,
        observacao: 'Proposta expirada: não foi aceita em 7 dias.',
      },
    ];
    render(<LinhaDoTempo historico={historico} />);
    const itens = screen.getAllByRole('listitem');
    expect(itens).toHaveLength(3);
    expect(itens[0]).toHaveTextContent('Aprovada → Cancelada');
    expect(itens[0]).toHaveTextContent('Sistema (automático)');
    expect(itens[0]).toHaveTextContent('Proposta expirada');
    expect(itens[1]).toHaveTextContent('Solicitada → Em análise');
    expect(itens[1]).toHaveTextContent('Ana Analista (analista)');
    expect(itens[2]).toHaveTextContent('Solicitada');
    expect(itens[2]).toHaveTextContent('Carla Cliente (cliente)');
  });
});
