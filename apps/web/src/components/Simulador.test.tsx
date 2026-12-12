import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MODALIDADES, SIMULACAO, simularApi } from '@/test/ajuda';
import { Simulador } from './Simulador';

describe('Simulador', () => {
  it('mostra parcela, custo total, juros e taxa calculados pela API', async () => {
    const chamadas = simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'POST /simulacoes': { corpo: SIMULACAO } });
    render(<Simulador />);
    expect(await screen.findByText('R$ 1.065,20')).toBeInTheDocument();
    expect(screen.getByText('R$ 12.782,40')).toBeInTheDocument();
    expect(screen.getByText('R$ 2.782,40')).toBeInTheDocument();
    expect(screen.getByText('3,99% a.m.')).toBeInTheDocument();
    expect(screen.getByText(/12 parcelas fixas/)).toBeInTheDocument();
    expect(screen.queryByText(/Parcela sobre a renda/)).not.toBeInTheDocument();
    const simulacao = chamadas.find((c) => c.caminho === '/simulacoes');
    expect(simulacao?.corpo).toEqual({ modalidade: 'EMPRESTIMO_PESSOAL', valorCentavos: 1_000_000, parcelas: 12 });
  });

  it('envia valores em centavos inteiros e inclui a renda quando informada', async () => {
    const chamadas = simularApi({
      'GET /modalidades': { corpo: MODALIDADES },
      'POST /simulacoes': { corpo: { ...SIMULACAO, comprometimentoBps: 3551, acimaDoLimiteRenda: true } },
    });
    const usuario = userEvent.setup();
    render(<Simulador />);
    await screen.findByText('R$ 1.065,20');
    await usuario.type(screen.getByLabelText('Renda mensal (opcional)'), '3.000,00');
    expect(await screen.findByText('35,51%')).toBeInTheDocument();
    expect(screen.getByText(/A parcela passa de 30,00% da sua renda/)).toBeInTheDocument();
    await waitFor(() => expect(chamadas.at(-1)?.corpo).toMatchObject({ rendaMensalCentavos: 300_000, valorCentavos: 1_000_000 }));
  });

  it('avisa quando o valor sai da faixa da modalidade e não consulta a API', async () => {
    const chamadas = simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'POST /simulacoes': { corpo: SIMULACAO } });
    const usuario = userEvent.setup();
    render(<Simulador inicial={{ valor: '' }} />);
    expect(await screen.findByText('Informe o valor desejado.')).toBeInTheDocument();
    await usuario.type(screen.getByLabelText('Valor desejado'), '100,00');
    expect(await screen.findByText(/o valor vai de R\$ 500,00 a R\$ 50.000,00/)).toBeInTheDocument();
    expect(chamadas.filter((c) => c.caminho === '/simulacoes')).toHaveLength(0);
  });

  it('troca de modalidade e mostra os limites dela', async () => {
    simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'POST /simulacoes': { corpo: SIMULACAO } });
    const usuario = userEvent.setup();
    render(<Simulador />);
    await screen.findByText('De 3 a 48 parcelas');
    await usuario.selectOptions(screen.getByLabelText('Modalidade'), 'CONSIGNADO');
    expect(screen.getByText('De 6 a 96 parcelas')).toBeInTheDocument();
    expect(screen.getByText(/Taxa de referência: 1,79% a.m./)).toBeInTheDocument();
  });

  it('informa quem usa o simulador sobre a entrada e a validade', async () => {
    simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'POST /simulacoes': { corpo: SIMULACAO } });
    const aoMudar = jest.fn();
    const usuario = userEvent.setup();
    render(<Simulador aoMudar={aoMudar} rendaObrigatoria />);
    await screen.findByText('R$ 1.065,20');
    expect(aoMudar).toHaveBeenLastCalledWith(expect.objectContaining({ valor: '10.000,00', renda: '' }), false);
    await usuario.type(screen.getByLabelText('Renda mensal'), '5000');
    await waitFor(() => expect(aoMudar).toHaveBeenLastCalledWith(expect.objectContaining({ renda: '5000' }), true));
  });

  it('mostra o erro quando a API falha', async () => {
    simularApi({
      'GET /modalidades': { corpo: MODALIDADES },
      'POST /simulacoes': { status: 400, corpo: { message: 'Valor fora da faixa permitida.' } },
    });
    render(<Simulador />);
    expect(await screen.findByText('Valor fora da faixa permitida.')).toBeInTheDocument();
  });

  it('mostra o erro quando as modalidades não carregam', async () => {
    simularApi({ 'GET /modalidades': { status: 500 } });
    render(<Simulador />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível concluir a operação');
    expect(screen.getByRole('option', { name: 'Carregando…' })).toBeInTheDocument();
  });
});
