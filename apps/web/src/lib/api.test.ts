import { simularApi } from '@/test/ajuda';
import { api, ErroApi, extrairMensagem, mensagemDeErro, montarConsulta } from './api';

describe('cliente da API', () => {
  it('chama o proxy /api na mesma origem, com JSON', async () => {
    const chamadas = simularApi({ 'POST /simulacoes': { corpo: { parcelaCentavos: 1 } } });
    await expect(api.post('/simulacoes', { parcelas: 12 })).resolves.toEqual({ parcelaCentavos: 1 });
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/simulacoes',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: '{"parcelas":12}',
      }),
    );
    expect(chamadas).toHaveLength(1);
  });

  it('GET não envia corpo nem Content-Type', async () => {
    simularApi({ 'GET /modalidades': { corpo: [] } });
    await api.get('/modalidades');
    expect(global.fetch).toHaveBeenCalledWith('/api/modalidades', expect.objectContaining({ headers: undefined, body: undefined }));
  });

  it('envia FormData sem forçar Content-Type', async () => {
    simularApi({ 'POST /solicitacoes/1/documentos': { status: 201, corpo: { id: 'd1' } } });
    const formulario = new FormData();
    formulario.append('tipo', 'IDENTIDADE');
    await api.enviar('/solicitacoes/1/documentos', formulario);
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/solicitacoes/1/documentos',
      expect.objectContaining({ headers: undefined, body: formulario }),
    );
  });

  it('PATCH envia o corpo', async () => {
    const chamadas = simularApi({ 'PATCH /x': { corpo: {} } });
    await api.patch('/x', { ativo: false });
    expect(chamadas[0]).toEqual({ metodo: 'PATCH', caminho: '/x', corpo: { ativo: false } });
  });

  it('204 devolve undefined', async () => {
    simularApi({ 'POST /auth/logout': { status: 204 } });
    await expect(api.post('/auth/logout')).resolves.toBeUndefined();
  });

  it('transforma erro HTTP em ErroApi com a mensagem do servidor', async () => {
    simularApi({ 'POST /auth/login': { status: 401, corpo: { message: 'E-mail ou senha incorretos.' } } });
    const erro = (await api.post('/auth/login', {}).catch((e) => e)) as ErroApi;
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.status).toBe(401);
    expect(erro.message).toBe('E-mail ou senha incorretos.');
  });

  it('usa mensagem padrão quando o erro não traz corpo', async () => {
    simularApi({ 'GET /x': { status: 500 } });
    await expect(api.get('/x')).rejects.toThrow('Não foi possível concluir a operação. Tente de novo.');
  });

  it('explica falha de rede', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('falha')) as unknown as typeof fetch;
    const erro = (await api.get('/x').catch((e) => e)) as ErroApi;
    expect(erro.status).toBe(0);
    expect(erro.message).toMatch(/Sem conexão/);
  });
});

describe('mensagens de erro', () => {
  it('junta a lista de validações do servidor', () => {
    expect(extrairMensagem(400, { message: ['CPF inválido.', 'E-mail inválido.'] })).toBe('CPF inválido. E-mail inválido.');
  });

  it('troca mensagens genéricas em inglês pelo texto padrão do status', () => {
    expect(extrairMensagem(401, { message: 'Unauthorized' })).toMatch(/sessão expirou/);
    expect(extrairMensagem(403, { message: 'Forbidden resource' })).toMatch(/permissão/);
    expect(extrairMensagem(404, { message: 'Not Found' })).toMatch(/Não encontramos/);
    expect(extrairMensagem(413, null)).toMatch(/5 MB/);
    expect(extrairMensagem(429, {})).toMatch(/Muitas tentativas/);
    expect(extrairMensagem(400, { message: [] })).toMatch(/Não foi possível/);
  });

  it('mensagemDeErro lida com erros desconhecidos', () => {
    expect(mensagemDeErro(new ErroApi(409, 'Conflito'))).toBe('Conflito');
    expect(mensagemDeErro(new Error('interno'))).toBe('Não foi possível concluir a operação. Tente de novo.');
  });
});

describe('montarConsulta', () => {
  it('ignora filtros vazios', () => {
    expect(montarConsulta({ status: 'APROVADA', risco: '', valorMin: null, pagina: 2, acima: true, x: undefined })).toBe(
      '?status=APROVADA&pagina=2&acima=true',
    );
    expect(montarConsulta({ a: '', b: null })).toBe('');
  });
});
