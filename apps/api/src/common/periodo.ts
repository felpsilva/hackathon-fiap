/**
 * Filtros de data chegam como dia de calendário (AAAA-MM-DD) e são
 * interpretados no horário de Brasília (UTC−3, sem horário de verão), que é o
 * fuso mostrado na interface.
 */
const FUSO = '-03:00';
const DIA_MS = 24 * 60 * 60 * 1000;
const SO_DATA = /^\d{4}-\d{2}-\d{2}$/;

const inicioDoDia = (data: string): Date => new Date(SO_DATA.test(data) ? `${data}T00:00:00.000${FUSO}` : data);

/** Monta o intervalo [início do dia inicial, fim do dia final]. `dataFim` é inclusiva. */
export function intervaloDeDatas(dataInicio?: string, dataFim?: string): { $gte?: Date; $lt?: Date } | null {
  if (!dataInicio && !dataFim) {
    return null;
  }
  return {
    ...(dataInicio ? { $gte: inicioDoDia(dataInicio) } : {}),
    ...(dataFim ? { $lt: new Date(inicioDoDia(dataFim).getTime() + DIA_MS) } : {}),
  };
}
