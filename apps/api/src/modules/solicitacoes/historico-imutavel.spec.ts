import { violaHistorico } from './historico-imutavel';

const entrada = { statusAnterior: 'SOLICITADA', novoStatus: 'EM_ANALISE', dataHora: new Date(), usuarioNome: 'Ana' };

describe('violaHistorico', () => {
  it('permite incluir uma entrada com $push simples', () => {
    expect(violaHistorico({ $set: { status: 'EM_ANALISE' }, $push: { historico: entrada } })).toBe(false);
  });

  it('permite updates que não tocam o histórico', () => {
    expect(violaHistorico({ $set: { nivelRisco: 'ALTO' } })).toBe(false);
    expect(violaHistorico({ $set: { 'proposta.expiraEm': new Date() } })).toBe(false);
    expect(violaHistorico({ nivelRisco: 'ALTO' })).toBe(false);
    expect(violaHistorico({ $currentDate: { atualizadoEm: true } })).toBe(false);
  });

  it.each([
    ['substituir o array', { $set: { historico: [] } }],
    ['editar uma entrada', { $set: { 'historico.0.observacao': 'editada' } }],
    ['editar com operador posicional', { $set: { 'historico.$.novoStatus': 'APROVADA' } }],
    ['remover com $pull', { $pull: { historico: { novoStatus: 'REPROVADA' } } }],
    ['remover com $pop', { $pop: { historico: 1 } }],
    ['apagar o campo', { $unset: { historico: '' } }],
    ['atribuição direta', { historico: [] }],
    ['atribuição direta em caminho', { 'historico.0.observacao': 'x' }],
    ['$push com $each', { $push: { historico: { $each: [entrada], $slice: -1 } } }],
    ['$push com $position', { $push: { historico: { $each: [entrada], $position: 0 } } }],
    ['$push em subcaminho', { $push: { 'historico.0.itens': entrada } }],
    ['$addToSet', { $addToSet: { historico: entrada } }],
    ['$push de array', { $push: { historico: [entrada] } }],
    ['pipeline de atualização', [{ $set: { historico: [] } }]],
  ])('bloqueia %s', (_caso, update) => {
    expect(violaHistorico(update)).toBe(true);
  });

  it('ignora valores que não são updates', () => {
    expect(violaHistorico(null)).toBe(false);
    expect(violaHistorico(undefined)).toBe(false);
    expect(violaHistorico('texto')).toBe(false);
    expect(violaHistorico({ $set: null })).toBe(false);
  });
});
