/** Cliente HTTP da API. Todas as chamadas passam pelo proxy /api do Next (mesma origem). */
export class ErroApi extends Error {
  constructor(
    public readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroApi';
  }
}

const MENSAGENS_PADRAO: Record<number, string> = {
  401: 'Sua sessão expirou. Entre novamente.',
  403: 'Seu perfil não tem permissão para esta operação.',
  404: 'Não encontramos o que você procura.',
  413: 'O arquivo deve ter no máximo 5 MB.',
  429: 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.',
};

export function extrairMensagem(status: number, corpo: unknown): string {
  const mensagem = (corpo as { message?: unknown } | null)?.message;
  if (Array.isArray(mensagem) && mensagem.length > 0) {
    return mensagem.join(' ');
  }
  if (typeof mensagem === 'string' && mensagem.trim() && !/^(Unauthorized|Forbidden|Not Found)/i.test(mensagem)) {
    return mensagem;
  }
  return MENSAGENS_PADRAO[status] ?? 'Não foi possível concluir a operação. Tente de novo.';
}

async function requisitar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const formulario = typeof FormData !== 'undefined' && corpo instanceof FormData;
  let resposta: Response;
  try {
    resposta = await fetch(`/api${caminho}`, {
      method: metodo,
      credentials: 'same-origin',
      headers: corpo !== undefined && !formulario ? { 'Content-Type': 'application/json' } : undefined,
      body: corpo === undefined ? undefined : formulario ? (corpo as FormData) : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi(0, 'Sem conexão com o servidor. Verifique sua internet e tente de novo.');
  }
  if (resposta.status === 204) {
    return undefined as T;
  }
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    throw new ErroApi(resposta.status, extrairMensagem(resposta.status, dados));
  }
  return dados as T;
}

export const api = {
  get: <T>(caminho: string) => requisitar<T>('GET', caminho),
  post: <T>(caminho: string, corpo: unknown = {}) => requisitar<T>('POST', caminho, corpo),
  patch: <T>(caminho: string, corpo: unknown) => requisitar<T>('PATCH', caminho, corpo),
  enviar: <T>(caminho: string, formulario: FormData) => requisitar<T>('POST', caminho, formulario),
};

/** Monta a query string ignorando filtros vazios. */
export function montarConsulta(filtros: Record<string, string | number | boolean | null | undefined>): string {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== null && valor !== '') {
      parametros.set(chave, String(valor));
    }
  }
  const texto = parametros.toString();
  return texto ? `?${texto}` : '';
}

export const mensagemDeErro = (erro: unknown): string =>
  erro instanceof ErroApi ? erro.message : 'Não foi possível concluir a operação. Tente de novo.';
