import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSessao } from '@/lib/sessao';
import { arquivo, CLIENTE, MODALIDADES, PROPOSTA, SIMULACAO, simularApi, solicitacao } from '@/test/ajuda';
import { DetalheSolicitacao } from './DetalheSolicitacao';
import { ListaCliente } from './ListaCliente';
import { NovaSolicitacao } from './NovaSolicitacao';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/lib/sessao', () => ({ useSessao: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  (useSessao as jest.Mock).mockReturnValue({ usuario: CLIENTE, carregando: false });
});

describe('Minhas solicitações', () => {
  it('lista os pedidos com status e chama atenção para proposta e pendência', async () => {
    simularApi({
      'GET /solicitacoes/minhas': {
        corpo: [
          solicitacao({ id: 's1', status: 'APROVADA', statusRotulo: 'Aprovada' }),
          solicitacao({ id: 's2', status: 'PENDENTE_DOCUMENTACAO', statusRotulo: 'Pendente de documentação', modalidadeNome: 'Crédito consignado' }),
          solicitacao({ id: 's3' }),
        ],
      },
    });
    render(<ListaCliente />);
    expect(await screen.findByText('Crédito consignado')).toBeInTheDocument();
    const links = screen.getAllByRole('link').filter((l) => l.getAttribute('href')?.startsWith('/cliente/solicitacoes/'));
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/cliente/solicitacoes/s1',
      '/cliente/solicitacoes/s2',
      '/cliente/solicitacoes/s3',
    ]);
    expect(links[0]).toHaveTextContent('R$ 10.000,00 em 12x');
    expect(links[0]).toHaveTextContent('Proposta disponível');
    expect(links[1]).toHaveTextContent('Pendência: envie o que foi pedido.');
    expect(screen.getByRole('link', { name: 'Nova solicitação' })).toHaveAttribute('href', '/cliente/nova');
  });

  it('orienta quem ainda não tem pedidos', async () => {
    simularApi({ 'GET /solicitacoes/minhas': { corpo: [] } });
    render(<ListaCliente />);
    expect(await screen.findByText('Você ainda não tem solicitações.')).toBeInTheDocument();
  });

  it('mostra erro de carregamento', async () => {
    simularApi({ 'GET /solicitacoes/minhas': { status: 500 } });
    render(<ListaCliente />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

describe('Nova solicitação', () => {
  const rotas = (extra = {}) => ({
    'GET /modalidades': { corpo: MODALIDADES },
    'POST /simulacoes': { corpo: { ...SIMULACAO, comprometimentoBps: 2130, acimaDoLimiteRenda: false } },
    'POST /solicitacoes': { status: 201, corpo: solicitacao({ id: 'nova' }) },
    'POST /solicitacoes/nova/documentos': { status: 201, corpo: { id: 'd1' } },
    ...extra,
  });

  const preencher = async (usuario: ReturnType<typeof userEvent.setup>, opcoes: { renda?: boolean; finalidade?: boolean; rg?: File | null; holerite?: File | null } = {}) => {
    await screen.findByText('De 3 a 48 parcelas');
    if (opcoes.renda !== false) await usuario.type(screen.getByLabelText('Renda mensal'), '5.000,00');
    if (opcoes.finalidade !== false) await usuario.type(screen.getByLabelText('Finalidade'), 'Reforma da casa');
    if (opcoes.rg !== null) await usuario.upload(screen.getByLabelText('Documento de identidade'), opcoes.rg ?? arquivo('rg.pdf'));
    if (opcoes.holerite !== null) await usuario.upload(screen.getByLabelText('Comprovante de renda'), opcoes.holerite ?? arquivo('holerite.pdf'));
    if (opcoes.renda !== false) await screen.findByText('21,30%');
    await usuario.click(screen.getByRole('button', { name: 'Enviar solicitação' }));
  };

  it('registra o pedido em centavos, anexa os dois comprovantes e abre o detalhe', async () => {
    const chamadas = simularApi(rotas());
    const usuario = userEvent.setup();
    render(<NovaSolicitacao />);
    await preencher(usuario);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/cliente/solicitacoes/nova'));
    expect(chamadas.find((c) => c.metodo === 'POST' && c.caminho === '/solicitacoes')?.corpo).toEqual({
      modalidade: 'EMPRESTIMO_PESSOAL',
      valorCentavos: 1_000_000,
      parcelas: 12,
      finalidade: 'Reforma da casa',
      rendaMensalCentavos: 500_000,
    });
    const anexos = chamadas.filter((c) => c.caminho === '/solicitacoes/nova/documentos').map((c) => (c.corpo as FormData).get('tipo'));
    expect(anexos).toEqual(['IDENTIDADE', 'COMPROVANTE_RENDA']);
  });

  it.each([
    ['sem renda', { renda: false }, 'Confira modalidade, valor, prazo e renda antes de enviar.'],
    ['sem finalidade', { finalidade: false }, 'Conte para que você vai usar o crédito.'],
    ['sem identidade', { rg: null }, 'Anexe seu documento de identidade.'],
    ['sem comprovante de renda', { holerite: null }, 'Anexe seu comprovante de renda.'],
    ['com arquivo acima de 5 MB', { holerite: arquivo('grande.pdf', 5 * 1024 * 1024 + 1) }, 'Cada arquivo deve ter no máximo 5 MB.'],
  ])('não envia %s', async (_caso, opcoes, mensagem) => {
    const chamadas = simularApi(rotas());
    const usuario = userEvent.setup();
    render(<NovaSolicitacao />);
    await preencher(usuario, opcoes);
    expect(await screen.findByText(mensagem)).toBeInTheDocument();
    expect(chamadas.some((c) => c.metodo === 'POST' && c.caminho === '/solicitacoes')).toBe(false);
  });

  it('mostra o erro do servidor ao registrar', async () => {
    simularApi(rotas({ 'POST /solicitacoes': { status: 400, corpo: { message: 'Valor fora da faixa permitida.' } } }));
    const usuario = userEvent.setup();
    render(<NovaSolicitacao />);
    await preencher(usuario);
    expect(await screen.findByText('Valor fora da faixa permitida.')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Enviar solicitação' })).toBeEnabled();
  });

  it('se o anexo falhar, o pedido fica registrado e a página avisa que faltam comprovantes', async () => {
    simularApi(rotas({ 'POST /solicitacoes/nova/documentos': { status: 400, corpo: { message: 'Formato não aceito.' } } }));
    const usuario = userEvent.setup();
    render(<NovaSolicitacao />);
    await preencher(usuario);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/cliente/solicitacoes/nova?anexos=pendentes'));
  });
});

describe('Detalhe da solicitação (cliente)', () => {
  const rotasDetalhe = (s = solicitacao(), extra = {}) => ({
    'GET /solicitacoes/s1': { corpo: s },
    'GET /solicitacoes/s1/comentarios': { corpo: [] },
    'GET /solicitacoes/s1/documentos': { corpo: [] },
    ...extra,
  });

  it('mostra o pedido, o histórico e os próprios dados completos', async () => {
    simularApi(rotasDetalhe(solicitacao({ cliente: { id: 'c1', nome: 'Carla Cliente', cpf: '529.982.247-25' } })));
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByRole('heading', { name: 'Empréstimo pessoal' })).toBeInTheDocument();
    expect(screen.getByText('R$ 10.000,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 5.000,00')).toBeInTheDocument();
    expect(screen.getByText('21,30%')).toBeInTheDocument();
    expect(screen.getByText(/CPF 529.982.247-25/)).toBeInTheDocument();
    expect(screen.getByText('Ainda não atribuído')).toBeInTheDocument();
    expect(screen.getByText('Solicitação registrada.')).toBeInTheDocument();
    expect(screen.queryByText(/^Risco:/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Análise' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Voltar/ })).toHaveAttribute('href', '/cliente');
  });

  it('cancela exigindo motivo', async () => {
    const chamadas = simularApi(
      rotasDetalhe(solicitacao(), {
        'POST /solicitacoes/s1/cancelar': { corpo: solicitacao({ status: 'CANCELADA', statusRotulo: 'Cancelada', estadoFinal: true }) },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Cancelar solicitação' }));
    const formulario = screen.getByRole('form', { name: 'Cancelar solicitação' });
    await usuario.click(within(formulario).getByRole('button', { name: 'Confirmar' }));
    expect(within(formulario).getByRole('alert')).toHaveTextContent('Preencha: motivo do cancelamento.');
    expect(chamadas.some((c) => c.caminho.endsWith('/cancelar'))).toBe(false);

    await usuario.type(within(formulario).getByLabelText('Motivo do cancelamento'), 'Desisti do crédito');
    await usuario.click(within(formulario).getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Cancelada')).toBeInTheDocument();
    expect(chamadas.find((c) => c.caminho.endsWith('/cancelar'))?.corpo).toEqual({ observacao: 'Desisti do crédito' });
    // Estado final: não há mais ações nem envio de documentos.
    expect(screen.queryByRole('heading', { name: 'O que você pode fazer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Anexar' })).not.toBeInTheDocument();
  });

  it('o formulário de ação pode ser fechado sem enviar', async () => {
    simularApi(rotasDetalhe());
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Cancelar solicitação' }));
    await usuario.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByRole('button', { name: 'Cancelar solicitação' })).toBeInTheDocument();
  });

  it('mostra a proposta com validade e permite aceitar', async () => {
    const aprovada = solicitacao({ status: 'APROVADA', statusRotulo: 'Aprovada', proposta: PROPOSTA });
    const chamadas = simularApi(
      rotasDetalhe(aprovada, {
        'POST /solicitacoes/s1/aceitar': {
          corpo: { ...aprovada, status: 'CONTRATADA', statusRotulo: 'Contratada', estadoFinal: true, contratadaEm: '2026-12-03T13:00:00.000Z' },
        },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByText('10x de R$ 914,07')).toBeInTheDocument();
    expect(screen.getByText('2,50% a.m.')).toBeInTheDocument();
    expect(screen.getByText('R$ 9.140,70')).toBeInTheDocument();
    expect(screen.getByText(/vale até 09\/12\/2026/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar solicitação' })).not.toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Aceitar proposta' }));
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Contratada')).toBeInTheDocument();
    expect(screen.getByText('Contratada em')).toBeInTheDocument();
    expect(chamadas.find((c) => c.caminho.endsWith('/aceitar'))?.corpo).toEqual({});
  });

  it('recusa a proposta com motivo e mostra erro de proposta expirada', async () => {
    const aprovada = solicitacao({ status: 'APROVADA', statusRotulo: 'Aprovada', proposta: { ...PROPOSTA, acimaDoLimiteRenda: true } });
    simularApi(
      rotasDetalhe(aprovada, {
        'POST /solicitacoes/s1/recusar': { status: 409, corpo: { message: 'Só é possível recusar uma proposta aprovada.' } },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Recusar proposta' }));
    await usuario.type(screen.getByLabelText('Motivo da recusa'), 'Taxa alta');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Só é possível recusar uma proposta aprovada.')).toBeInTheDocument();
    expect(screen.getByText('Parcela acima de 30% da renda')).toBeInTheDocument();
  });

  it('com pendência: vê o pedido do analista, anexa documento e responde', async () => {
    const pendente = solicitacao({ status: 'PENDENTE_DOCUMENTACAO', statusRotulo: 'Pendente de documentação' });
    let documentos: object[] = [];
    const chamadas = simularApi({
      'GET /solicitacoes/s1': { corpo: pendente },
      'GET /solicitacoes/s1/comentarios': {
        corpo: [
          { id: 'k1', autorId: 'a1', autorNome: 'Ana Analista', papelAutor: 'ANALISTA', tipo: 'PENDENCIA', texto: 'Enviar holerite de maio', interno: false, criadoEm: '2026-12-02T13:00:00.000Z' },
        ],
      },
      'GET /solicitacoes/s1/documentos': () => ({ corpo: documentos }),
      'POST /solicitacoes/s1/documentos': () => {
        documentos = [{ id: 'd9', nome: 'holerite.pdf', tipo: 'COMPLEMENTAR', contentType: 'application/pdf', tamanhoBytes: 2048, enviadoPorNome: 'Carla', enviadoEm: '2026-12-03T13:00:00.000Z' }];
        return { status: 201, corpo: documentos[0] };
      },
      'POST /solicitacoes/s1/responder-pendencia': { corpo: solicitacao({ status: 'EM_ANALISE', statusRotulo: 'Em análise' }) },
    });
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByText('Enviar holerite de maio')).toBeInTheDocument();
    expect(screen.getByText(/Pedido de documentação/)).toBeInTheDocument();
    expect(screen.getByText('Nenhum documento anexado.')).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Anexar' }));
    expect(screen.getByText('Escolha o arquivo.')).toBeInTheDocument();
    await usuario.upload(screen.getByLabelText(/^Arquivo/), arquivo('grande.pdf', 5 * 1024 * 1024 + 1));
    await usuario.click(screen.getByRole('button', { name: 'Anexar' }));
    expect(screen.getByText('O arquivo deve ter no máximo 5 MB.')).toBeInTheDocument();
    await usuario.upload(screen.getByLabelText(/^Arquivo/), arquivo('holerite.pdf'));
    await usuario.click(screen.getByRole('button', { name: 'Anexar' }));
    expect(await screen.findByText(/holerite.pdf · 2 KB/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Baixar/ })).toHaveAttribute('href', '/api/documentos/d9');
    expect((chamadas.find((c) => c.metodo === 'POST' && c.caminho.endsWith('/documentos'))?.corpo as FormData).get('tipo')).toBe('COMPLEMENTAR');

    await usuario.click(screen.getByRole('button', { name: 'Responder pendência' }));
    await usuario.type(screen.getByLabelText('O que você enviou ou quer esclarecer'), 'Holerite anexado');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Em análise')).toBeInTheDocument();
    expect(chamadas.find((c) => c.caminho.endsWith('/responder-pendencia'))?.corpo).toEqual({ observacao: 'Holerite anexado' });
  });

  it('comenta e vê o comentário na lista', async () => {
    let comentarios: object[] = [];
    const chamadas = simularApi({
      'GET /solicitacoes/s1': { corpo: solicitacao() },
      'GET /solicitacoes/s1/documentos': { corpo: [] },
      'GET /solicitacoes/s1/comentarios': () => ({ corpo: comentarios }),
      'POST /solicitacoes/s1/comentarios': (corpo) => {
        comentarios = [{ id: 'k2', autorId: 'c1', autorNome: 'Carla Cliente', papelAutor: 'CLIENTE', tipo: 'COMENTARIO', texto: (corpo as { texto: string }).texto, interno: false, criadoEm: '2026-12-03T13:00:00.000Z' }];
        return { status: 201, corpo: comentarios[0] };
      },
    });
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByText('Nenhum comentário ainda.')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Comentar' }));
    expect(screen.getByText('Escreva o comentário.')).toBeInTheDocument();
    await usuario.type(screen.getByLabelText('Novo comentário'), 'Alguma novidade?');
    await usuario.click(screen.getByRole('button', { name: 'Comentar' }));
    expect(await screen.findByText('Alguma novidade?')).toBeInTheDocument();
    expect(chamadas.find((c) => c.metodo === 'POST' && c.caminho.endsWith('/comentarios'))?.corpo).toEqual({ texto: 'Alguma novidade?' });
    expect(screen.queryByLabelText(/Anotação interna/)).not.toBeInTheDocument();
  });

  it('mostra o motivo da reprovação', async () => {
    simularApi(rotasDetalhe(solicitacao({ status: 'REPROVADA', statusRotulo: 'Reprovada', estadoFinal: true, motivoReprovacao: 'Renda insuficiente' })));
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByText('Renda insuficiente')).toBeInTheDocument();
    expect(screen.getByText('Motivo da reprovação:')).toBeInTheDocument();
  });

  it('avisa sobre comprovantes pendentes e sobre solicitação inexistente', async () => {
    simularApi(rotasDetalhe());
    const { unmount } = render(<DetalheSolicitacao id="s1" anexosPendentes />);
    expect(await screen.findByText(/os comprovantes não foram enviados/)).toBeInTheDocument();
    unmount();

    simularApi({ 'GET /solicitacoes/s1': { status: 404, corpo: { message: 'Solicitação não encontrada.' } } });
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Solicitação não encontrada.');
  });

  it('aguarda a sessão antes de mostrar', () => {
    (useSessao as jest.Mock).mockReturnValue({ usuario: null, carregando: true });
    global.fetch = jest.fn(() => new Promise(() => undefined)) as unknown as typeof fetch;
    render(<DetalheSolicitacao id="s1" />);
    expect(screen.getByText('Carregando…')).toBeInTheDocument();
  });
});
