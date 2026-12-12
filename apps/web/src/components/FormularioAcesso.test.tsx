import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErroApi } from '@/lib/api';
import { useSessao } from '@/lib/sessao';
import { ANALISTA, CLIENTE } from '@/test/ajuda';
import { FormularioAcesso } from './FormularioAcesso';

const mockPush = jest.fn();
let mockBusca = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(mockBusca),
}));
jest.mock('@/lib/sessao', () => ({ useSessao: jest.fn() }));

const entrar = jest.fn();
const cadastrar = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockBusca = '';
  (useSessao as jest.Mock).mockReturnValue({ entrar, cadastrar });
});

describe('login', () => {
  it('entra e leva o cliente para a área dele', async () => {
    entrar.mockResolvedValue(CLIENTE);
    const usuario = userEvent.setup();
    render(<FormularioAcesso modo="entrar" />);
    await usuario.type(screen.getByLabelText('E-mail'), ' carla@teste.com ');
    await usuario.type(screen.getByLabelText('Senha'), 'Senha1234');
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(entrar).toHaveBeenCalledWith('carla@teste.com', 'Senha1234');
    expect(mockPush).toHaveBeenCalledWith('/cliente');
  });

  it('respeita o destino pedido quando o perfil pode acessá-lo', async () => {
    mockBusca = 'destino=%2Fanalista%2Fdashboard';
    entrar.mockResolvedValue(ANALISTA);
    const usuario = userEvent.setup();
    render(<FormularioAcesso modo="entrar" />);
    await usuario.type(screen.getByLabelText('E-mail'), 'ana@teste.com');
    await usuario.type(screen.getByLabelText('Senha'), 'Senha1234');
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(mockPush).toHaveBeenCalledWith('/analista/dashboard');
  });

  it('ignora destino externo', async () => {
    mockBusca = 'destino=https%3A%2F%2Fmalicioso.example';
    entrar.mockResolvedValue(CLIENTE);
    const usuario = userEvent.setup();
    render(<FormularioAcesso modo="entrar" />);
    await usuario.type(screen.getByLabelText('E-mail'), 'carla@teste.com');
    await usuario.type(screen.getByLabelText('Senha'), 'Senha1234');
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(mockPush).toHaveBeenCalledWith('/cliente');
  });

  it('mostra o erro de credenciais e libera nova tentativa', async () => {
    entrar.mockRejectedValue(new ErroApi(401, 'E-mail ou senha incorretos.'));
    const usuario = userEvent.setup();
    render(<FormularioAcesso modo="entrar" />);
    await usuario.type(screen.getByLabelText('E-mail'), 'carla@teste.com');
    await usuario.type(screen.getByLabelText('Senha'), 'errada');
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('cadastro', () => {
  const preencher = async (usuario: ReturnType<typeof userEvent.setup>, dados: Partial<Record<'nome' | 'cpf' | 'email' | 'senha', string>> = {}) => {
    const valores = { nome: 'Carla Cliente', cpf: '52998224725', email: 'carla@teste.com', senha: 'Senha1234', ...dados };
    if (valores.nome) await usuario.type(screen.getByLabelText('Nome completo'), valores.nome);
    if (valores.cpf) await usuario.type(screen.getByLabelText('CPF'), valores.cpf);
    await usuario.type(screen.getByLabelText('E-mail'), valores.email);
    await usuario.type(screen.getByLabelText('Senha'), valores.senha);
    await usuario.click(screen.getByRole('button', { name: 'Criar conta' }));
  };

  it('aplica a máscara de CPF e cadastra', async () => {
    cadastrar.mockResolvedValue(CLIENTE);
    const usuario = userEvent.setup();
    render(<FormularioAcesso modo="cadastro" />);
    await preencher(usuario);
    expect(screen.getByLabelText('CPF')).toHaveValue('529.982.247-25');
    expect(cadastrar).toHaveBeenCalledWith({
      nome: 'Carla Cliente',
      cpf: '529.982.247-25',
      email: 'carla@teste.com',
      senha: 'Senha1234',
    });
    expect(mockPush).toHaveBeenCalledWith('/cliente');
  });

  it.each([
    ['nome curto', { nome: 'A' }, 'Informe seu nome completo.'],
    ['CPF inválido', { cpf: '52998224726' }, 'CPF inválido. Confira os números digitados.'],
    ['senha fraca', { senha: 'somenteletras' }, 'A senha deve ter pelo menos 8 caracteres, com letras e números.'],
    ['senha curta', { senha: 'Ab1' }, 'A senha deve ter pelo menos 8 caracteres, com letras e números.'],
  ])('não envia com %s', async (_caso, dados, mensagem) => {
    const usuario = userEvent.setup();
    render(<FormularioAcesso modo="cadastro" />);
    await preencher(usuario, dados);
    expect(screen.getByRole('alert')).toHaveTextContent(mensagem);
    expect(cadastrar).not.toHaveBeenCalled();
  });

  it('mostra o erro do servidor (CPF já cadastrado)', async () => {
    cadastrar.mockRejectedValue(new ErroApi(409, 'Já existe uma conta com este CPF.'));
    const usuario = userEvent.setup();
    render(<FormularioAcesso modo="cadastro" />);
    await preencher(usuario);
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma conta com este CPF.');
  });
});
