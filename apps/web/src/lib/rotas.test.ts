import { decidirRedirecionamento, destinoSeguro, inicioDoPapel, papelDoToken } from './rotas';

const token = (dados: object) => `x.${btoa(JSON.stringify(dados)).replace(/\+/g, '-').replace(/\//g, '_')}.y`;
const AGORA = 1_800_000_000_000;

describe('papelDoToken', () => {
  it('lê o papel de um token válido', () => {
    expect(papelDoToken(token({ papel: 'ANALISTA', exp: AGORA / 1000 + 60 }), AGORA)).toBe('ANALISTA');
    expect(papelDoToken(token({ papel: 'CLIENTE' }), AGORA)).toBe('CLIENTE');
  });

  it('ignora token expirado, malformado, ausente ou com papel desconhecido', () => {
    expect(papelDoToken(token({ papel: 'ADMIN', exp: AGORA / 1000 - 1 }), AGORA)).toBeNull();
    expect(papelDoToken('lixo', AGORA)).toBeNull();
    expect(papelDoToken('a.b.c', AGORA)).toBeNull();
    expect(papelDoToken(undefined)).toBeNull();
    expect(papelDoToken('')).toBeNull();
    expect(papelDoToken(token({ papel: 'ROOT' }), AGORA)).toBeNull();
  });
});

describe('decidirRedirecionamento', () => {
  it('manda visitante para o login guardando o destino', () => {
    expect(decidirRedirecionamento('/cliente/nova', null)).toBe('/entrar?destino=%2Fcliente%2Fnova');
    expect(decidirRedirecionamento('/analista', null)).toBe('/entrar?destino=%2Fanalista');
    expect(decidirRedirecionamento('/admin', null)).toBe('/entrar?destino=%2Fadmin');
  });

  it('deixa cada perfil na sua área', () => {
    expect(decidirRedirecionamento('/cliente', 'CLIENTE')).toBeNull();
    expect(decidirRedirecionamento('/cliente/solicitacoes/1', 'CLIENTE')).toBeNull();
    expect(decidirRedirecionamento('/analista/dashboard', 'ANALISTA')).toBeNull();
    expect(decidirRedirecionamento('/analista', 'ADMIN')).toBeNull();
    expect(decidirRedirecionamento('/admin', 'ADMIN')).toBeNull();
  });

  it('tira o perfil da área dos outros', () => {
    expect(decidirRedirecionamento('/analista', 'CLIENTE')).toBe('/cliente');
    expect(decidirRedirecionamento('/admin', 'CLIENTE')).toBe('/cliente');
    expect(decidirRedirecionamento('/cliente', 'ANALISTA')).toBe('/analista');
    expect(decidirRedirecionamento('/admin', 'ANALISTA')).toBe('/analista');
    expect(decidirRedirecionamento('/cliente/nova', 'ADMIN')).toBe('/admin');
  });

  it('quem já entrou não vê login nem cadastro', () => {
    expect(decidirRedirecionamento('/entrar', 'CLIENTE')).toBe('/cliente');
    expect(decidirRedirecionamento('/cadastro', 'ADMIN')).toBe('/admin');
    expect(decidirRedirecionamento('/entrar', null)).toBeNull();
  });

  it('páginas públicas ficam livres e prefixos parecidos não confundem', () => {
    expect(decidirRedirecionamento('/', null)).toBeNull();
    expect(decidirRedirecionamento('/', 'CLIENTE')).toBeNull();
    expect(decidirRedirecionamento('/clientes-felizes', null)).toBeNull();
  });
});

describe('destinoSeguro', () => {
  it('aceita destino interno permitido ao perfil', () => {
    expect(destinoSeguro('/cliente/nova', 'CLIENTE')).toBe('/cliente/nova');
  });

  it('cai no início do perfil para destino externo, proibido ou ausente', () => {
    expect(destinoSeguro('https://malicioso.example', 'CLIENTE')).toBe('/cliente');
    expect(destinoSeguro('//malicioso.example', 'CLIENTE')).toBe('/cliente');
    expect(destinoSeguro('/\\malicioso.example', 'CLIENTE')).toBe('/cliente');
    expect(destinoSeguro('/admin', 'CLIENTE')).toBe('/cliente');
    expect(destinoSeguro(null, 'ANALISTA')).toBe('/analista');
    expect(destinoSeguro(undefined, 'ADMIN')).toBe('/admin');
  });

  it('inicioDoPapel', () => {
    expect(inicioDoPapel('CLIENTE')).toBe('/cliente');
    expect(inicioDoPapel('ANALISTA')).toBe('/analista');
    expect(inicioDoPapel('ADMIN')).toBe('/admin');
  });
});
