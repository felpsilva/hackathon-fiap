import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSessao } from '@/lib/sessao';
import { ADMIN, ANALISTA, MODALIDADES, PROPOSTA, simularApi, solicitacao } from '@/test/ajuda';
import { Dashboard } from './Dashboard';
import { DetalheSolicitacao } from './DetalheSolicitacao';
import { FilaAnalista } from './FilaAnalista';
import { GestaoAnalistas } from './GestaoAnalistas';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/lib/sessao', () => ({ useSessao: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  (useSessao as jest.Mock).mockReturnValue({ usuario: ANALISTA, carregando: false });
});

const pagina = (itens: object[], total = itens.length) => ({ itens, total, pagina: 1, limite: 20 });

describe('Fila do analista', () => {
  const itens = [
    solicitacao({ id: 's1', rendaMensalCentavos: null, acimaDoLimiteRenda: true, comprometimentoBps: 4210, nivelRisco: 'ALTO', analistaResponsavel: { id: 'a1', nome: 'Ana Analista' } }),
    solicitacao({ id: 's2', status: 'APROVADA', statusRotulo: 'Aprovada', cliente: { id: 'c2', nome: 'Bruno', cpf: '***.111.222-**' } }),
  ];

  it('lista todas as solicitações com CPF mascarado, risco, responsável e sinal de 30%', async () => {
    simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'GET /solicitacoes': { corpo: pagina(itens) } });
    render(<FilaAnalista />);
    expect(await screen.findByText('2 solicitação(ões) encontrada(s).')).toBeInTheDocument();
    const linhas = screen.getAllByRole('row').slice(1);
    expect(linhas[0]).toHaveTextContent('Carla Cliente');
    expect(linhas[0]).toHaveTextContent('***.982.247-**');
    expect(linhas[0]).toHaveTextContent('42,10%');
    expect(linhas[0]).toHaveTextContent('Acima de 30%');
    expect(linhas[0]).toHaveTextContent('Risco: Alto');
    expect(linhas[0]).toHaveTextContent('Ana Analista');
    expect(linhas[1]).toHaveTextContent('Risco: Não classificado');
    expect(linhas[1]).not.toHaveTextContent('Acima de 30%');
    expect(within(linhas[1]).getByRole('link', { name: 'Bruno' })).toHaveAttribute('href', '/analista/solicitacoes/s2');
  });

  it('filtra por modalidade, status, risco, faixa de valor, período e comprometimento', async () => {
    const chamadas = simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'GET /solicitacoes': { corpo: pagina(itens) } });
    const usuario = userEvent.setup();
    render(<FilaAnalista />);
    await screen.findByRole('option', { name: 'Crédito consignado' });
    await usuario.selectOptions(screen.getByLabelText('Modalidade'), 'CONSIGNADO');
    await usuario.selectOptions(screen.getByLabelText('Status'), 'EM_ANALISE');
    await usuario.selectOptions(screen.getByLabelText('Nível de risco'), 'ALTO');
    await usuario.type(screen.getByLabelText('Valor mínimo (R$)'), '5.000,00');
    await usuario.type(screen.getByLabelText('Valor máximo (R$)'), '20000');
    await usuario.type(screen.getByLabelText('Criada a partir de'), '2026-12-01');
    await usuario.type(screen.getByLabelText('Criada até'), '2026-12-31');
    await usuario.click(screen.getByLabelText('Só parcela acima de 30% da renda'));
    await usuario.click(screen.getByRole('button', { name: 'Filtrar' }));
    await waitFor(() =>
      expect(chamadas.at(-1)?.caminho).toBe(
        '/solicitacoes?modalidade=CONSIGNADO&status=EM_ANALISE&risco=ALTO&valorMin=500000&valorMax=2000000&dataInicio=2026-12-01&dataFim=2026-12-31&acimaDoLimite=true&pagina=1&limite=20',
      ),
    );

    await usuario.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() => expect(chamadas.at(-1)?.caminho).toBe('/solicitacoes?pagina=1&limite=20'));
    expect(screen.getByLabelText('Status')).toHaveValue('');
  });

  it('recusa valor ilegível no filtro', async () => {
    const chamadas = simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'GET /solicitacoes': { corpo: pagina(itens) } });
    const usuario = userEvent.setup();
    render(<FilaAnalista />);
    await screen.findByText('2 solicitação(ões) encontrada(s).');
    const antes = chamadas.length;
    await usuario.type(screen.getByLabelText('Valor mínimo (R$)'), '1,2,3');
    await usuario.click(screen.getByRole('button', { name: 'Filtrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe os valores em reais');
    expect(chamadas).toHaveLength(antes);
  });

  it('pagina os resultados', async () => {
    const chamadas = simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'GET /solicitacoes': { corpo: pagina(itens, 45) } });
    const usuario = userEvent.setup();
    render(<FilaAnalista />);
    expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    await usuario.click(screen.getByRole('button', { name: 'Próxima' }));
    await waitFor(() => expect(chamadas.at(-1)?.caminho).toBe('/solicitacoes?pagina=2&limite=20'));
    expect(screen.getByText('Página 2 de 3')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Anterior' }));
    await waitFor(() => expect(chamadas.at(-1)?.caminho).toBe('/solicitacoes?pagina=1&limite=20'));
  });

  it('informa lista vazia e erro', async () => {
    simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'GET /solicitacoes': { corpo: pagina([]) } });
    const { unmount } = render(<FilaAnalista />);
    expect(await screen.findByText('Nenhuma solicitação encontrada.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    unmount();
    simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'GET /solicitacoes': { status: 403, corpo: { message: 'Forbidden resource' } } });
    render(<FilaAnalista />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Seu perfil não tem permissão');
  });
});

