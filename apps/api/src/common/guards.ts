import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UsuariosService } from '../modules/usuarios/usuarios.service';
import { CHAVE_PAPEIS, CHAVE_PUBLICO } from './decorators';
import { NOME_COOKIE, Papel, UsuarioAutenticado } from './tipos';

export function extrairToken(req: Pick<Request, 'headers'> & { cookies?: Record<string, string> }): string | null {
  const cabecalho = req.headers?.authorization;
  if (typeof cabecalho === 'string' && cabecalho.startsWith('Bearer ')) {
    return cabecalho.slice(7).trim() || null;
  }
  return req.cookies?.[NOME_COOKIE] || null;
}

/**
 * Autenticação global por JWT (cabeçalho Bearer ou cookie httpOnly).
 * A cada requisição o usuário é recarregado do banco, então uma conta
 * desativada perde o acesso imediatamente, mesmo com token ainda válido.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly usuarios: UsuariosService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publico = this.reflector.getAllAndOverride<boolean>(CHAVE_PUBLICO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publico) {
      return true;
    }
    const req = contexto.switchToHttp().getRequest();
    const token = extrairToken(req);
    if (!token) {
      throw new UnauthorizedException('Autenticação necessária.');
    }
    let sub: string;
    try {
      ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token));
    } catch {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }
    const usuario = await this.usuarios.buscarPorId(sub);
    if (!usuario || !usuario.ativo) {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }
    const autenticado: UsuarioAutenticado = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel,
    };
    req.usuario = autenticado;
    return true;
  }
}

/** Autorização por papel, aplicada depois do JwtAuthGuard. */
@Injectable()
export class PapeisGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const papeis = this.reflector.getAllAndOverride<Papel[] | undefined>(CHAVE_PAPEIS, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!papeis || papeis.length === 0) {
      return true;
    }
    const usuario: UsuarioAutenticado | undefined = contexto.switchToHttp().getRequest().usuario;
    if (!usuario || !papeis.includes(usuario.papel)) {
      throw new ForbiddenException('Seu perfil não tem permissão para esta operação.');
    }
    return true;
  }
}
