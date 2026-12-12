import {
  Ambiente,
  aprovar,
  bearer,
  criarAmbiente,
  novaSolicitacao,
  novoAnalista,
  novoCliente,
  PEDIDO,
  PROPOSTA,
  Sessao,
} from './ajuda';

describe('Fluxo da solicitação de crédito (integração)', () => {
  let amb: Ambiente;
  let cliente: Sessao;
  let analista: Sessao;

  beforeAll(async () => {
    amb = await criarAmbiente();
    cliente = await novoCliente(amb, 'Carla Cliente');
    analista = await novoAnalista(amb, 'Ana Analista');
  });
  afterAll(async () => amb.fechar());

  const post = (sessao: Sessao, id: string, acao: string, corpo: object = {}) =>
    amb.http.post(`/solicitacoes/${id}/${acao}`).set(bearer(sessao)).send(corpo);

  describe('simulação', () => {
    it('simula sem autenticação pela Tabela Price', async () => {
      const res = await amb.http
        .post('/simulacoes')
        .send({ modalidade: 'CONSIGNADO', valorCentavos: 1_000_000, parcelas: 12, rendaMensalCentavos: 500_000 })
        .expect(200);
      // Consignado: 1,79% a.m.
      expect(res.body).toMatchObject({
        modalidade: 'CONSIGNADO',
        taxaMensalBps: 179,
        parcelaCentavos: 93_344,
        custoTotalCentavos: 93_344 * 12,
        jurosTotalCentavos: 93_344 * 12 - 1_000_000,
        acimaDoLimiteRenda: false,
        limiteComprometimentoBps: 3000,
      });
    });

    it('sem renda não calcula comprometimento', async () => {
      const res = await amb.http
        .post('/simulacoes')
        .send({ modalidade: 'EMPRESTIMO_PESSOAL', valorCentavos: 1_000_000, parcelas: 12 })
        .expect(200);
      expect(res.body.comprometimentoBps).toBeNull();
      expect(res.body.acimaDoLimiteRenda).toBeNull();
    });

    it.each([
      ['valor em ponto flutuante', { valorCentavos: 10000.5 }],
      ['valor acima do limite da modalidade', { valorCentavos: 999_999_999 }],
      ['prazo acima do limite da modalidade', { parcelas: 400 }],
      ['modalidade desconhecida', { modalidade: 'OUTRA' }],
      ['valor como texto', { valorCentavos: '1000000' }],
    ])('recusa simulação com %s', async (_caso, extra) => {
      await amb.http
        .post('/simulacoes')
        .send({ modalidade: 'EMPRESTIMO_PESSOAL', valorCentavos: 1_000_000, parcelas: 12, ...extra })
        .expect(400);
    });

    it('lista as sete modalidades', async () => {
      const res = await amb.http.get('/modalidades').expect(200);
      expect(res.body).toHaveLength(7);
      expect(res.body[0]).toHaveProperty('taxaMensalBps');
    });
  });

  describe('registro', () => {
    it('registra a solicitação com simulação, comprometimento e primeira entrada de histórico', async () => {
      const s = await novaSolicitacao(amb, cliente);
      expect(s).toMatchObject({
        modalidade: 'EMPRESTIMO_PESSOAL',
        valorSolicitadoCentavos: 1_000_000,
        prazoParcelas: 12,
        finalidade: 'Reforma da casa',
        rendaMensalCentavos: 500_000,
        taxaReferenciaBps: 399,
        status: 'SOLICITADA',
        statusRotulo: 'Solicitada',
        acimaDoLimiteRenda: false,
        proposta: null,
        estadoFinal: false,
      });
      expect(Number.isInteger(s.parcelaEstimadaCentavos)).toBe(true);
      expect(s.custoTotalEstimadoCentavos).toBe(s.parcelaEstimadaCentavos * 12);
      expect(s.historico).toHaveLength(1);
      expect(s.historico[0]).toMatchObject({
        statusAnterior: null,
        novoStatus: 'SOLICITADA',
        usuarioId: cliente.id,
        usuarioNome: 'Carla Cliente',
        ator: 'CLIENTE',
      });
      expect(new Date(s.historico[0].dataHora).getTime()).not.toBeNaN();
    });

    it('guarda dinheiro como inteiro em centavos no banco', async () => {
      const s = await novaSolicitacao(amb, cliente);
      const bruto = await amb.solicitacoes.findById(s.id).lean();
      for (const campo of [
        'valorSolicitadoCentavos',
        'rendaMensalCentavos',
        'parcelaEstimadaCentavos',
        'custoTotalEstimadoCentavos',
        'taxaReferenciaBps',
        'comprometimentoBps',
      ] as const) {
        expect(Number.isInteger(bruto![campo])).toBe(true);
      }
    });

    it('sinaliza, sem bloquear, quando a parcela passa de 30% da renda', async () => {
      const s = await novaSolicitacao(amb, cliente, { rendaMensalCentavos: 200_000 });
      expect(s.status).toBe('SOLICITADA');
      expect(s.acimaDoLimiteRenda).toBe(true);
      expect(s.comprometimentoBps).toBeGreaterThan(3000);
    });

    it.each([
      ['valor fracionado', { valorCentavos: 1000.55 }],
      ['valor fora da faixa da modalidade', { valorCentavos: 100 }],
      ['prazo fora da faixa da modalidade', { parcelas: 100 }],
      ['finalidade vazia', { finalidade: '  ' }],
      ['renda zero', { rendaMensalCentavos: 0 }],
      ['renda ausente', { rendaMensalCentavos: undefined }],
      ['campo que o cliente não pode definir', { status: 'APROVADA' }],
      ['risco definido pelo cliente', { nivelRisco: 'BAIXO' }],
    ])('recusa registro com %s', async (_caso, extra) => {
      await amb.http
        .post('/solicitacoes')
        .set(bearer(cliente))
        .send({ ...PEDIDO, ...extra })
        .expect(400);
    });
  });

  describe('caminho completo até a contratação', () => {
    let id: string;

    it('analista inicia a análise e vira responsável', async () => {
      id = (await novaSolicitacao(amb, cliente)).id;
      const res = await post(analista, id, 'iniciar-analise', { observacao: 'Iniciando' }).expect(200);
      expect(res.body.status).toBe('EM_ANALISE');
      expect(res.body.analistaResponsavel).toEqual({ id: analista.id, nome: 'Ana Analista' });
    });

    it('analista pede documento complementar e isso vira pendência visível ao cliente', async () => {
      await post(analista, id, 'solicitar-documentos', {}).expect(400);
      const res = await post(analista, id, 'solicitar-documentos', { observacao: 'Enviar holerite de maio' }).expect(200);
      expect(res.body.status).toBe('PENDENTE_DOCUMENTACAO');
      const comentarios = await amb.http.get(`/solicitacoes/${id}/comentarios`).set(bearer(cliente)).expect(200);
      expect(comentarios.body).toContainEqual(
        expect.objectContaining({ tipo: 'PENDENCIA', texto: 'Enviar holerite de maio', papelAutor: 'ANALISTA' }),
      );
    });

    it('enquanto há pendência o analista não decide', async () => {
      await post(analista, id, 'aprovar', PROPOSTA).expect(409);
      await post(analista, id, 'reprovar', { observacao: 'x' }).expect(409);
    });

    it('cliente responde à pendência e devolve para análise', async () => {
      await post(cliente, id, 'responder-pendencia', {}).expect(400);
      const res = await post(cliente, id, 'responder-pendencia', { observacao: 'Holerite anexado' }).expect(200);
      expect(res.body.status).toBe('EM_ANALISE');
    });

    it('não aprova sem classificar o risco', async () => {
      const res = await post(analista, id, 'aprovar', PROPOSTA).expect(400);
      expect(res.body.message).toMatch(/risco/i);
    });

    it('analista classifica o risco', async () => {
      await amb.http.patch(`/solicitacoes/${id}/risco`).set(bearer(analista)).send({ nivelRisco: 'EXTREMO' }).expect(400);
      const res = await amb.http
        .patch(`/solicitacoes/${id}/risco`)
        .set(bearer(analista))
        .send({ nivelRisco: 'MEDIO' })
        .expect(200);
      expect(res.body.nivelRisco).toBe('MEDIO');
    });

    it('analista aprova registrando proposta com parcela Price e validade de 7 dias', async () => {
      const res = await post(analista, id, 'aprovar', { ...PROPOSTA, observacao: 'Valor reduzido' }).expect(200);
      expect(res.body.status).toBe('APROVADA');
      // R$ 8.000 a 2,5% a.m. em 10x = R$ 914,07
      expect(res.body.proposta).toMatchObject({
        valorCentavos: 800_000,
        taxaMensalBps: 250,
        parcelas: 10,
        parcelaCentavos: 91_407,
        custoTotalCentavos: 914_070,
        acimaDoLimiteRenda: false,
      });
      const { aprovadaEm, expiraEm } = res.body.proposta;
      expect(new Date(expiraEm).getTime() - new Date(aprovadaEm).getTime()).toBe(7 * 24 * 60 * 60 * 1000);
    });

    it('cliente aceita a proposta e a solicitação é contratada', async () => {
      const res = await post(cliente, id, 'aceitar').expect(200);
      expect(res.body).toMatchObject({ status: 'CONTRATADA', estadoFinal: true, proximosStatus: [] });
      expect(res.body.contratadaEm).toEqual(expect.any(String));
    });

    it('o histórico registra cada mudança com status anterior, novo, data, usuário e observação', async () => {
      const res = await amb.http.get(`/solicitacoes/${id}/historico`).set(bearer(cliente)).expect(200);
      expect(res.body.map((e: { statusAnterior: string; novoStatus: string }) => [e.statusAnterior, e.novoStatus])).toEqual([
        [null, 'SOLICITADA'],
        ['SOLICITADA', 'EM_ANALISE'],
        ['EM_ANALISE', 'PENDENTE_DOCUMENTACAO'],
        ['PENDENTE_DOCUMENTACAO', 'EM_ANALISE'],
        ['EM_ANALISE', 'APROVADA'],
        ['APROVADA', 'CONTRATADA'],
      ]);
      expect(res.body[2]).toMatchObject({
        usuarioId: analista.id,
        usuarioNome: 'Ana Analista',
        ator: 'ANALISTA',
        observacao: 'Enviar holerite de maio',
      });
      expect(res.body[3]).toMatchObject({ usuarioId: cliente.id, ator: 'CLIENTE', observacao: 'Holerite anexado' });
      expect(res.body[4].observacao).toBe('Valor reduzido');
      const datas = res.body.map((e: { dataHora: string }) => new Date(e.dataHora).getTime());
      expect([...datas].sort((a, b) => a - b)).toEqual(datas);
    });

    it('depois de contratada nada mais muda', async () => {
      await post(cliente, id, 'cancelar', { observacao: 'Arrependi' }).expect(409);
      await post(cliente, id, 'aceitar').expect(409);
      await post(analista, id, 'iniciar-analise').expect(409);
      await post(analista, id, 'reprovar', { observacao: 'x' }).expect(409);
      await amb.http.patch(`/solicitacoes/${id}/risco`).set(bearer(analista)).send({ nivelRisco: 'ALTO' }).expect(409);
      await amb.http
        .patch(`/solicitacoes/${id}/responsavel`)
        .set(bearer(analista))
        .send({ analistaId: analista.id })
        .expect(409);
      const historico = await amb.http.get(`/solicitacoes/${id}/historico`).set(bearer(cliente)).expect(200);
      expect(historico.body).toHaveLength(6);
    });
  });

  describe('reprovação', () => {
    it('exige motivo e o registra no histórico', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await post(analista, id, 'iniciar-analise').expect(200);
      await post(analista, id, 'reprovar', {}).expect(400);
      await post(analista, id, 'reprovar', { observacao: '   ' }).expect(400);
      const res = await post(analista, id, 'reprovar', { observacao: 'Renda insuficiente' }).expect(200);
      expect(res.body).toMatchObject({ status: 'REPROVADA', motivoReprovacao: 'Renda insuficiente', estadoFinal: true });
      expect(res.body.historico.at(-1)).toMatchObject({ novoStatus: 'REPROVADA', observacao: 'Renda insuficiente' });
      const visto = await amb.http.get(`/solicitacoes/${id}`).set(bearer(cliente)).expect(200);
      expect(visto.body.motivoReprovacao).toBe('Renda insuficiente');
    });

    it('não reprova nem aprova direto de SOLICITADA', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await post(analista, id, 'reprovar', { observacao: 'x' }).expect(409);
      await post(analista, id, 'aprovar', PROPOSTA).expect(409);
      await post(analista, id, 'solicitar-documentos', { observacao: 'x' }).expect(409);
    });
  });

  describe('cancelamento e recusa pelo cliente', () => {
    it.each(['SOLICITADA', 'EM_ANALISE', 'PENDENTE_DOCUMENTACAO'])('cancela em %s com motivo obrigatório', async (status) => {
      const { id } = await novaSolicitacao(amb, cliente);
      if (status !== 'SOLICITADA') await post(analista, id, 'iniciar-analise').expect(200);
      if (status === 'PENDENTE_DOCUMENTACAO') {
        await post(analista, id, 'solicitar-documentos', { observacao: 'Falta RG' }).expect(200);
      }
      await post(cliente, id, 'cancelar', {}).expect(400);
      const res = await post(cliente, id, 'cancelar', { observacao: 'Desisti do crédito' }).expect(200);
      expect(res.body.status).toBe('CANCELADA');
      expect(res.body.historico.at(-1)).toMatchObject({
        statusAnterior: status,
        novoStatus: 'CANCELADA',
        ator: 'CLIENTE',
        observacao: 'Desisti do crédito',
      });
    });

    it('recusa a proposta aprovada com motivo obrigatório', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await aprovar(amb, analista, id);
      await post(cliente, id, 'recusar', {}).expect(400);
      const res = await post(cliente, id, 'recusar', { observacao: 'Taxa alta' }).expect(200);
      expect(res.body.status).toBe('CANCELADA');
      expect(res.body.historico.at(-1)).toMatchObject({ statusAnterior: 'APROVADA', observacao: 'Taxa alta' });
    });

    it('só recusa proposta quando existe proposta aprovada', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await post(cliente, id, 'recusar', { observacao: 'x' }).expect(409);
      await post(cliente, id, 'aceitar').expect(409);
    });
  });

  describe('proposta', () => {
    it('reavalia os 30% com a parcela da proposta', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      const aprovada = await aprovar(amb, analista, id, { valorCentavos: 2_000_000, taxaMensalBps: 300, parcelas: 6 });
      expect(aprovada.proposta.acimaDoLimiteRenda).toBe(true);
      expect(aprovada.proposta.comprometimentoBps).toBeGreaterThan(3000);
    });

    it.each([
      ['taxa fracionada', { taxaMensalBps: 2.5 }],
      ['taxa negativa', { taxaMensalBps: -1 }],
      ['valor fracionado', { valorCentavos: 800000.5 }],
      ['zero parcelas', { parcelas: 0 }],
      ['valor ausente', { valorCentavos: undefined }],
    ])('recusa proposta com %s', async (_caso, extra) => {
      const { id } = await novaSolicitacao(amb, cliente);
      await post(analista, id, 'iniciar-analise').expect(200);
      await amb.http.patch(`/solicitacoes/${id}/risco`).set(bearer(analista)).send({ nivelRisco: 'BAIXO' }).expect(200);
      await post(analista, id, 'aprovar', { ...PROPOSTA, ...extra }).expect(400);
    });

    it('aceita taxa zero', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      const aprovada = await aprovar(amb, analista, id, { valorCentavos: 100_000, taxaMensalBps: 0, parcelas: 3 });
      expect(aprovada.proposta).toMatchObject({ parcelaCentavos: 33_334, custoTotalCentavos: 100_002 });
    });
  });

  describe('responsável', () => {
    it('atribui outro analista ativo e recusa quem não é analista', async () => {
      const outro = await novoAnalista(amb, 'Bruno Analista');
      const { id } = await novaSolicitacao(amb, cliente);
      const res = await amb.http
        .patch(`/solicitacoes/${id}/responsavel`)
        .set(bearer(analista))
        .send({ analistaId: outro.id })
        .expect(200);
      expect(res.body.analistaResponsavel).toEqual({ id: outro.id, nome: 'Bruno Analista' });
      // Quem inicia a análise não toma o lugar do responsável já definido.
      const iniciada = await post(analista, id, 'iniciar-analise').expect(200);
      expect(iniciada.body.analistaResponsavel.id).toBe(outro.id);

      await amb.http
        .patch(`/solicitacoes/${id}/responsavel`)
        .set(bearer(analista))
        .send({ analistaId: cliente.id })
        .expect(404);
      await amb.http
        .patch(`/solicitacoes/${id}/responsavel`)
        .set(bearer(analista))
        .send({ analistaId: 'abc' })
        .expect(400);
    });
  });

  describe('concorrência', () => {
    it('duas decisões simultâneas: só uma é gravada e o histórico não duplica', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await post(analista, id, 'iniciar-analise').expect(200);
      await amb.http.patch(`/solicitacoes/${id}/risco`).set(bearer(analista)).send({ nivelRisco: 'BAIXO' }).expect(200);
      const respostas = await Promise.all([
        post(analista, id, 'aprovar', PROPOSTA),
        post(analista, id, 'reprovar', { observacao: 'Reprovado em paralelo' }),
      ]);
      expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
      const historico = await amb.http.get(`/solicitacoes/${id}/historico`).set(bearer(cliente)).expect(200);
      expect(historico.body).toHaveLength(3);
    });
  });
});
