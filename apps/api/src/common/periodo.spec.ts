import { intervaloDeDatas } from './periodo';

describe('intervaloDeDatas', () => {
  it('devolve null sem datas', () => {
    expect(intervaloDeDatas()).toBeNull();
    expect(intervaloDeDatas('', '')).toBeNull();
  });

  it('interpreta o dia no horário de Brasília e inclui o dia final inteiro', () => {
    expect(intervaloDeDatas('2026-12-01', '2026-12-01')).toEqual({
      $gte: new Date('2026-12-01T03:00:00.000Z'),
      $lt: new Date('2026-12-02T03:00:00.000Z'),
    });
  });

  it('uma solicitação criada às 22h de Brasília pertence àquele dia, não ao seguinte', () => {
    const criada = new Date('2026-12-02T01:00:00.000Z'); // 22h do dia 01 em Brasília
    const dia1 = intervaloDeDatas('2026-12-01', '2026-12-01')!;
    const dia2 = intervaloDeDatas('2026-12-02', '2026-12-02')!;
    expect(criada >= dia1.$gte! && criada < dia1.$lt!).toBe(true);
    expect(criada >= dia2.$gte!).toBe(false);
  });

  it('aceita só início ou só fim', () => {
    expect(intervaloDeDatas('2026-12-01')).toEqual({ $gte: new Date('2026-12-01T03:00:00.000Z') });
    expect(intervaloDeDatas(undefined, '2026-12-01')).toEqual({ $lt: new Date('2026-12-02T03:00:00.000Z') });
  });

  it('respeita data e hora completas quando informadas', () => {
    expect(intervaloDeDatas('2026-12-01T10:00:00.000Z')).toEqual({ $gte: new Date('2026-12-01T10:00:00.000Z') });
  });
});