describe('Detalhe da solicitação (analista)', () => {
  const analistas = [
    { id: 'a1', nome: 'Ana Analista' },
    { id: 'a2', nome: 'Bruno Analista' },
  ];
  const rotas = (s = solicitacao(), extra = {}) => ({
    'GET /solicitacoes/s1': { corpo: s },
    'GET /solicitacoes/s1/comentarios': { corpo: [] },
    'GET /solicitacoes/s1/documentos': { corpo: [] },
    'GET /analistas': { corpo: analistas },
    ...extra,
  });
  const emAnalise = (extra = {}) => solicitacao({ status: 'EM_ANALISE', statusRotulo: 'Em análise', analistaResponsavel: analistas[0], ...extra });

  it('mostra CPF mascarado, risco e as ações de análise; não oferece ações do cliente nem envio de documentos', async () => {
    simularApi(rotas());
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByRole('heading', { name: 'Análise' })).toBeInTheDocument();
    expect(screen.getByText(/CPF \*\*\*\.982\.247-\*\*/)).toBeInTheDocument();
    expect(screen.getByText('Risco: Não classificado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar análise' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reprovar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar solicitação' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Anexar' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Voltar/ })).toHaveAttribute('href', '/analista');
  });

  it('inicia a análise', async () => {
    const chamadas = simularApi(rotas(solicitacao(), { 'POST /solicitacoes/s1/iniciar-analise': { corpo: emAnalise() } }));
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Iniciar análise' }));
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('button', { name: 'Aprovar com proposta' })).toBeInTheDocument();
    expect(chamadas.find((c) => c.caminho.endsWith('/iniciar-analise'))?.corpo).toEqual({});
    expect(screen.getByRole('button', { name: 'Solicitar documentos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reprovar' })).toBeInTheDocument();
  });

  it('classifica o risco e atribui o responsável', async () => {
    const chamadas = simularApi(
      rotas(emAnalise(), {
        'PATCH /solicitacoes/s1/risco': { corpo: emAnalise({ nivelRisco: 'ALTO' }) },
        'PATCH /solicitacoes/s1/responsavel': { corpo: emAnalise({ nivelRisco: 'ALTO', analistaResponsavel: analistas[1] }) },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Classificar risco' }));
    await usuario.selectOptions(screen.getByLabelText('Nível de risco'), 'ALTO');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Risco: Alto')).toBeInTheDocument();
    expect(chamadas.find((c) => c.caminho.endsWith('/risco'))?.corpo).toEqual({ nivelRisco: 'ALTO' });

    await usuario.click(screen.getByRole('button', { name: 'Atribuir responsável' }));
    await screen.findByRole('option', { name: 'Bruno Analista' });
    await usuario.selectOptions(screen.getByLabelText('Analista responsável'), '');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByText('Escolha o analista.')).toBeInTheDocument();
    await usuario.selectOptions(screen.getByLabelText('Analista responsável'), 'a2');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(chamadas.find((c) => c.caminho.endsWith('/responsavel'))?.corpo).toEqual({ analistaId: 'a2' }));
    expect(await screen.findByText('Bruno Analista')).toBeInTheDocument();
  });

  it('aprova registrando valor em centavos, taxa em pontos-base e parcelas', async () => {
    const chamadas = simularApi(
      rotas(emAnalise({ nivelRisco: 'BAIXO' }), {
        'POST /solicitacoes/s1/aprovar': { corpo: emAnalise({ nivelRisco: 'BAIXO', status: 'APROVADA', statusRotulo: 'Aprovada', proposta: PROPOSTA }) },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Aprovar com proposta' }));
    const valor = screen.getByLabelText('Valor aprovado');
    const taxa = screen.getByLabelText('Taxa de juros');
    const parcelas = screen.getByLabelText('Parcelas');
    expect(valor).toHaveValue('10000,00');
    expect(taxa).toHaveValue('3,99');
    expect(parcelas).toHaveValue(12);

    await usuario.clear(valor);
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByText('Informe o valor aprovado.')).toBeInTheDocument();
    await usuario.type(valor, '8.000,00');
    await usuario.clear(taxa);
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByText('Informe a taxa de juros ao mês.')).toBeInTheDocument();
    await usuario.type(taxa, '2,5');
    await usuario.clear(parcelas);
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByText('Informe o número de parcelas.')).toBeInTheDocument();
    await usuario.type(parcelas, '10');
    await usuario.type(screen.getByLabelText(/Observação/), 'Valor reduzido');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(await screen.findByText('10x de R$ 914,07')).toBeInTheDocument();
    expect(chamadas.find((c) => c.caminho.endsWith('/aprovar'))?.corpo).toEqual({
      valorCentavos: 800_000,
      taxaMensalBps: 250,
      parcelas: 10,
      observacao: 'Valor reduzido',
    });
    // Depois de aprovada, a decisão é do cliente: o painel de análise some.
    expect(screen.queryByRole('heading', { name: 'Análise' })).not.toBeInTheDocument();
  });

  it('lembra de classificar o risco antes de aprovar e mostra a recusa do servidor', async () => {
    simularApi(
      rotas(emAnalise(), {
        'POST /solicitacoes/s1/aprovar': { status: 400, corpo: { message: 'Classifique o nível de risco antes de aprovar.' } },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Aprovar com proposta' }));
    expect(screen.getByText('Classifique o risco antes de aprovar.')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Classifique o nível de risco antes de aprovar.')).toBeInTheDocument();
  });

  it('reprova e pede documentos exigindo o texto', async () => {
    const chamadas = simularApi(
      rotas(emAnalise(), {
        'POST /solicitacoes/s1/solicitar-documentos': { corpo: emAnalise({ status: 'PENDENTE_DOCUMENTACAO', statusRotulo: 'Pendente de documentação' }) },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    await usuario.click(await screen.findByRole('button', { name: 'Reprovar' }));
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByText('Preencha: motivo da reprovação.')).toBeInTheDocument();
    expect(chamadas.some((c) => c.caminho.endsWith('/reprovar'))).toBe(false);
    await usuario.click(screen.getByRole('button', { name: 'Voltar' }));

    await usuario.click(screen.getByRole('button', { name: 'Solicitar documentos' }));
    await usuario.type(screen.getByLabelText('O que o cliente precisa enviar'), 'Enviar holerite de maio');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Aguardando o cliente enviar a documentação pedida.')).toBeInTheDocument();
    expect(chamadas.find((c) => c.caminho.endsWith('/solicitar-documentos'))?.corpo).toEqual({ observacao: 'Enviar holerite de maio' });
    expect(screen.queryByRole('button', { name: 'Reprovar' })).not.toBeInTheDocument();
  });

  it('registra anotação interna e a destaca na lista', async () => {
    const chamadas = simularApi(
      rotas(emAnalise(), {
        'GET /solicitacoes/s1/comentarios': {
          corpo: [
            { id: 'k1', autorId: 'a1', autorNome: 'Ana Analista', papelAutor: 'ANALISTA', tipo: 'EVENTO', texto: 'Risco classificado como alto.', interno: true, criadoEm: '2026-12-02T13:00:00.000Z' },
          ],
        },
        'POST /solicitacoes/s1/comentarios': { status: 201, corpo: {} },
      }),
    );
    const usuario = userEvent.setup();
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByText('Risco classificado como alto.')).toBeInTheDocument();
    expect(screen.getByText(/Registro da análise · anotação interna/)).toBeInTheDocument();
    await usuario.type(screen.getByLabelText('Novo comentário'), 'Score baixo');
    await usuario.click(screen.getByLabelText(/Anotação interna/));
    await usuario.click(screen.getByRole('button', { name: 'Comentar' }));
    await waitFor(() =>
      expect(chamadas.find((c) => c.metodo === 'POST' && c.caminho.endsWith('/comentarios'))?.corpo).toEqual({ texto: 'Score baixo', interno: true }),
    );
  });

  it('administrador só consulta: sem painel de análise, sem comentário, sem documentos, renda em faixa', async () => {
    (useSessao as jest.Mock).mockReturnValue({ usuario: ADMIN, carregando: false });
    const chamadas = simularApi(rotas(emAnalise({ rendaMensalCentavos: null })));
    render(<DetalheSolicitacao id="s1" />);
    expect(await screen.findByText('De R$ 2 mil a R$ 5 mil')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Documentos' })).not.toBeInTheDocument();
    expect(chamadas.some((c) => c.caminho.includes('/documentos'))).toBe(false);
    expect(screen.queryByRole('heading', { name: 'Análise' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Novo comentário')).not.toBeInTheDocument();
    expect(screen.getByText('Risco: Não classificado')).toBeInTheDocument();
  });
});

describe('Dashboard', () => {
  const indicadores = {
    totalSolicitacoes: 5,
    volumeSolicitadoCentavos: 6_000_000,
    solicitacoesAprovadas: 2,
    volumeAprovadoCentavos: 2_500_000,
    solicitacoesReprovadas: 1,
    solicitacoesContratadas: 1,
    volumeContratadoCentavos: 1_000_000,
    taxaAprovacaoBps: 6667,
    tempoMedioAnaliseMinutos: 95,
    acimaDoLimiteRenda: 2,
    porModalidade: [
      { modalidade: 'EMPRESTIMO_PESSOAL', nome: 'Empréstimo pessoal', quantidade: 4, volumeSolicitadoCentavos: 5_000_000, aprovadas: 1 },
      { modalidade: 'CONSIGNADO', nome: 'Crédito consignado', quantidade: 1, volumeSolicitadoCentavos: 1_000_000, aprovadas: 1 },
      { modalidade: 'CAPITAL_GIRO', nome: 'Capital de giro', quantidade: 0, volumeSolicitadoCentavos: 0, aprovadas: 0 },
    ],
    porStatus: [
      { status: 'SOLICITADA', rotulo: 'Solicitada', quantidade: 1 },
      { status: 'APROVADA', rotulo: 'Aprovada', quantidade: 1 },
    ],
    porRisco: [
      { nivelRisco: 'BAIXO', quantidade: 2 },
      { nivelRisco: null, quantidade: 3 },
    ],
  };

  it('mostra volumes, taxa de aprovação, tempo médio e distribuições com os valores escritos', async () => {
    simularApi({ 'GET /dashboard': { corpo: indicadores } });
    render(<Dashboard />);
    expect(await screen.findByText('R$ 60.000,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 25.000,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 10.000,00')).toBeInTheDocument();
    expect(screen.getByText('66,67%')).toBeInTheDocument();
    expect(screen.getByText('2 de 3 decidida(s)')).toBeInTheDocument();
    expect(screen.getByText('1 h 35 min')).toBeInTheDocument();
    expect(screen.getByText('5 solicitação(ões)')).toBeInTheDocument();

    const modalidades = within(screen.getByRole('region', { name: 'Solicitações por modalidade' })).getAllByRole('listitem');
    expect(modalidades.map((li) => li.textContent)).toEqual(['Empréstimo pessoal4', 'Crédito consignado1', 'Capital de giro0']);
    expect(modalidades[0]).toHaveAttribute('title', expect.stringContaining('R$ 50.000,00 solicitados'));
    expect(within(screen.getByRole('region', { name: 'Solicitações por status' })).getAllByRole('listitem')).toHaveLength(2);
    const risco = within(screen.getByRole('region', { name: 'Solicitações por nível de risco' })).getAllByRole('listitem');
    expect(risco.map((li) => li.textContent)).toEqual(['Baixo2', 'Não classificado3']);
  });

  it('filtra por período e mostra travessão quando não há decisões', async () => {
    const chamadas = simularApi({
      'GET /dashboard': { corpo: { ...indicadores, taxaAprovacaoBps: null, tempoMedioAnaliseMinutos: null } },
    });
    const usuario = userEvent.setup();
    render(<Dashboard />);
    await screen.findByText('R$ 60.000,00');
    expect(screen.getAllByText('—')).toHaveLength(2);
    await usuario.type(screen.getByLabelText('Criadas a partir de'), '2026-12-01');
    await usuario.type(screen.getByLabelText('Criadas até'), '2026-12-31');
    await waitFor(() => expect(chamadas.at(-1)?.caminho).toBe('/dashboard?dataInicio=2026-12-01&dataFim=2026-12-31'));
  });

  it('mostra erro de carregamento', async () => {
    simularApi({ 'GET /dashboard': { status: 500 } });
    render(<Dashboard />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

describe('Gestão de analistas (administrador)', () => {
  const lista = [
    { id: 'a1', nome: 'Ana Analista', email: 'ana@teste.com', ativo: true, criadoEm: '2026-12-01T13:00:00.000Z' },
    { id: 'a2', nome: 'Bruno Analista', email: 'bruno@teste.com', ativo: false, criadoEm: '2026-12-01T13:00:00.000Z' },
  ];

  beforeEach(() => (useSessao as jest.Mock).mockReturnValue({ usuario: ADMIN, carregando: false }));

  it('lista analistas com a situação', async () => {
    simularApi({ 'GET /admin/analistas': { corpo: lista } });
    render(<GestaoAnalistas />);
    const linhas = (await screen.findAllByRole('row')).slice(1);
    expect(linhas[0]).toHaveTextContent('Ana Analista');
    expect(linhas[0]).toHaveTextContent('Ativo');
    expect(linhas[1]).toHaveTextContent('Inativo');
    expect(within(linhas[1]).getByRole('button', { name: /Reativar/ })).toBeInTheDocument();
  });

  it('valida e cadastra um analista', async () => {
    const chamadas = simularApi({ 'GET /admin/analistas': { corpo: [] }, 'POST /admin/analistas': { status: 201, corpo: {} } });
    const usuario = userEvent.setup();
    render(<GestaoAnalistas />);
    expect(await screen.findByText('Nenhum analista cadastrado ainda.')).toBeInTheDocument();
    const enviar = screen.getByRole('button', { name: 'Cadastrar analista' });

    await usuario.click(enviar);
    expect(screen.getByRole('alert')).toHaveTextContent('Informe o nome do analista.');
    await usuario.type(screen.getByLabelText('Nome'), 'Rita Analista');
    await usuario.type(screen.getByLabelText('E-mail'), 'rita');
    await usuario.click(enviar);
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um e-mail válido.');
    await usuario.type(screen.getByLabelText('E-mail'), '@teste.com');
    await usuario.type(screen.getByLabelText('Senha inicial'), 'fraca');
    await usuario.click(enviar);
    expect(screen.getByRole('alert')).toHaveTextContent('A senha deve ter pelo menos 8 caracteres');
    await usuario.clear(screen.getByLabelText('Senha inicial'));
    await usuario.type(screen.getByLabelText('Senha inicial'), 'Senha1234');
    await usuario.click(enviar);

    expect(await screen.findByText('Analista Rita Analista cadastrado.')).toBeInTheDocument();
    expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toEqual({ nome: 'Rita Analista', email: 'rita@teste.com', senha: 'Senha1234' });
    expect(screen.getByLabelText('Nome')).toHaveValue('');
  });

  it('mostra e-mail repetido', async () => {
    simularApi({
      'GET /admin/analistas': { corpo: lista },
      'POST /admin/analistas': { status: 409, corpo: { message: 'Já existe uma conta com este e-mail.' } },
    });
    const usuario = userEvent.setup();
    render(<GestaoAnalistas />);
    await screen.findAllByRole('row');
    await usuario.type(screen.getByLabelText('Nome'), 'Ana Analista');
    await usuario.type(screen.getByLabelText('E-mail'), 'ana@teste.com');
    await usuario.type(screen.getByLabelText('Senha inicial'), 'Senha1234');
    await usuario.click(screen.getByRole('button', { name: 'Cadastrar analista' }));
    expect(await screen.findByText('Já existe uma conta com este e-mail.')).toBeInTheDocument();
  });

  it('desativa e reativa analistas', async () => {
    const chamadas = simularApi({
      'GET /admin/analistas': { corpo: lista },
      'PATCH /admin/analistas/a1': { corpo: {} },
      'PATCH /admin/analistas/a2': { status: 404, corpo: { message: 'Analista não encontrado.' } },
    });
    const usuario = userEvent.setup();
    render(<GestaoAnalistas />);
    await usuario.click(await screen.findByRole('button', { name: /Desativar Ana Analista/ }));
    expect(await screen.findByText('Ana Analista foi desativado.')).toBeInTheDocument();
    expect(chamadas.find((c) => c.metodo === 'PATCH')?.corpo).toEqual({ ativo: false });
    await usuario.click(screen.getByRole('button', { name: /Reativar Bruno Analista/ }));
    expect(await screen.findByText('Analista não encontrado.')).toBeInTheDocument();
  });

  it('mostra erro ao carregar a lista', async () => {
    simularApi({ 'GET /admin/analistas': { status: 403, corpo: { message: 'Forbidden resource' } } });
    render(<GestaoAnalistas />);
    expect(await screen.findByText('Seu perfil não tem permissão para esta operação.')).toBeInTheDocument();
  });
});
