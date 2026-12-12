import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Papel } from '../../common/tipos';
import { UsuariosService } from '../usuarios/usuarios.service';

/**
 * Cria o primeiro administrador a partir de ADMIN_EMAIL e ADMIN_PASSWORD
 * quando ainda não existe nenhum. Sem ele ninguém poderia cadastrar analistas.
 */
@Injectable()
export class AdminInicialService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminInicialService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly usuarios: UsuariosService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.garantirAdmin();
  }

  async garantirAdmin(): Promise<boolean> {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const senha = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !senha) {
      return false;
    }
    if ((await this.usuarios.contarPorPapel(Papel.ADMIN)) > 0) {
      return false;
    }
    if (senha.length < 8) {
      this.logger.warn('ADMIN_PASSWORD tem menos de 8 caracteres; administrador inicial não foi criado.');
      return false;
    }
    await this.usuarios.criarFuncionario(
      { nome: this.config.get<string>('ADMIN_NOME') ?? 'Administrador', email, senha },
      Papel.ADMIN,
    );
    this.logger.log('Administrador inicial criado.');
    return true;
  }
}
