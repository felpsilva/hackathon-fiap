import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import { Publico, UsuarioAtual } from '../../common/decorators';
import { NOME_COOKIE, UsuarioAutenticado } from '../../common/tipos';
import { CadastroDto, LoginDto } from './auth.dto';
import { AuthService, Sessao } from './auth.service';

/** Limite de tentativas por minuto nas rotas de autenticação (proteção contra força bruta). */
const limiteAuth = () => Number(process.env.LIMITE_AUTH_POR_MINUTO ?? 10);
const DURACAO_COOKIE_MS = 8 * 60 * 60 * 1000;

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  private opcoesCookie(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'strict',
      secure: this.config.get<string>('COOKIE_SECURE') === 'true',
      path: '/',
    };
  }

  private responder(res: Response, sessao: Sessao): Sessao {
    res.cookie(NOME_COOKIE, sessao.accessToken, { ...this.opcoesCookie(), maxAge: DURACAO_COOKIE_MS });
    return sessao;
  }

  @Post('register')
  @Publico()
  @Throttle({ default: { limit: limiteAuth, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cria uma conta de cliente e inicia a sessão' })
  @ApiResponse({ status: 201, description: 'Conta criada' })
  @ApiResponse({ status: 400, description: 'Dados inválidos ou CPF com dígitos verificadores incorretos' })
  @ApiResponse({ status: 409, description: 'CPF ou e-mail já cadastrado' })
  async cadastrar(@Body() dto: CadastroDto, @Res({ passthrough: true }) res: Response): Promise<Sessao> {
    return this.responder(res, await this.auth.cadastrar(dto));
  }

  @Post('login')
  @Publico()
  @HttpCode(200)
  @Throttle({ default: { limit: limiteAuth, ttl: 60_000 } })
  @ApiOperation({ summary: 'Autentica e devolve o token JWT (também gravado em cookie httpOnly)' })
  @ApiResponse({ status: 200, description: 'Sessão iniciada' })
  @ApiResponse({ status: 401, description: 'Credenciais incorretas' })
  async entrar(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<Sessao> {
    return this.responder(res, await this.auth.entrar(dto));
  }

  @Post('logout')
  @Publico()
  @HttpCode(204)
  @ApiOperation({ summary: 'Encerra a sessão removendo o cookie' })
  sair(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(NOME_COOKIE, this.opcoesCookie());
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Dados do usuário autenticado' })
  perfil(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.auth.perfil(usuario.id);
  }
}
