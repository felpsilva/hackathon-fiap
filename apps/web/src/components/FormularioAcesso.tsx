'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '@/lib/api';
import { cpfValido, mascaraCpfDigitado } from '@/lib/formato';
import { destinoSeguro } from '@/lib/rotas';
import { useSessao } from '@/lib/sessao';
import { Alerta } from './Basicos';

/** Formulário de login e de cadastro de cliente. */
export function FormularioAcesso({ modo }: { modo: 'entrar' | 'cadastro' }) {
  const { entrar, cadastrar } = useSessao();
  const router = useRouter();
  const parametros = useSearchParams();
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const cadastro = modo === 'cadastro';

  const validar = (): string | null => {
    if (!cadastro) {
      return null;
    }
    if (nome.trim().length < 3) return 'Informe seu nome completo.';
    if (!cpfValido(cpf)) return 'CPF inválido. Confira os números digitados.';
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
      return 'A senha deve ter pelo menos 8 caracteres, com letras e números.';
    }
    return null;
  };

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    const problema = validar();
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const usuario = cadastro
        ? await cadastrar({ nome: nome.trim(), cpf, email: email.trim(), senha })
        : await entrar(email.trim(), senha);
      router.push(destinoSeguro(parametros.get('destino'), usuario.papel));
      router.refresh();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setEnviando(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold">{cadastro ? 'Criar conta' : 'Entrar'}</h1>
      <p className="mt-1 text-sm text-tinta-suave">
        {cadastro ? 'Leva um minuto. Depois é só solicitar seu crédito.' : 'Acesse para acompanhar suas solicitações.'}
      </p>
      <form onSubmit={enviar} className="cartao mt-5 space-y-4" noValidate>
        {erro && <Alerta>{erro}</Alerta>}
        {cadastro && (
          <>
            <div>
              <label htmlFor="nome" className="rotulo">
                Nome completo
              </label>
              <input id="nome" className="campo" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="cpf" className="rotulo">
                CPF
              </label>
              <input
                id="cpf"
                className="campo numero"
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(mascaraCpfDigitado(e.target.value))}
                required
              />
            </div>
          </>
        )}
        <div>
          <label htmlFor="email" className="rotulo">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            className="campo"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="senha" className="rotulo">
            Senha
          </label>
          <input
            id="senha"
            type="password"
            className="campo"
            autoComplete={cadastro ? 'new-password' : 'current-password'}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            aria-describedby={cadastro ? 'ajuda-senha' : undefined}
          />
          {cadastro && (
            <p id="ajuda-senha" className="mt-1 text-xs text-tinta-fraca">
              Pelo menos 8 caracteres, com letras e números.
            </p>
          )}
        </div>
        <button type="submit" className="botao botao-primario w-full" disabled={enviando}>
          {enviando ? 'Enviando…' : cadastro ? 'Criar conta' : 'Entrar'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-tinta-suave">
        {cadastro ? 'Já tem conta? ' : 'Ainda não tem conta? '}
        <Link href={cadastro ? '/entrar' : '/cadastro'} className="font-medium text-marca hover:underline">
          {cadastro ? 'Entrar' : 'Criar conta'}
        </Link>
      </p>
    </div>
  );
}
