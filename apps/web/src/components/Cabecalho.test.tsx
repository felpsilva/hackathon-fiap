import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PaginaAdmin from '@/app/admin/page';
import PaginaDashboard from '@/app/analista/dashboard/page';
import PaginaAnalista from '@/app/analista/page';
import PaginaSolicitacaoAnalista from '@/app/analista/solicitacoes/[id]/page';
import PaginaCadastro from '@/app/cadastro/page';
import PaginaNova from '@/app/cliente/nova/page';
import PaginaCliente from '@/app/cliente/page';
import PaginaSolicitacaoCliente from '@/app/cliente/solicitacoes/[id]/page';
import PaginaEntrar from '@/app/entrar/page';
import PaginaInicial from '@/app/page';
import { useSessao } from '@/lib/sessao';
import { ADMIN, ANALISTA, CLIENTE, MODALIDADES, SIMULACAO, simularApi, solicitacao } from '@/test/ajuda';
import { Cabecalho } from './Cabecalho';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/lib/sessao', () => ({ useSessao: jest.fn() }));

const sair = jest.fn().mockResolvedValue(undefined);
const sessao = (usuario: unknown, carregando = false) => (useSessao as jest.Mock).mockReturnValue({ usuario, carregando, sair });

beforeEach(() => jest.clearAllMocks());

describe('Cabeçalho', () => {
  it('visitante vê Entrar e Criar conta', () => {
    sessao(null);
    render(<Cabecalho />);
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar');
    expect(screen.getByRole('link', { name: 'Criar conta' })).toHaveAttribute('href', '/cadastro');
    expect(screen.getByRole('link', { name: 'Aprova Aí' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('enquanto a sessão carrega não mostra ações de conta', () => {
    sessao(null, true);
    render(<Cabecalho />);
    expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
  });

  it.each([
    [CLIENTE, 'Cliente', ['Minhas solicitações', 'Nova solicitação'], '/cliente'],
    [ANALISTA, 'Analista', ['Solicitações', 'Dashboard'], '/analista'],
    [ADMIN, 'Administrador', ['Analistas', 'Solicitações', 'Dashboard'], '/admin'],
  ])('mostra o menu de cada perfil', (usuario, rotulo, itens, inicio) => {
    sessao(usuario);
    render(<Cabecalho />);
    const menu = within(screen.getByRole('navigation', { name: 'Principal' }));
    expect(menu.getAllByRole('link').map((l) => l.textContent)).toEqual(itens);
    expect(screen.getByText(`· ${rotulo}`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aprova Aí' })).toHaveAttribute('href', inicio);
  });

  it('sai e volta para a página inicial', async () => {
    sessao(CLIENTE);
    const usuario = userEvent.setup();
    render(<Cabecalho />);
    await usuario.click(screen.getByRole('button', { name: 'Sair' }));
    expect(sair).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith('/');
  });
});

describe('páginas', () => {
  it('a página inicial apresenta o simulador e os caminhos para criar conta', async () => {
    sessao(null);
    simularApi({ 'GET /modalidades': { corpo: MODALIDADES }, 'POST /simulacoes': { corpo: SIMULACAO } });
    render(<PaginaInicial />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Crédito com clareza');
    expect(await screen.findByText('R$ 1.065,20')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar conta e solicitar' })).toHaveAttribute('href', '/cadastro');
    expect(screen.getAllByText(/^Passo \d$/)).toHaveLength(3);
  });

  it('login e cadastro renderizam o formulário certo', () => {
    sessao(null);
    const { unmount } = render(<PaginaEntrar />);
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    unmount();
    render(<PaginaCadastro />);
    expect(screen.getByLabelText('CPF')).toBeInTheDocument();
  });

  it('as páginas das áreas montam a tela correspondente', async () => {
    sessao(CLIENTE);
    simularApi({
      'GET /solicitacoes/minhas': { corpo: [] },
      'GET /modalidades': { corpo: MODALIDADES },
      'POST /simulacoes': { corpo: SIMULACAO },
      'GET /solicitacoes': { corpo: { itens: [], total: 0, pagina: 1, limite: 20 } },
      'GET /dashboard': { status: 500 },
      'GET /admin/analistas': { corpo: [] },
    });
    const cliente = render(<PaginaCliente />);
    expect(await screen.findByText('Você ainda não tem solicitações.')).toBeInTheDocument();
    cliente.unmount();

    const nova = render(<PaginaNova />);
    expect(screen.getByRole('heading', { name: 'Nova solicitação de crédito' })).toBeInTheDocument();
    await screen.findByText('R$ 1.065,20');
    nova.unmount();

    const fila = render(<PaginaAnalista />);
    expect(await screen.findByText('Nenhuma solicitação encontrada.')).toBeInTheDocument();
    fila.unmount();

    const painel = render(<PaginaDashboard />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    painel.unmount();

    render(<PaginaAdmin />);
    expect(await screen.findByText('Nenhum analista cadastrado ainda.')).toBeInTheDocument();
  });

  it('as páginas de detalhe leem o id da rota e o aviso de anexos pendentes', async () => {
    sessao(CLIENTE);
    simularApi({
      'GET /solicitacoes/abc': { corpo: solicitacao({ id: 'abc' }) },
      'GET /solicitacoes/abc/comentarios': { corpo: [] },
      'GET /solicitacoes/abc/documentos': { corpo: [] },
      'GET /analistas': { corpo: [] },
    });
    const doCliente = render(
      await PaginaSolicitacaoCliente({ params: Promise.resolve({ id: 'abc' }), searchParams: Promise.resolve({ anexos: 'pendentes' }) }),
    );
    expect(await screen.findByText(/os comprovantes não foram enviados/)).toBeInTheDocument();
    await screen.findByText('Nenhum comentário ainda.');
    doCliente.unmount();

    sessao(ANALISTA);
    render(await PaginaSolicitacaoAnalista({ params: Promise.resolve({ id: 'abc' }), searchParams: Promise.resolve({}) }));
    expect(await screen.findByRole('heading', { name: 'Análise' })).toBeInTheDocument();
    expect(screen.queryByText(/os comprovantes não foram enviados/)).not.toBeInTheDocument();
    await screen.findByText('Nenhum comentário ainda.');
  });
});
