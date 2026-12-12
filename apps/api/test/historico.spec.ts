import { ExpiracaoJob } from '../src/modules/solicitacoes/expiracao.job';
import { ErroHistoricoImutavel } from '../src/modules/solicitacoes/historico-imutavel';
import { Ambiente, aprovar, bearer, criarAmbiente, novaSolicitacao, novoAnalista, novoCliente, Sessao } from './ajuda';

describe('Histórico imutável e validade da proposta (integração)', () => {
  let amb: Ambiente;
  let cliente: Sessao;
  let analista: Sessao;

  beforeAll(async () => {
    amb = await criarAmbiente();
    cliente = await novoCliente(amb);
    analista = await novoAnalista(amb);
  });
  afterAll(async () => amb.fechar());

  describe('histórico imutável', () => {
    let id: string;
    beforeAll(async () => {
      id = (await novaSolicitacao(amb, cliente)).id;
      await amb.http.post(`/solicitacoes/${id}/iniciar-analise`).set(bearer(analista)).send({}).expect(200);
    });

    const historicoGravado = async () => (await amb.solicitacoes.findById(id).lean())!.historico;

    it('a API não oferece rota para editar ou excluir histórico nem solicitação', async () => {
      const docs = await amb.http.get('/docs-json').expect(200);
      for (const [rota, metodos] of Object.entries<Record<string, unknown>>(docs.body.paths)) {
        if (rota.startsWith('/solicitacoes')) {
          expect(Object.keys(metodos)).not.toContain('delete');
          expect(Object.keys(metodos)).not.toContain('put');
        }
        if (rota.includes('historico')) {
          expect(Object.keys(metodos)).toEqual(['get']);
        }
      }
      await amb.http.delete(`/solicitacoes/${id}`).set(bearer(analista)).expect(404);
      await amb.http.delete(`/solicitacoes/${id}/historico`).set(bearer(analista)).expect(404);
      await amb.http.patch(`/solicitacoes/${id}/historico`).set(bearer(analista)).send({}).expect(404);
    });

    it.each([
      ['editar uma entrada', { $set: { 'historico.0.observacao': 'adulterada' } }],
      ['apagar o histórico', { $set: { historico: [] } }],
      ['remover uma entrada', { $pop: { historico: 1 } }],
      ['remover por filtro', { $pull: { historico: { novoStatus: 'EM_ANALISE' } } }],
    ])('o model recusa %s', async (_caso, update) => {
      const antes = await historicoGravado();
      await expect(amb.solicitacoes.updateOne({ _id: id }, update)).rejects.toThrow(ErroHistoricoImutavel);
      await expect(amb.solicitacoes.findOneAndUpdate({ _id: id }, update)).rejects.toThrow(ErroHistoricoImutavel);
      await expect(amb.solicitacoes.updateMany({}, update)).rejects.toThrow(ErroHistoricoImutavel);
      expect(await historicoGravado()).toEqual(antes);
    });

    it('o model recusa alterar o histórico via save()', async () => {
      const doc = await amb.solicitacoes.findById(id);
      doc!.historico[0].observacao = 'adulterada';
      await expect(doc!.save()).rejects.toThrow(ErroHistoricoImutavel);
      const outro = await amb.solicitacoes.findById(id);
      outro!.historico.pop();
      await expect(outro!.save()).rejects.toThrow(ErroHistoricoImutavel);
      expect(await historicoGravado()).toHaveLength(2);
    });

    it('o model recusa excluir ou substituir a solicitação', async () => {
      await expect(amb.solicitacoes.deleteOne({ _id: id })).rejects.toThrow(ErroHistoricoImutavel);
      await expect(amb.solicitacoes.deleteMany({})).rejects.toThrow(ErroHistoricoImutavel);
      await expect(amb.solicitacoes.findOneAndDelete({ _id: id })).rejects.toThrow(ErroHistoricoImutavel);
      await expect(amb.solicitacoes.findByIdAndDelete(id)).rejects.toThrow(ErroHistoricoImutavel);
      await expect(amb.solicitacoes.replaceOne({ _id: id }, { status: 'APROVADA' })).rejects.toThrow(ErroHistoricoImutavel);
      await expect(amb.solicitacoes.findOneAndReplace({ _id: id }, { status: 'APROVADA' })).rejects.toThrow(
        ErroHistoricoImutavel,
      );
      const doc = await amb.solicitacoes.findById(id);
      await expect(doc!.deleteOne()).rejects.toThrow(ErroHistoricoImutavel);
      expect(await amb.solicitacoes.countDocuments({ _id: id })).toBe(1);
    });

    it('salvar outros campos não mexe no histórico', async () => {
      const doc = await amb.solicitacoes.findById(id);
      doc!.finalidade = 'Finalidade corrigida';
      await doc!.save();
      expect(await historicoGravado()).toHaveLength(2);
    });
  });

  describe('validade de 7 dias da proposta', () => {
    const vencer = (id: string, diasAtras = 1) =>
      amb.solicitacoes.updateOne(
        { _id: id },
        { $set: { 'proposta.expiraEm': new Date(Date.now() - diasAtras * 24 * 60 * 60 * 1000) } },
      );

    it('proposta dentro do prazo continua aprovada', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await aprovar(amb, analista, id);
      const res = await amb.http.get(`/solicitacoes/${id}`).set(bearer(cliente)).expect(200);
      expect(res.body.status).toBe('APROVADA');
    });

    it('proposta vencida não pode ser aceita e é cancelada pelo sistema', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await aprovar(amb, analista, id);
      await vencer(id);

      await amb.http.post(`/solicitacoes/${id}/aceitar`).set(bearer(cliente)).send({}).expect(409);

      const res = await amb.http.get(`/solicitacoes/${id}`).set(bearer(cliente)).expect(200);
      expect(res.body.status).toBe('CANCELADA');
      expect(res.body.contratadaEm).toBeNull();
      expect(res.body.historico.at(-1)).toMatchObject({
        statusAnterior: 'APROVADA',
        novoStatus: 'CANCELADA',
        ator: 'SISTEMA',
        usuarioId: null,
        usuarioNome: 'Sistema',
        observacao: 'Proposta expirada: não foi aceita em 7 dias.',
      });
    });

    it('a simples leitura já aplica a expiração', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await aprovar(amb, analista, id);
      await vencer(id);
      const lista = await amb.http.get('/solicitacoes/minhas').set(bearer(cliente)).expect(200);
      expect(lista.body.find((s: { id: string }) => s.id === id).status).toBe('CANCELADA');
    });

    it('o job agendado cancela as vencidas, uma única vez, e poupa as demais', async () => {
      const vencida = (await novaSolicitacao(amb, cliente)).id;
      const valida = (await novaSolicitacao(amb, cliente)).id;
      const emAnalise = (await novaSolicitacao(amb, cliente)).id;
      await aprovar(amb, analista, vencida);
      await aprovar(amb, analista, valida);
      await amb.http.post(`/solicitacoes/${emAnalise}/iniciar-analise`).set(bearer(analista)).send({}).expect(200);
      await vencer(vencida, 3);

      const job = amb.app.get(ExpiracaoJob);
      expect(await job.executar()).toBe(1);
      expect(await job.executar()).toBe(0);

      const status = async (id: string) => (await amb.solicitacoes.findById(id).lean())!.status;
      expect(await status(vencida)).toBe('CANCELADA');
      expect(await status(valida)).toBe('APROVADA');
      expect(await status(emAnalise)).toBe('EM_ANALISE');
      const historico = (await amb.solicitacoes.findById(vencida).lean())!.historico;
      expect(historico.filter((e) => e.novoStatus === 'CANCELADA')).toHaveLength(1);
    });

    it('proposta já contratada não expira depois', async () => {
      const { id } = await novaSolicitacao(amb, cliente);
      await aprovar(amb, analista, id);
      await amb.http.post(`/solicitacoes/${id}/aceitar`).set(bearer(cliente)).send({}).expect(200);
      await vencer(id);
      const res = await amb.http.get(`/solicitacoes/${id}`).set(bearer(cliente)).expect(200);
      expect(res.body.status).toBe('CONTRATADA');
    });
  });
});
