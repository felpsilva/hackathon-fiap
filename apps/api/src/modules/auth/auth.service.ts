import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Papel } from '../../common/tipos';
import { UsuarioDocument } from '../usuarios/usuario.schema';
import { UsuariosService } from '../usuarios/usuarios.service';
import { CadastroDto, LoginDto } from './auth.dto';

export interface PerfilUsuario {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  /** CPF completo: o perfil só é entregue ao próprio titular. */
  cpf: string | null;
}

export interface Sessao {
  accessToken: string;
  usuario: PerfilUsuario;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly jwt: JwtService,
  ) {}

  async cadastrar(dto: CadastroDto): Promise<Sessao> {
    const usuario = await this.usuarios.criarCliente(dto);
    return this.abrirSessao(usuario);
  }

  async entrar(dto: LoginDto): Promise<Sessao> {
    const usuario = await this.usuarios.buscarPorEmail(dto.email);
    // Mesma mensagem para e-mail inexistente, senha errada e conta inativa.
    if (!usuario || !usuario.ativo || !(await this.usuarios.conferirSenha(usuario, dto.senha))) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }
    return this.abrirSessao(usuario);
  }

  async perfil(id: string): Promise<PerfilUsuario> {
    const usuario = await this.usuarios.buscarPorId(id);
    if (!usuario) {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }
    return this.montarPerfil(usuario);
  }

  private async abrirSessao(usuario: UsuarioDocument): Promise<Sessao> {
    const accessToken = await this.jwt.signAsync({ sub: usuario.id, papel: usuario.papel });
    return { accessToken, usuario: this.montarPerfil(usuario) };
  }

  private montarPerfil(usuario: UsuarioDocument): PerfilUsuario {
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel,
      cpf: this.usuarios.cpfCompleto(usuario),
    };
  }
}
