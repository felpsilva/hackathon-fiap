import {
  Ator,
  ehEstadoFinal,
  ErroTransicao,
  ESTADOS_FINAIS,
  StatusSolicitacao as S,
  TRANSICOES,
  transicoesPossiveis,
  validarTransicao,
} from './maquina-estados';

const erro = (fn: () => unknown): ErroTransicao => {
  try {
    fn();
  } catch (e) {
    return e as ErroTransicao;
  }
  throw new Error('deveria ter lançado');
};

describe('Máquina de estados da solicitação', () => {
  it.each([
    [S.SOLICITADA, S.EM_ANALISE, Ator.ANALISTA, undefined],
    [S.EM_ANALISE, S.PENDENTE_DOCUMENTACAO, Ator.ANALISTA, 'Enviar holerite'],
    [S.PENDENTE_DOCUMENTACAO, S.EM_ANALISE, Ator.CLIENTE, undefined],
    [S.EM_ANALISE, S.APROVADA, Ator.ANALISTA, undefined],
    [S.EM_ANALISE, S.REPROVADA, Ator.ANALISTA, 'Score insuficiente'],
    [S.APROVADA, S.CONTRATADA, Ator.CLIENTE, undefined],
    [S.APROVADA, S.CANCELADA, Ator.CLIENTE, 'Não quero mais'],
    [S.APROVADA, S.CANCELADA, Ator.SISTEMA, 'Proposta expirada'],
    [S.SOLICITADA, S.CANCELADA, Ator.CLIENTE, 'Desisti'],
    [S.EM_ANALISE, S.CANCELADA, Ator.CLIENTE, 'Desisti'],
    [S.PENDENTE_DOCUMENTACAO, S.CANCELADA, Ator.CLIENTE, 'Desisti'],
  ])('permite %s → %s por %s', (de, para, ator, observacao) => {
    expect(validarTransicao(de, para, ator, observacao)).toMatchObject({ de, para });
  });

  it.each([
    [S.SOLICITADA, S.APROVADA],
    [S.SOLICITADA, S.REPROVADA],
    [S.SOLICITADA, S.CONTRATADA],
    [S.PENDENTE_DOCUMENTACAO, S.APROVADA],
    [S.APROVADA, S.EM_ANALISE],
    [S.APROVADA, S.REPROVADA],
    [S.EM_ANALISE, S.CONTRATADA],
    [S.EM_ANALISE, S.SOLICITADA],
  ])('recusa %s → %s, que não existe no fluxo', (de, para) => {
    expect(erro(() => validarTransicao(de, para, Ator.ANALISTA, 'obs')).motivo).toBe('TRANSICAO_INEXISTENTE');
  });

  it('nenhuma transição parte de um estado final', () => {
    for (const final of ESTADOS_FINAIS) {
      expect(TRANSICOES.filter((t) => t.de === final)).toHaveLength(0);
      for (const para of Object.values(S)) {
        for (const ator of Object.values(Ator)) {
          expect(() => validarTransicao(final, para, ator, 'obs')).toThrow(ErroTransicao);
        }
      }
    }
  });

  it('cliente não pode aprovar, reprovar nem iniciar análise', () => {
    expect(erro(() => validarTransicao(S.SOLICITADA, S.EM_ANALISE, Ator.CLIENTE)).motivo).toBe('ATOR_NAO_AUTORIZADO');
    expect(erro(() => validarTransicao(S.EM_ANALISE, S.APROVADA, Ator.CLIENTE)).motivo).toBe('ATOR_NAO_AUTORIZADO');
    expect(erro(() => validarTransicao(S.EM_ANALISE, S.REPROVADA, Ator.CLIENTE, 'x')).motivo).toBe(
      'ATOR_NAO_AUTORIZADO',
    );
  });

  it('analista não pode contratar nem cancelar em nome do cliente', () => {
    expect(erro(() => validarTransicao(S.APROVADA, S.CONTRATADA, Ator.ANALISTA)).motivo).toBe('ATOR_NAO_AUTORIZADO');
    expect(erro(() => validarTransicao(S.SOLICITADA, S.CANCELADA, Ator.ANALISTA, 'x')).motivo).toBe(
      'ATOR_NAO_AUTORIZADO',
    );
  });

  it('o sistema só pode cancelar proposta aprovada', () => {
    expect(transicoesPossiveis(S.APROVADA, Ator.SISTEMA)).toEqual([S.CANCELADA]);
    for (const de of [S.SOLICITADA, S.EM_ANALISE, S.PENDENTE_DOCUMENTACAO]) {
      expect(transicoesPossiveis(de, Ator.SISTEMA)).toEqual([]);
    }
  });

  it.each([
    [S.EM_ANALISE, S.REPROVADA, Ator.ANALISTA],
    [S.SOLICITADA, S.CANCELADA, Ator.CLIENTE],
    [S.APROVADA, S.CANCELADA, Ator.CLIENTE],
    [S.EM_ANALISE, S.PENDENTE_DOCUMENTACAO, Ator.ANALISTA],
  ])('exige observação em %s → %s', (de, para, ator) => {
    for (const observacao of [undefined, null, '', '   ']) {
      expect(erro(() => validarTransicao(de, para, ator, observacao)).motivo).toBe('OBSERVACAO_OBRIGATORIA');
    }
  });

  it('toda reprovação e todo cancelamento exigem observação', () => {
    const criticas = TRANSICOES.filter((t) => t.para === S.REPROVADA || t.para === S.CANCELADA);
    expect(criticas.length).toBeGreaterThan(0);
    expect(criticas.every((t) => t.observacaoObrigatoria)).toBe(true);
  });

  it('identifica estados finais', () => {
    expect(ehEstadoFinal(S.CONTRATADA)).toBe(true);
    expect(ehEstadoFinal(S.REPROVADA)).toBe(true);
    expect(ehEstadoFinal(S.CANCELADA)).toBe(true);
    expect(ehEstadoFinal(S.APROVADA)).toBe(false);
    expect(ehEstadoFinal(S.SOLICITADA)).toBe(false);
  });

  it('lista as transições possíveis por ator', () => {
    expect(transicoesPossiveis(S.EM_ANALISE, Ator.ANALISTA)).toEqual([S.PENDENTE_DOCUMENTACAO, S.APROVADA, S.REPROVADA]);
    expect(transicoesPossiveis(S.APROVADA, Ator.CLIENTE)).toEqual([S.CONTRATADA, S.CANCELADA]);
  });
});
