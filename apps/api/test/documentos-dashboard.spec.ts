import {
  Ambiente,
  aprovar,
  bearer,
  criarAmbiente,
  entrarAdmin,
  novaSolicitacao,
  novoAnalista,
  novoCliente,
  hojeEmBrasilia,
  PDF,
  Sessao,
} from './ajuda';

describe('Documentos e dashboard (integração)', () => {
  let amb: Ambiente;
  let cliente: Sessao;
  let outro: Sessao;
  let analista: Sessao;

  beforeAll(async () => {
    amb = await criarAmbiente();
    cliente = await novoCliente(amb, 'Dora Documentos');
    outro = await novoCliente(amb);
    analista = await novoAnalista(amb);
  });
  afterAll(async () => amb.fechar());

  const anexar = (sessao: Sessao, id: string, conteudo: Buffer, nome: string, tipo = 'COMPROVANTE_RENDA') =>
    amb.http.post(`/solicitacoes/${id}/documentos`).set(bearer(sessao)).field('tipo', tipo).attach('arquivo', conteudo, nome);

  describe('dashboard vazio', () => {
    it('devolve zeros e nulos antes de existir qualquer solicitação', async () => {
      const res = await amb.http.get('/dashboard').set(bearer(analista)).expect(200);
      expect(res.body).toMatchObject({
        totalSolicitacoes: 0,
        volumeSolicitadoCentavos: 0,
        volumeAprovadoCentavos: 0,
        taxaAprovacaoBps: null,
        tempoMedioAnaliseMinutos: null,
      });
      expect(res.body.porModalidade).toHaveLength(7);
      expect(res.body.porStatus).toHaveLength(7);
    });
  });

  describe('documentos', () => {
    let id: string;
    let documentoId: string;

    beforeAll(async () => {
      id = (await novaSolicitacao(amb, cliente)).id;
    });

    it('cliente anexa identidade e comprovante de renda', async () => {
      const res = await anexar(cliente, id, PDF, 'holerite maio.pdf').expect(201);
      expect(res.body).toMatchObject({
        nome: 'holerite maio.pdf',
        tipo: 'COMPROVANTE_RENDA',
        contentType: 'application/pdf',
        tamanhoBytes: PDF.length,
        enviadoPorNome: 'Dora Documentos',
      });
      documentoId = res.body.id;
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
      await anexar(cliente, id, png, 'rg.png', 'IDENTIDADE').expect(201);
    });

    it('lista os anexos para a dona e para o analista', async () => {
      for (const sessao of [cliente, analista]) {
        const res = await amb.http.get(`/solicitacoes/${id}/documentos`).set(bearer(sessao)).expect(200);
        expect(res.body.map((d: { tipo: string }) => d.tipo)).toEqual(['COMPROVANTE_RENDA', 'IDENTIDADE']);
      }
    });

    it('baixa o arquivo com o conteúdo original e cabeçalhos seguros', async () => {
      const res = await amb.http.get(`/documentos/${documentoId}`).set(bearer(analista)).buffer(true).expect(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(Buffer.from(res.body).equals(PDF)).toBe(true);
    });

    it('outro cliente não lista nem baixa o anexo', async () => {
      await amb.http.get(`/solicitacoes/${id}/documentos`).set(bearer(outro)).expect(404);
      await amb.http.get(`/documentos/${documentoId}`).set(bearer(outro)).expect(404);
      await amb.http.get(`/documentos/${documentoId}`).expect(401);
    });

    it('o administrador não lista nem baixa comprovantes de clientes', async () => {
      const admin = await entrarAdmin(amb);
      await amb.http.get(`/solicitacoes/${id}/documentos`).set(bearer(admin)).expect(403);
      await amb.http.get(`/documentos/${documentoId}`).set(bearer(admin)).expect(403);
    });

    it('documento inexistente ou id inválido', async () => {
      await amb.http.get('/documentos/665f1c2e8b3e4a0012345678').set(bearer(cliente)).expect(404);
      await amb.http.get('/documentos/xyz').set(bearer(cliente)).expect(400);
    });

    it('recusa formato não aceito mesmo disfarçado de PDF', async () => {
      const res = await anexar(cliente, id, Buffer.from('MZ\x90\x00 executavel'), 'holerite.pdf').expect(400);
      expect(res.body.message).toMatch(/PDF, JPG ou PNG/);
    });

    it('recusa arquivo acima de 5 MB', async () => {
      const grande = Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]);
      await anexar(cliente, id, grande, 'grande.pdf').expect(413);
    });

    it('recusa envio sem arquivo ou com tipo inválido', async () => {
      await amb.http
        .post(`/solicitacoes/${id}/documentos`)
        .set(bearer(cliente))
        .field('tipo', 'IDENTIDADE')
        .expect(400);
      await anexar(cliente, id, PDF, 'x.pdf', 'SELFIE').expect(400);
    });

    it('limpa nomes de arquivo perigosos', async () => {
      const res = await anexar(cliente, id, PDF, '../../etc/<x>.pdf').expect(201);
      expect(res.body.nome).not.toMatch(/[\\/<>]/);
    });

    it('analista não anexa documentos', async () => {
      await anexar(analista, id, PDF, 'x.pdf').expect(403);
    });

    it('solicitação encerrada não aceita novos documentos', async () => {
      const encerrada = (await novaSolicitacao(amb, cliente)).id;
      await amb.http
        .post(`/solicitacoes/${encerrada}/cancelar`)
        .set(bearer(cliente))
        .send({ observacao: 'Desisti' })
        .expect(200);
      await anexar(cliente, encerrada, PDF, 'x.pdf').expect(409);
    });
  });

  describe('dashboard com dados', () => {
    beforeAll(async () => {
      // Já existem: 1 solicitada (com anexos) e 1 cancelada. Acrescenta aprovada, contratada e reprovada.
      const aprovada = (await novaSolicitacao(amb, cliente, { valorCentavos: 2_000_000 })).id;
      await aprovar(amb, analista, aprovada, { valorCentavos: 1_500_000, taxaMensalBps: 200, parcelas: 12 });

      const contratada = (await novaSolicitacao(amb, cliente, { modalidade: 'CONSIGNADO' as never })).id;
      await aprovar(amb, analista, contratada, { valorCentavos: 1_000_000, taxaMensalBps: 150, parcelas: 12 });
      await amb.http.post(`/solicitacoes/${contratada}/aceitar`).set(bearer(cliente)).send({}).expect(200);

      const reprovada = (await novaSolicitacao(amb, cliente, { rendaMensalCentavos: 100_000 })).id;
      await amb.http.post(`/solicitacoes/${reprovada}/iniciar-analise`).set(bearer(analista)).send({}).expect(200);
      await amb.http.patch(`/solicitacoes/${reprovada}/risco`).set(bearer(analista)).send({ nivelRisco: 'ALTO' }).expect(200);
      await amb.http
        .post(`/solicitacoes/${reprovada}/reprovar`)
        .set(bearer(analista))
        .send({ observacao: 'Renda insuficiente' })
        .expect(200);
    });

    it('calcula volumes, taxa de aprovação, tempo médio e distribuições', async () => {
      const res = await amb.http.get('/dashboard').set(bearer(analista)).expect(200);
      expect(res.body).toMatchObject({
        totalSolicitacoes: 5,
        volumeSolicitadoCentavos: 1_000_000 * 4 + 2_000_000,
        solicitacoesAprovadas: 2,
        volumeAprovadoCentavos: 2_500_000,
        solicitacoesReprovadas: 1,
        solicitacoesContratadas: 1,
        volumeContratadoCentavos: 1_000_000,
        taxaAprovacaoBps: 6667, // 2 aprovadas em 3 decididas
        acimaDoLimiteRenda: 2,
      });
      expect(res.body.tempoMedioAnaliseMinutos).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(res.body.tempoMedioAnaliseMinutos)).toBe(true);

      const modalidade = (m: string) => res.body.porModalidade.find((x: { modalidade: string }) => x.modalidade === m);
      expect(modalidade('EMPRESTIMO_PESSOAL')).toMatchObject({ quantidade: 4, volumeSolicitadoCentavos: 5_000_000, aprovadas: 1 });
      expect(modalidade('CONSIGNADO')).toMatchObject({ quantidade: 1, aprovadas: 1, nome: 'Crédito consignado' });
      expect(modalidade('CAPITAL_GIRO')).toMatchObject({ quantidade: 0, volumeSolicitadoCentavos: 0 });

      const status = Object.fromEntries(res.body.porStatus.map((s: { status: string; quantidade: number }) => [s.status, s.quantidade]));
      expect(status).toEqual({
        SOLICITADA: 1,
        EM_ANALISE: 0,
        PENDENTE_DOCUMENTACAO: 0,
        APROVADA: 1,
        REPROVADA: 1,
        CONTRATADA: 1,
        CANCELADA: 1,
      });

      const risco = Object.fromEntries(res.body.porRisco.map((r: { nivelRisco: string | null; quantidade: number }) => [String(r.nivelRisco), r.quantidade]));
      expect(risco).toEqual({ BAIXO: 2, MEDIO: 0, ALTO: 1, null: 2 });
    });

    it('filtra por período', async () => {
      const hoje = hojeEmBrasilia();
      const noPeriodo = await amb.http.get(`/dashboard?dataInicio=${hoje}&dataFim=${hoje}`).set(bearer(analista)).expect(200);
      expect(noPeriodo.body.totalSolicitacoes).toBe(5);
      const fora = await amb.http.get('/dashboard?dataFim=2000-01-01').set(bearer(analista)).expect(200);
      expect(fora.body).toMatchObject({ totalSolicitacoes: 0, taxaAprovacaoBps: null });
      await amb.http.get('/dashboard?dataInicio=ontem').set(bearer(analista)).expect(400);
    });

    it('não expõe dados pessoais e está disponível ao administrador', async () => {
      const admin = await entrarAdmin(amb);
      const res = await amb.http.get('/dashboard').set(bearer(admin)).expect(200);
      const texto = JSON.stringify(res.body);
      expect(texto).not.toContain(cliente.cpf!);
      expect(texto).not.toContain('Dora');
    });

    it('proposta cancelada depois de aprovada continua contando como aprovada', async () => {
      const antes = (await amb.http.get('/dashboard').set(bearer(analista)).expect(200)).body;
      const id = (await novaSolicitacao(amb, cliente)).id;
      await aprovar(amb, analista, id);
      await amb.http.post(`/solicitacoes/${id}/recusar`).set(bearer(cliente)).send({ observacao: 'Taxa alta' }).expect(200);
      const depois = (await amb.http.get('/dashboard').set(bearer(analista)).expect(200)).body;
      expect(depois.solicitacoesAprovadas).toBe(antes.solicitacoesAprovadas + 1);
      expect(depois.solicitacoesContratadas).toBe(antes.solicitacoesContratadas);
    });
  });
});
