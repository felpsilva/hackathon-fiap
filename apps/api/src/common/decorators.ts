import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Papel, UsuarioAutenticado } from './tipos';

export const CHAVE_PUBLICO = 'rotaPublica';
/** Marca a rota como acessível sem autenticação. */
export const Publico = () => SetMetadata(CHAVE_PUBLICO, true);

export const CHAVE_PAPEIS = 'papeisPermitidos';
/** Restringe a rota aos papéis informados. */
export const Papeis = (...papeis: Papel[]) => SetMetadata(CHAVE_PAPEIS, papeis);

/** Injeta o usuário autenticado no parâmetro do handler. */
export const UsuarioAtual = createParamDecorator(
  (_dado: unknown, contexto: ExecutionContext): UsuarioAutenticado => contexto.switchToHttp().getRequest().usuario,
);
