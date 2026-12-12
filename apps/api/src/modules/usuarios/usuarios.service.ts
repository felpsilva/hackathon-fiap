import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { isValidObjectId, Model } from 'mongoose';
import { CriptoService } from '../../common/cripto.service';
import { Papel } from '../../common/tipos';
import { formatarCpf, normalizarCpf, validarCpf } from '../../domain/cpf';
import { mascararCpf } from '../../domain/mascara';
import { Usuario, UsuarioDocument } from './usuario.schema';

const CUSTO_BCRYPT = 10;

export interface NovoCliente {
  nome: string;
  email: string;
  cpf: string;
  senha: string;
}

export interface NovoFuncionario {
  nome: string;
  email: string;
  senha: string;
}

@Injectable()
export class UsuariosService {
  constructor(
    @InjectModel(Usuario.name) private readonly usuarios: Model<Usuario>,
    private readonly cripto: CriptoService,
  ) {}

  async criarCliente(dados: NovoCliente): Promise<UsuarioDocument> {
    if (!validarCpf(dados.cpf)) {
      throw new BadRequestException('CPF inválido.');
    }
    const cpf = normalizarCpf(dados.cpf);
    const cpfHash = this.cripto.hash(cpf);
    if (await this.usuarios.exists({ cpfHash })) {
      throw new ConflictException('Já existe uma conta com este CPF.');
    }
    await this.garantirEmailLivre(dados.email);
    return this.salvar({
      nome: dados.nome,
      email: dados.email,
      senhaHash: await bcrypt.hash(dados.senha, CUSTO_BCRYPT),
      papel: Papel.CLIENTE,
      cpfCifrado: this.cripto.cifrar(cpf),
      cpfHash,
    });
  }

  async criarFuncionario(dados: NovoFuncionario, papel: Papel.ANALISTA | Papel.ADMIN): Promise<UsuarioDocument> {
    await this.garantirEmailLivre(dados.email);
    return this.salvar({
      nome: dados.nome,
      email: dados.email,
      senhaHash: await bcrypt.hash(dados.senha, CUSTO_BCRYPT),
      papel,
    });
  }

  private async garantirEmailLivre(email: string): Promise<void> {
    if (await this.usuarios.exists({ email: email.toLowerCase().trim() })) {
      throw new ConflictException('Já existe uma conta com este e-mail.');
    }
  }

  private async salvar(dados: Partial<Usuario>): Promise<UsuarioDocument> {
    try {
      return await this.usuarios.create(dados);
    } catch (erro) {
      // Corrida entre a checagem e a gravação: o índice único é a garantia final.
      if ((erro as { code?: number }).code === 11000) {
        throw new ConflictException('Já existe uma conta com este e-mail ou CPF.');
      }
      throw erro;
    }
  }

  buscarPorEmail(email: string): Promise<UsuarioDocument | null> {
    return this.usuarios.findOne({ email: (email ?? '').toLowerCase().trim() }).exec();
  }

  buscarPorId(id: string): Promise<UsuarioDocument | null> {
    if (!isValidObjectId(id)) {
      return Promise.resolve(null);
    }
    return this.usuarios.findById(id).exec();
  }

  async conferirSenha(usuario: UsuarioDocument, senha: string): Promise<boolean> {
    return bcrypt.compare(senha, usuario.senhaHash);
  }

  listarAnalistas(apenasAtivos = false): Promise<UsuarioDocument[]> {
    const filtro = apenasAtivos ? { papel: Papel.ANALISTA, ativo: true } : { papel: Papel.ANALISTA };
    return this.usuarios.find(filtro).sort({ nome: 1 }).exec();
  }

  async buscarAnalistaAtivo(id: string): Promise<UsuarioDocument> {
    const analista = await this.buscarPorId(id);
    if (!analista || analista.papel !== Papel.ANALISTA || !analista.ativo) {
      throw new NotFoundException('Analista não encontrado ou inativo.');
    }
    return analista;
  }

  async definirAtivo(id: string, ativo: boolean): Promise<UsuarioDocument> {
    const analista = await this.buscarPorId(id);
    if (!analista || analista.papel !== Papel.ANALISTA) {
      throw new NotFoundException('Analista não encontrado.');
    }
    analista.ativo = ativo;
    return analista.save();
  }

  contarPorPapel(papel: Papel): Promise<number> {
    return this.usuarios.countDocuments({ papel }).exec();
  }

  /** CPF completo e formatado: só deve ser entregue ao próprio titular. */
  cpfCompleto(usuario: Pick<Usuario, 'cpfCifrado'>): string | null {
    return usuario.cpfCifrado ? formatarCpf(this.cripto.decifrar(usuario.cpfCifrado)) : null;
  }

  /** CPF mascarado (***.456.789-**) para quem não é o titular. */
  cpfMascarado(usuario: Pick<Usuario, 'cpfCifrado'>): string | null {
    return usuario.cpfCifrado ? mascararCpf(this.cripto.decifrar(usuario.cpfCifrado)) : null;
  }
}
