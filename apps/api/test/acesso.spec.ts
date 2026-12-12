import {
  Ambiente,
  aprovar,
  bearer,
  criarAmbiente,
  entrarAdmin,
  hojeEmBrasilia,
  novaSolicitacao,
  novoAnalista,
  novoCliente,
  PDF,
  PROPOSTA,
  Sessao,
} from './ajuda';

describe('Controle de acesso e proteção de dados (integração)', () => {
  let amb: Ambiente;
  let dona: Sessao;
  let intruso: Sessao;
  let analista: Sessao;
  let admin: Sessao;
  let id: string;

  beforeAll(async () => {
    amb = await criarAmbiente();
    dona = await novoCliente(amb, 'Dona da Solicitação');
    intruso = await novoCliente(amb, 'Outro Cliente');
    analista = await novoAnalista(amb);
    admin = await entrarAdmin(amb);
    id = (await novaSolicitacao(amb, dona)).id;
  });
  afterAll(async () => amb.fechar());

  it('toda rota de negócio exige autenticação', async () => {
    await amb.http.get('/solicitacoes').expect(401);
    await amb.http.get('/solicitacoes/minhas').expect(401);
    await amb.http.get(`/solicitacoes/${id}`).expect(401);
    await amb.http.post('/solicitacoes').send({}).expect(401);
    await amb.http.get('/dashboard').expect(401);
    await amb.http.get(`/solicitacoes/${id}/documentos`).expect(401);
  });

  it('cliente não enxerga solicitação de outro cliente em nenhuma rota', async () => {
    const rotas = ['', '/historico', '/comentarios', '/documentos'];
    for (const rota of rotas) {
      await amb.http.get(`/solicitacoes/${id}${rota}`).set(bearer(intruso)).expect(404);
    }
    const minhas = await amb.http.get('/solicitacoes/minhas').set(bearer(intruso)).expect(200);
    expect(minhas.body).toEqual([]);
  });

  it('cliente não age sobre solicitação de outro cliente', async () => {
    await amb.http.post(`/solicitacoes/${id}/cancelar`).set(bearer(intruso)).send({ observacao: 'x' }).expect(404);
    await amb.http.post(`/solicitacoes/${id}/aceitar`).set(bearer(intruso)).send({}).expect(404);
    await amb.http.post(`/solicitacoes/${id}/recusar`).set(bearer(intruso)).send({ observacao: 'x' }).expect(404);
    await amb.http
      .post(`/solicitacoes/${id}/responder-pendencia`)
      .set(bearer(intruso))
      .send({ observacao: 'x' })
      .expect(404);
    await amb.http.post(`/solicitacoes/${id}/comentarios`).set(bearer(intruso)).send({ texto: 'oi' }).expect(404);
    await amb.http
      .post(`/solicitacoes/${id}/documentos`)
      .set(bearer(intruso))
      .field('tipo', 'IDENTIDADE')
      .attach('arquivo', PDF, 'rg.pdf')
      .expect(404);
    const visto = await amb.http.get(`/solicitacoes/${id}`).set(bearer(dona)).expect(200);
    expect(visto.body.status).toBe('SOLICITADA');
  });

  it('cliente não lista todas as solicitações nem vê o dashboard', async () => {
    await amb.http.get('/solicitacoes').set(bearer(dona)).expect(403);
    await amb.http.get('/dashboard').set(bearer(dona)).expect(403);
  });

  it('cliente não altera status, risco, responsável nem proposta', async () => {
    await amb.http.post(`/solicitacoes/${id}/iniciar-analise`).set(bearer(dona)).send({}).expect(403);
    await amb.http.patch(`/solicitacoes/${id}/risco`).set(bearer(dona)).send({ nivelRisco: 'BAIXO' }).expect(403);
    await amb.http
      .patch(`/solicitacoes/${id}/responsavel`)
      .set(bearer(dona))
      .send({ analistaId: analista.id })
      .expect(403);
    await amb.http.post(`/solicitacoes/${id}/solicitar-documentos`).set(bearer(dona)).send({ observacao: 'x' }).expect(403);
    await amb.http.post(`/solicitacoes/${id}/aprovar`).set(bearer(dona)).send(PROPOSTA).expect(403);
    await amb.http.post(`/solicitacoes/${id}/reprovar`).set(bearer(dona)).send({ observacao: 'x' }).expect(403);
    const visto = await amb.http.get(`/solicitacoes/${id}`).set(bearer(dona)).expect(200);
    expect(visto.body).toMatchObject({ status: 'SOLICITADA', proposta: null });
    expect(visto.body.historico).toHaveLength(1);
  });

  it('analista não age em nome do cliente nem registra solicitação', async () => {
    await amb.http.post(`/solicitacoes/${id}/cancelar`).set(bearer(analista)).send({ observacao: 'x' }).expect(403);
    await amb.http.post(`/solicitacoes/${id}/aceitar`).set(bearer(analista)).send({}).expect(403);
    await amb.http.post('/solicitacoes').set(bearer(analista)).send({}).expect(403);
    await amb.http.get('/solicitacoes/minhas').set(bearer(analista)).expect(403);
  });

  it('administrador consulta, mas não decide solicitações', async () => {
    await amb.http.get('/solicitacoes').set(bearer(admin)).expect(200);
    await amb.http.get('/dashboard').set(bearer(admin)).expect(200);
    await amb.http.post(`/solicitacoes/${id}/iniciar-analise`).set(bearer(admin)).send({}).expect(403);
    await amb.http.post(`/solicitacoes/${id}/aprovar`).set(bearer(admin)).send(PROPOSTA).expect(403);
    await amb.http.post(`/solicitacoes/${id}/comentarios`).set(bearer(admin)).send({ texto: 'oi' }).expect(403);
  });

  it('id malformado devolve 400 e id inexistente devolve 404', async () => {
    await amb.http.get('/solicitacoes/123').set(bearer(analista)).expect(400);
    await amb.http.get('/solicitacoes/665f1c2e8b3e4a0012345678').set(bearer(analista)).expect(404);
  });

  describe('máscaras (LGPD)', () => {
    it('a dona vê o próprio CPF e a própria renda completos, mas não o nível de risco', async () => {
      const res = await amb.http.get(`/solicitacoes/${id}`).set(bearer(dona)).expect(200);
      expect(res.body.cliente.cpf).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
      expect(res.body.cliente.cpf.replace(/\D/g, '')).toBe(dona.cpf);
      expect(res.body.rendaMensalCentavos).toBe(500_000);
      expect(res.body).not.toHaveProperty('nivelRisco');
    });

    it('o analista vê o CPF mascarado; renda completa só no detalhe', async () => {
      const detalhe = await amb.http.get(`/solicitacoes/${id}`).set(bearer(analista)).expect(200);
      expect(detalhe.body.cliente.cpf).toMatch(/^\*\*\*\.\d{3}\.\d{3}-\*\*$/);
      expect(detalhe.body.cliente.nome).toBe('Dona da Solicitação');
      expect(detalhe.body.rendaMensalCentavos).toBe(500_000);

      const lista = await amb.http.get('/solicitacoes').set(bearer(analista)).expect(200);
      const item = lista.body.itens.find((s: { id: string }) => s.id === id);
      expect(item.cliente.cpf).toMatch(/^\*\*\*\.\d{3}\.\d{3}-\*\*$/);
      expect(item.rendaMensalCentavos).toBeNull();
      expect(item.rendaMensalFaixa).toBe('De R$ 2 mil a R$ 5 mil');
      expect(item.historico).toBeUndefined();
    });

    it('o administrador nunca recebe CPF nem renda completos', async () => {
      const detalhe = await amb.http.get(`/solicitacoes/${id}`).set(bearer(admin)).expect(200);
      expect(detalhe.body.cliente.cpf).toMatch(/^\*\*\*\.\d{3}\.\d{3}-\*\*$/);
      expect(detalhe.body.rendaMensalCentavos).toBeNull();
      expect(detalhe.body.proximosStatus).toEqual([]);
    });

    it('nenhuma resposta a analista ou admin contém o CPF completo ou campos internos', async () => {
      for (const sessao of [analista, admin]) {
        const lista = await amb.http.get('/solicitacoes').set(bearer(sessao)).expect(200);
        const detalhe = await amb.http.get(`/solicitacoes/${id}`).set(bearer(sessao)).expect(200);
        const texto = JSON.stringify([lista.body, detalhe.body]);
        expect(texto).not.toContain(dona.cpf!);
        expect(texto).not.toContain('cpfCifrado');
        expect(texto).not.toContain('cpfHash');
        expect(texto).not.toContain('senhaHash');
      }
    });
  });

  describe('comentários', () => {
    it('cliente e analista conversam; anotação interna não chega ao cliente', async () => {
      await amb.http.post(`/solicitacoes/${id}/comentarios`).set(bearer(dona)).send({ texto: 'Alguma novidade?' }).expect(201);
      await amb.http
        .post(`/solicitacoes/${id}/comentarios`)
        .set(bearer(analista))
        .send({ texto: 'Em análise.' })
        .expect(201);
      await amb.http
        .post(`/solicitacoes/${id}/comentarios`)
        .set(bearer(analista))
        .send({ texto: 'Score baixo no bureau.', interno: true })
        .expect(201);

      const doCliente = await amb.http.get(`/solicitacoes/${id}/comentarios`).set(bearer(dona)).expect(200);
      expect(doCliente.body.map((c: { texto: string }) => c.texto)).toEqual(['Alguma novidade?', 'Em análise.']);

      const doAnalista = await amb.http.get(`/solicitacoes/${id}/comentarios`).set(bearer(analista)).expect(200);
      expect(doAnalista.body).toHaveLength(3);
      expect(doAnalista.body[2]).toMatchObject({ interno: true, papelAutor: 'ANALISTA' });
    });

    it('cliente não consegue criar anotação interna', async () => {
      const res = await amb.http
        .post(`/solicitacoes/${id}/comentarios`)
        .set(bearer(dona))
        .send({ texto: 'Tentativa', interno: true })
        .expect(201);
      expect(res.body.interno).toBe(false);
    });

    it('recusa comentário vazio', async () => {
      await amb.http.post(`/solicitacoes/${id}/comentarios`).set(bearer(dona)).send({ texto: '   ' }).expect(400);
    });

    it('classificar risco e atribuir responsável geram registro interno de auditoria', async () => {
      await amb.http.post(`/solicitacoes/${id}/iniciar-analise`).set(bearer(analista)).send({}).expect(200);
      await amb.http.patch(`/solicitacoes/${id}/risco`).set(bearer(analista)).send({ nivelRisco: 'ALTO' }).expect(200);
      const doAnalista = await amb.http.get(`/solicitacoes/${id}/comentarios`).set(bearer(analista)).expect(200);
      expect(doAnalista.body).toContainEqual(
        expect.objectContaining({ tipo: 'EVENTO', interno: true, texto: 'Risco classificado como alto.' }),
      );
      const doCliente = await amb.http.get(`/solicitacoes/${id}/comentarios`).set(bearer(dona)).expect(200);
      expect(JSON.stringify(doCliente.body)).not.toContain('Risco classificado');
    });
  });

  describe('filtros da fila do analista', () => {
    let fila: Sessao;
    beforeAll(async () => {
      fila = await novoCliente(amb, 'Cliente da Fila');
      await novaSolicitacao(amb, fila, { modalidade: 'CONSIGNADO' as never, valorCentavos: 5_000_000, parcelas: 24 });
      await novaSolicitacao(amb, fila, { valorCentavos: 200_000, rendaMensalCentavos: 50_000 });
      const aprovada = await novaSolicitacao(amb, fila, { valorCentavos: 900_000 });
      await aprovar(amb, analista, aprovada.id);
    });

    const listar = async (consulta: string) =>
      (await amb.http.get(`/solicitacoes?${consulta}`).set(bearer(analista)).expect(200)).body;

    it('filtra por modalidade', async () => {
      const r = await listar('modalidade=CONSIGNADO');
      expect(r.total).toBe(1);
      expect(r.itens[0].modalidade).toBe('CONSIGNADO');
    });

    it('filtra por status', async () => {
      const r = await listar('status=APROVADA');
      expect(r.itens.every((s: { status: string }) => s.status === 'APROVADA')).toBe(true);
      expect(r.total).toBe(1);
    });

    it('filtra por nível de risco', async () => {
      const baixo = await listar('risco=BAIXO');
      expect(baixo.total).toBe(1);
      const alto = await listar('risco=ALTO');
      expect(alto.itens.every((s: { nivelRisco: string }) => s.nivelRisco === 'ALTO')).toBe(true);
    });

    it('filtra por faixa de valor', async () => {
      const r = await listar('valorMin=850000&valorMax=1000000');
      expect(r.itens.length).toBeGreaterThan(0);
      for (const s of r.itens) {
        expect(s.valorSolicitadoCentavos).toBeGreaterThanOrEqual(850_000);
        expect(s.valorSolicitadoCentavos).toBeLessThanOrEqual(1_000_000);
      }
      expect((await listar('valorMin=4000000')).total).toBe(1);
      expect((await listar('valorMax=200000')).total).toBe(1);
    });

    it('filtra por período de criação', async () => {
      const hoje = hojeEmBrasilia();
      expect((await listar(`dataInicio=${hoje}&dataFim=${hoje}`)).total).toBe(4);
      expect((await listar('dataFim=2000-01-01')).total).toBe(0);
      expect((await listar('dataInicio=2999-01-01')).total).toBe(0);
    });

    it('filtra por responsável e por comprometimento acima do limite', async () => {
      expect((await listar(`responsavelId=${analista.id}`)).total).toBe(2);
      const acima = await listar('acimaDoLimite=true');
      expect(acima.total).toBe(2); // renda baixa e consignado de R$ 50 mil em 24x
      expect(acima.itens.every((s: { acimaDoLimiteRenda: boolean }) => s.acimaDoLimiteRenda)).toBe(true);
      expect((await listar('acimaDoLimite=false')).total).toBe(2);
    });

    it('pagina os resultados, do mais recente para o mais antigo', async () => {
      const p1 = await listar('limite=3&pagina=1');
      const p2 = await listar('limite=3&pagina=2');
      expect(p1).toMatchObject({ total: 4, pagina: 1, limite: 3 });
      expect(p1.itens).toHaveLength(3);
      expect(p2.itens).toHaveLength(1);
      expect(new Date(p1.itens[0].criadoEm).getTime()).toBeGreaterThanOrEqual(new Date(p1.itens[1].criadoEm).getTime());
    });

    it('recusa filtros inválidos', async () => {
      await amb.http.get('/solicitacoes?status=QUALQUER').set(bearer(analista)).expect(400);
      await amb.http.get('/solicitacoes?valorMin=abc').set(bearer(analista)).expect(400);
      await amb.http.get('/solicitacoes?limite=1000').set(bearer(analista)).expect(400);
      await amb.http.get('/solicitacoes?desconhecido=1').set(bearer(analista)).expect(400);
    });
  });
});
