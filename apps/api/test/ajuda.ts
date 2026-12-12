import { INestApplication } from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection, Model } from 'mongoose';
import request from 'supertest';
import { Modalidade } from '../src/domain/modalidades';
import { Solicitacao } from '../src/modules/solicitacoes/solicitacao.schema';

export const ADMIN = { email: 'admin@aprovaai.test', senha: 'Admin1234' };
export const SENHA = 'Senha1234';

export interface Ambiente {
  app: INestApplication;
  http: ReturnType<typeof request>;
  solicitacoes: Model<Solicitacao>;
  conexao: Connection;
  fechar: () => Promise<void>;
}

export async function criarAmbiente(): Promise<Ambiente> {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri('aprova-ai-teste');
  process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';
  process.env.DATA_ENCRYPTION_KEY = 'chave-de-teste-com-mais-de-32-caracteres';
  process.env.ADMIN_EMAIL = ADMIN.email;
  process.env.ADMIN_PASSWORD = ADMIN.senha;
  process.env.LIMITE_AUTH_POR_MINUTO = '100000';
  process.env.LIMITE_REQUISICOES_POR_MINUTO = '100000';

  // Importados depois de definir o ambiente, que é lido na carga dos módulos.
  const { AppModule } = await import('../src/app.module');
  const { configurarApp } = await import('../src/app.setup');

  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = modulo.createNestApplication();
  configurarApp(app);
  await app.init();

  return {
    app,
    http: request(app.getHttpServer()),
    solicitacoes: app.get(getModelToken(Solicitacao.name)),
    conexao: app.get(getConnectionToken()),
    fechar: async () => {
      await app.close();
      await mongo.stop();
    },
  };
}

/** Gera um CPF válido a partir de um número sequencial. */
export function cpfValido(semente: number): string {
  const base = String(100_000_000 + semente).slice(0, 9);
  const digito = (digitos: string): number => {
    const peso = digitos.length + 1;
    const soma = digitos.split('').reduce((total, d, i) => total + Number(d) * (peso - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  const d1 = digito(base);
  const d2 = digito(base + d1);
  return `${base}${d1}${d2}`;
}

let sequencia = 0;

export interface Sessao {
  token: string;
  id: string;
  nome: string;
  email: string;
  cpf?: string;
}

export const bearer = (sessao: Sessao) => ({ Authorization: `Bearer ${sessao.token}` });

export async function novoCliente(amb: Ambiente, nome = 'Cliente Teste'): Promise<Sessao> {
  sequencia += 1;
  const cpf = cpfValido(sequencia);
  const email = `cliente${sequencia}@teste.com`;
  const res = await amb.http.post('/auth/register').send({ nome, cpf, email, senha: SENHA }).expect(201);
  return { token: res.body.accessToken, id: res.body.usuario.id, nome, email, cpf };
}

export async function entrar(amb: Ambiente, email: string, senha: string): Promise<Sessao> {
  const res = await amb.http.post('/auth/login').send({ email, senha }).expect(200);
  return { token: res.body.accessToken, id: res.body.usuario.id, nome: res.body.usuario.nome, email };
}

export const entrarAdmin = (amb: Ambiente) => entrar(amb, ADMIN.email, ADMIN.senha);

export async function novoAnalista(amb: Ambiente, nome = 'Ana Analista'): Promise<Sessao> {
  sequencia += 1;
  const admin = await entrarAdmin(amb);
  const email = `analista${sequencia}@aprovaai.test`;
  await amb.http.post('/admin/analistas').set(bearer(admin)).send({ nome, email, senha: SENHA }).expect(201);
  return entrar(amb, email, SENHA);
}

export const PEDIDO = {
  modalidade: Modalidade.EMPRESTIMO_PESSOAL,
  valorCentavos: 1_000_000,
  parcelas: 12,
  finalidade: 'Reforma da casa',
  rendaMensalCentavos: 500_000,
};

export async function novaSolicitacao(amb: Ambiente, cliente: Sessao, dados: Partial<typeof PEDIDO> = {}) {
  const res = await amb.http
    .post('/solicitacoes')
    .set(bearer(cliente))
    .send({ ...PEDIDO, ...dados })
    .expect(201);
  return res.body;
}

/** Leva uma solicitação recém-criada até APROVADA. */
export async function aprovar(amb: Ambiente, analista: Sessao, id: string, proposta = PROPOSTA) {
  await amb.http.post(`/solicitacoes/${id}/iniciar-analise`).set(bearer(analista)).send({}).expect(200);
  await amb.http.patch(`/solicitacoes/${id}/risco`).set(bearer(analista)).send({ nivelRisco: 'BAIXO' }).expect(200);
  const res = await amb.http.post(`/solicitacoes/${id}/aprovar`).set(bearer(analista)).send(proposta).expect(200);
  return res.body;
}

export const PROPOSTA = { valorCentavos: 800_000, taxaMensalBps: 250, parcelas: 10 };

export const PDF = Buffer.from('%PDF-1.4\n% documento de teste\n');

/** Dia de calendário atual no horário de Brasília (AAAA-MM-DD), como a interface envia nos filtros. */
export const hojeEmBrasilia = (): string => new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
