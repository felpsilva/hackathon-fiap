'use client';

import { useState, type FormEvent } from 'react';
import { api, mensagemDeErro } from '@/lib/api';
import { formatarData } from '@/lib/formato';
import type { Analista } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { Alerta, Carregando } from './Basicos';

export function GestaoAnalistas() {
  const { dados, erro, carregando, recarregar } = useDados<Analista[]>('/admin/analistas');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const criar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (nome.trim().length < 3) return setErroForm('Informe o nome do analista.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErroForm('Informe um e-mail válido.');
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
      return setErroForm('A senha deve ter pelo menos 8 caracteres, com letras e números.');
    }
    setErroForm(null);
    setAviso(null);
    setEnviando(true);
    try {
      await api.post('/admin/analistas', { nome: nome.trim(), email: email.trim(), senha });
      setAviso(`Analista ${nome.trim()} cadastrado.`);
      setNome('');
      setEmail('');
      setSenha('');
      recarregar();
    } catch (falha) {
      setErroForm(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  const alternar = async (analista: Analista) => {
    setAviso(null);
    setErroForm(null);
    try {
      await api.patch(`/admin/analistas/${analista.id}`, { ativo: !analista.ativo });
      setAviso(`${analista.nome} foi ${analista.ativo ? 'desativado' : 'reativado'}.`);
      recarregar();
    } catch (falha) {
      setErroForm(mensagemDeErro(falha));
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Analistas de crédito</h1>

      <form onSubmit={criar} noValidate className="cartao" aria-labelledby="titulo-novo-analista">
        <h2 id="titulo-novo-analista" className="titulo-secao">
          Cadastrar analista
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="a-nome" className="rotulo">
              Nome
            </label>
            <input id="a-nome" className="campo" value={nome} onChange={(e) => setNome(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="a-email" className="rotulo">
              E-mail
            </label>
            <input id="a-email" type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="a-senha" className="rotulo">
              Senha inicial
            </label>
            <input
              id="a-senha"
              type="password"
              autoComplete="new-password"
              className="campo"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="mt-3 space-y-3">
          {erroForm && <Alerta>{erroForm}</Alerta>}
          {aviso && <Alerta tipo="sucesso">{aviso}</Alerta>}
          <button type="submit" className="botao botao-primario" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Cadastrar analista'}
          </button>
        </div>
      </form>

      {erro && <Alerta>{erro}</Alerta>}
      {carregando && !dados && <Carregando />}
      {dados && dados.length === 0 && <p className="text-sm text-tinta-suave">Nenhum analista cadastrado ainda.</p>}
      {dados && dados.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-borda bg-fundo text-xs tracking-wide text-tinta-fraca uppercase">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Nome</th>
                <th scope="col" className="px-4 py-2 font-medium">E-mail</th>
                <th scope="col" className="px-4 py-2 font-medium">Desde</th>
                <th scope="col" className="px-4 py-2 font-medium">Situação</th>
                <th scope="col" className="px-4 py-2 font-medium">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda">
              {dados.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2 font-medium">{a.nome}</td>
                  <td className="px-4 py-2">{a.email}</td>
                  <td className="numero px-4 py-2">{formatarData(a.criadoEm)}</td>
                  <td className="px-4 py-2">{a.ativo ? 'Ativo' : 'Inativo'}</td>
                  <td className="px-4 py-2 text-right">
                    <button type="button" className={a.ativo ? 'botao botao-perigo' : 'botao'} onClick={() => alternar(a)}>
                      {a.ativo ? 'Desativar' : 'Reativar'}
                      <span className="sr-only"> {a.nome}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
