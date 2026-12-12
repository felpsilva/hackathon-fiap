import { Ambiente, bearer, cpfValido, criarAmbiente, entrar, entrarAdmin, novoAnalista, novoCliente, SENHA } from './ajuda';

describe('Autenticação e contas (integração)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await criarAmbiente();
  });
  afterAll(async () => amb.fechar());

  const cadastro = (extra: Record<string, unknown> = {}) => ({
    nome: 'Maria Silva',
    cpf: '529.982.247-25',
    email: 'maria@teste.com',
    senha: SENHA,
    ...extra,
  });

  it('cadastra cliente, devolve token e grava cookie httpOnly', async () => {
    const res = await amb.http.post('/auth/register').send(cadastro()).expect(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.usuario).toMatchObject({ nome: 'Maria Silva', papel: 'CLIENTE', cpf: '529.982.247-25' });
    expect(res.body.usuario.senhaHash).toBeUndefined();
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('aprova_ai_token=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
  });

  it('guarda o CPF cifrado e a senha com hash, nunca em claro', async () => {
    const bruto = await amb.conexao.collection('usuarios').findOne({ email: 'maria@teste.com' });
    expect(JSON.stringify(bruto)).not.toContain('52998224725');
    expect(JSON.stringify(bruto)).not.toContain(SENHA);
    expect(bruto?.cpfHash).toMatch(/^[0-9a-f]{64}$/);
    expect(bruto?.senhaHash).toMatch(/^\$2[aby]\$/);
  });

  it('recusa CPF com dígitos verificadores inválidos', async () => {
    const res = await amb.http
      .post('/auth/register')
      .send(cadastro({ cpf: '529.982.247-26', email: 'outra@teste.com' }))
      .expect(400);
    expect(res.body.message).toBe('CPF inválido.');
  });

  it('recusa CPF já cadastrado, mesmo com outra pontuação', async () => {
    await amb.http
      .post('/auth/register')
      .send(cadastro({ cpf: '52998224725', email: 'outra@teste.com' }))
      .expect(409);
  });

  it('recusa e-mail já cadastrado', async () => {
    await amb.http
      .post('/auth/register')
      .send(cadastro({ cpf: cpfValido(900), email: 'MARIA@teste.com' }))
      .expect(409);
  });

  it.each([
    ['senha curta', { senha: 'Ab1' }],
    ['senha sem número', { senha: 'SomenteLetras' }],
    ['e-mail inválido', { email: 'nao-e-email' }],
    ['nome ausente', { nome: '' }],
    ['campo extra', { papel: 'ADMIN' }],
  ])('recusa cadastro com %s', async (_caso, extra) => {
    await amb.http
      .post('/auth/register')
      .send(cadastro({ cpf: cpfValido(901), email: 'nova@teste.com', ...extra }))
      .expect(400);
  });

  it('o cadastro público nunca cria analista nem administrador', async () => {
    const cliente = await novoCliente(amb);
    const res = await amb.http.get('/auth/me').set(bearer(cliente)).expect(200);
    expect(res.body.papel).toBe('CLIENTE');
  });

  it('autentica com e-mail e senha', async () => {
    const res = await amb.http.post('/auth/login').send({ email: 'maria@teste.com', senha: SENHA }).expect(200);
    expect(res.body.usuario.email).toBe('maria@teste.com');
    expect(String(res.headers['set-cookie'])).toContain('aprova_ai_token=');
  });

  it('recusa senha errada e e-mail inexistente com a mesma mensagem', async () => {
    const errada = await amb.http.post('/auth/login').send({ email: 'maria@teste.com', senha: 'Errada123' }).expect(401);
    const inexistente = await amb.http.post('/auth/login').send({ email: 'x@teste.com', senha: SENHA }).expect(401);
    expect(errada.body.message).toBe(inexistente.body.message);
  });

  it('aceita o token pelo cookie', async () => {
    const login = await amb.http.post('/auth/login').send({ email: 'maria@teste.com', senha: SENHA }).expect(200);
    const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    const res = await amb.http.get('/auth/me').set('Cookie', cookie).expect(200);
    expect(res.body.cpf).toBe('529.982.247-25');
  });

  it('recusa requisição sem token, com token inválido e com token de outro segredo', async () => {
    await amb.http.get('/auth/me').expect(401);
    await amb.http.get('/auth/me').set('Authorization', 'Bearer abc.def.ghi').expect(401);
    await amb.http.get('/auth/me').set('Authorization', 'Bearer ').expect(401);
    const forjado =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2NjVmMWMyZThiM2U0YTAwMTIzNDU2NzgiLCJwYXBlbCI6IkFETUlOIn0.c2lnbmF0dXJh';
    await amb.http.get('/auth/me').set('Authorization', `Bearer ${forjado}`).expect(401);
  });

  it('logout remove o cookie', async () => {
    const res = await amb.http.post('/auth/logout').expect(204);
    expect(String(res.headers['set-cookie'])).toContain('aprova_ai_token=;');
  });

  it('cria o administrador inicial a partir do ambiente', async () => {
    const admin = await entrarAdmin(amb);
    const res = await amb.http.get('/auth/me').set(bearer(admin)).expect(200);
    expect(res.body).toMatchObject({ papel: 'ADMIN', cpf: null });
  });

  describe('gestão de analistas', () => {
    it('só o administrador cadastra e lista analistas', async () => {
      const cliente = await novoCliente(amb);
      const analista = await novoAnalista(amb);
      const novo = { nome: 'Outro Analista', email: 'outro@aprovaai.test', senha: SENHA };
      await amb.http.post('/admin/analistas').set(bearer(cliente)).send(novo).expect(403);
      await amb.http.post('/admin/analistas').set(bearer(analista)).send(novo).expect(403);
      await amb.http.post('/admin/analistas').send(novo).expect(401);
      await amb.http.get('/admin/analistas').set(bearer(analista)).expect(403);
    });

    it('lista analistas sem expor senha', async () => {
      const admin = await entrarAdmin(amb);
      const res = await amb.http.get('/admin/analistas').set(bearer(admin)).expect(200);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toEqual({
        id: expect.any(String),
        nome: expect.any(String),
        email: expect.any(String),
        ativo: true,
        criadoEm: expect.any(String),
      });
    });

    it('recusa analista com e-mail repetido ou dados inválidos', async () => {
      const admin = await entrarAdmin(amb);
      const dados = { nome: 'Rita Analista', email: 'rita@aprovaai.test', senha: SENHA };
      await amb.http.post('/admin/analistas').set(bearer(admin)).send(dados).expect(201);
      await amb.http.post('/admin/analistas').set(bearer(admin)).send(dados).expect(409);
      await amb.http
        .post('/admin/analistas')
        .set(bearer(admin))
        .send({ ...dados, email: 'x@aprovaai.test', senha: 'fraca' })
        .expect(400);
    });

    it('analista desativado perde o acesso na hora, mesmo com token válido, e não entra de novo', async () => {
      const admin = await entrarAdmin(amb);
      const analista = await novoAnalista(amb, 'Temporário');
      await amb.http.get('/solicitacoes').set(bearer(analista)).expect(200);

      const res = await amb.http
        .patch(`/admin/analistas/${analista.id}`)
        .set(bearer(admin))
        .send({ ativo: false })
        .expect(200);
      expect(res.body.ativo).toBe(false);

      await amb.http.get('/solicitacoes').set(bearer(analista)).expect(401);
      await amb.http.post('/auth/login').send({ email: analista.email, senha: SENHA }).expect(401);

      await amb.http.patch(`/admin/analistas/${analista.id}`).set(bearer(admin)).send({ ativo: true }).expect(200);
      await entrar(amb, analista.email, SENHA);
    });

    it('não altera a situação de quem não é analista nem de id inexistente', async () => {
      const admin = await entrarAdmin(amb);
      const cliente = await novoCliente(amb);
      await amb.http.patch(`/admin/analistas/${cliente.id}`).set(bearer(admin)).send({ ativo: false }).expect(404);
      await amb.http
        .patch('/admin/analistas/665f1c2e8b3e4a0012345678')
        .set(bearer(admin))
        .send({ ativo: false })
        .expect(404);
      await amb.http.patch('/admin/analistas/nao-e-id').set(bearer(admin)).send({ ativo: false }).expect(400);
    });

    it('lista analistas ativos para atribuição, só para analista e admin', async () => {
      const analista = await novoAnalista(amb, 'Zeca Ativo');
      const cliente = await novoCliente(amb);
      const res = await amb.http.get('/analistas').set(bearer(analista)).expect(200);
      expect(res.body).toContainEqual({ id: analista.id, nome: 'Zeca Ativo' });
      expect(Object.keys(res.body[0]).sort()).toEqual(['id', 'nome']);
      await amb.http.get('/analistas').set(bearer(cliente)).expect(403);
    });
  });

  it('limita tentativas de login (proteção contra força bruta)', async () => {
    process.env.LIMITE_AUTH_POR_MINUTO = '2';
    try {
      const codigos: number[] = [];
      for (let i = 0; i < 4; i += 1) {
        const res = await amb.http.post('/auth/login').send({ email: 'ninguem@teste.com', senha: 'Errada123' });
        codigos.push(res.status);
      }
      expect(codigos).toContain(429);
    } finally {
      process.env.LIMITE_AUTH_POR_MINUTO = '100000';
    }
  });

  it('expõe a verificação de saúde e a documentação Swagger sem autenticação', async () => {
    const saude = await amb.http.get('/saude').expect(200);
    expect(saude.body).toEqual({ status: 'ok', banco: 'conectado' });
    const docs = await amb.http.get('/docs-json').expect(200);
    expect(docs.body.info.title).toBe('Aprova Aí — API');
    expect(Object.keys(docs.body.paths)).toEqual(
      expect.arrayContaining(['/auth/login', '/simulacoes', '/solicitacoes', '/solicitacoes/{id}/aprovar', '/dashboard']),
    );
  });
});
