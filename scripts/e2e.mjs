// Roteiro de ponta a ponta contra um ambiente em execução, passando pelo proxy
// do frontend como o navegador faz. Cria dados de teste: use só em ambiente
// local ou de demonstração.
//   node scripts/e2e.mjs .env [http://localhost:3000] [http://localhost:3001]
import { readFileSync } from 'node:fs';
const SITE = (process.argv[3] ?? 'http://localhost:3000').replace(/\/$/, '');
const API = (process.argv[4] ?? 'http://localhost:3001').replace(/\/$/, '');
const BASE = `${SITE}/api`;
const env = Object.fromEntries(readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FALHA'} ${msg}`); if (!cond) falhas++; };

class Sessao {
  cookie = '';
  async req(metodo, caminho, corpo, form) {
    const res = await fetch(BASE + caminho, {
      method: metodo,
      headers: { ...(this.cookie ? { cookie: this.cookie } : {}), ...(corpo && !form ? { 'content-type': 'application/json' } : {}) },
      body: form ?? (corpo ? JSON.stringify(corpo) : undefined),
    });
    const sc = res.headers.getSetCookie?.() ?? [];
    if (sc.length) this.cookie = sc[0].split(';')[0];
    this.ultimoSetCookie = sc[0];
    const texto = await res.text();
    let json; try { json = JSON.parse(texto); } catch { json = texto; }
    return { status: res.status, body: json, headers: res.headers };
  }
}
const sufixo = Date.now() % 100000;
const cpf = (n) => { const b = String(100000000 + n).slice(0, 9); const d = (s) => { const p = s.length + 1; const r = (s.split('').reduce((t, c, i) => t + Number(c) * (p - i), 0) * 10) % 11; return r === 10 ? 0 : r; }; const d1 = d(b); return b + d1 + d(b + d1); };

const cliente = new Sessao(), outro = new Sessao(), admin = new Sessao(), analista = new Sessao(), anon = new Sessao();

let r = await anon.req('POST', '/simulacoes', { modalidade: 'EMPRESTIMO_PESSOAL', valorCentavos: 1000000, parcelas: 12, rendaMensalCentavos: 500000 });
ok(r.status === 200 && Number.isInteger(r.body.parcelaCentavos), `simulação pública: parcela ${r.body.parcelaCentavos} centavos, total ${r.body.custoTotalCentavos}`);

r = await cliente.req('POST', '/auth/register', { nome: 'Carla E2E', cpf: cpf(sufixo), email: `carla${sufixo}@e2e.test`, senha: 'Senha1234' });
ok(r.status === 201 && /HttpOnly/.test(cliente.ultimoSetCookie) && /SameSite=Strict/.test(cliente.ultimoSetCookie), 'cadastro de cliente grava cookie httpOnly/SameSite=Strict pelo proxy do frontend');
r = await anon.req('POST', '/auth/register', { nome: 'Dup', cpf: cpf(sufixo), email: `dup${sufixo}@e2e.test`, senha: 'Senha1234' });
ok(r.status === 409, 'CPF duplicado recusado (409)');
r = await anon.req('POST', '/auth/register', { nome: 'Inv', cpf: '12345678900', email: `inv${sufixo}@e2e.test`, senha: 'Senha1234' });
ok(r.status === 400, 'CPF inválido recusado (400)');
await outro.req('POST', '/auth/register', { nome: 'Outro E2E', cpf: cpf(sufixo + 1), email: `outro${sufixo}@e2e.test`, senha: 'Senha1234' });

r = await cliente.req('POST', '/solicitacoes', { modalidade: 'EMPRESTIMO_PESSOAL', valorCentavos: 1000000, parcelas: 12, finalidade: 'Reforma', rendaMensalCentavos: 300000 });
const id = r.body.id;
ok(r.status === 201 && r.body.status === 'SOLICITADA' && r.body.acimaDoLimiteRenda === true, `solicitação criada e sinalizada acima de 30% (${r.body.comprometimentoBps} bps)`);

const pdf = new Blob(['%PDF-1.4 teste'], { type: 'application/pdf' });
for (const tipo of ['IDENTIDADE', 'COMPROVANTE_RENDA']) {
  const f = new FormData(); f.append('tipo', tipo); f.append('arquivo', pdf, `${tipo}.pdf`);
  r = await cliente.req('POST', `/solicitacoes/${id}/documentos`, null, f);
  ok(r.status === 201, `anexo ${tipo} enviado`);
}
const docId = r.body.id;

r = await admin.req('POST', '/auth/login', { email: env.ADMIN_EMAIL, senha: env.ADMIN_PASSWORD });
ok(r.status === 200 && r.body.usuario.papel === 'ADMIN', 'administrador inicial entra');
r = await admin.req('POST', '/admin/analistas', { nome: 'Ana E2E', email: `ana${sufixo}@e2e.test`, senha: 'Senha1234' });
ok(r.status === 201, 'admin cadastra analista');
r = await cliente.req('POST', '/admin/analistas', { nome: 'X Y Z', email: `x${sufixo}@e2e.test`, senha: 'Senha1234' });
ok(r.status === 403, 'cliente não cadastra analista (403)');
r = await analista.req('POST', '/auth/login', { email: `ana${sufixo}@e2e.test`, senha: 'Senha1234' });
ok(r.status === 200, 'analista entra');

r = await outro.req('GET', `/solicitacoes/${id}`); ok(r.status === 404, 'outro cliente não vê a solicitação (404)');
r = await outro.req('GET', `/documentos/${docId}`); ok(r.status === 404, 'outro cliente não baixa o anexo (404)');
r = await anon.req('GET', `/solicitacoes/${id}`); ok(r.status === 401, 'sem login não acessa (401)');
r = await cliente.req('POST', `/solicitacoes/${id}/aprovar`, { valorCentavos: 1, taxaMensalBps: 0, parcelas: 1 }); ok(r.status === 403, 'cliente não aprova (403)');
r = await cliente.req('PATCH', `/solicitacoes/${id}/risco`, { nivelRisco: 'BAIXO' }); ok(r.status === 403, 'cliente não classifica risco (403)');

r = await analista.req('GET', '/solicitacoes?acimaDoLimite=true&limite=100');
const item = r.body.itens.find((s) => s.id === id);
ok(r.status === 200 && item && /^\*\*\*\.\d{3}\.\d{3}-\*\*$/.test(item.cliente.cpf) && item.rendaMensalCentavos === null, `analista vê a fila com CPF mascarado (${item?.cliente.cpf}) e renda em faixa (${item?.rendaMensalFaixa})`);
r = await analista.req('GET', `/documentos/${docId}`); ok(r.status === 200 && String(r.body).startsWith('%PDF'), 'analista baixa o anexo');
r = await analista.req('POST', `/solicitacoes/${id}/iniciar-analise`, {}); ok(r.body.status === 'EM_ANALISE', 'analista inicia a análise');
r = await analista.req('POST', `/solicitacoes/${id}/reprovar`, {}); ok(r.status === 400, 'reprovar sem motivo recusado (400)');
r = await analista.req('POST', `/solicitacoes/${id}/solicitar-documentos`, { observacao: 'Enviar holerite' }); ok(r.body.status === 'PENDENTE_DOCUMENTACAO', 'analista pede documento');
r = await cliente.req('POST', `/solicitacoes/${id}/responder-pendencia`, { observacao: 'Enviado' }); ok(r.body.status === 'EM_ANALISE', 'cliente responde à pendência');
r = await analista.req('PATCH', `/solicitacoes/${id}/risco`, { nivelRisco: 'MEDIO' }); ok(r.body.nivelRisco === 'MEDIO', 'analista classifica o risco');
r = await analista.req('POST', `/solicitacoes/${id}/aprovar`, { valorCentavos: 800000, taxaMensalBps: 250, parcelas: 10 });
ok(r.body.status === 'APROVADA' && r.body.proposta.parcelaCentavos === 91407, `analista aprova: 10x de ${r.body.proposta?.parcelaCentavos} centavos, expira em ${r.body.proposta?.expiraEm}`);
r = await cliente.req('POST', `/solicitacoes/${id}/cancelar`, {}); ok(r.status === 400, 'cancelar sem motivo recusado (400)');
r = await cliente.req('POST', `/solicitacoes/${id}/aceitar`, {}); ok(r.body.status === 'CONTRATADA', 'cliente aceita: CONTRATADA');
r = await cliente.req('GET', `/solicitacoes/${id}/historico`);
ok(r.body.length === 6 && r.body.every((e) => e.dataHora && e.usuarioNome && e.novoStatus), `histórico com 6 entradas: ${r.body.map((e) => e.novoStatus).join(' > ')}`);
r = await cliente.req('GET', `/solicitacoes/${id}`); ok(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(r.body.cliente.cpf) && r.body.nivelRisco === undefined, 'cliente vê o próprio CPF completo e não vê o risco');

r = await admin.req('GET', `/documentos/${docId}`); ok(r.status === 403, 'administrador não baixa comprovantes (403)');
r = await analista.req('GET', '/dashboard');
ok(r.status === 200 && r.body.totalSolicitacoes >= 1 && r.body.taxaAprovacaoBps !== null, `dashboard: ${r.body.totalSolicitacoes} solicitações, aprovação ${r.body.taxaAprovacaoBps} bps, tempo médio ${r.body.tempoMedioAnaliseMinutos} min`);

for (const p of ['/', '/entrar', '/cadastro']) { const res = await fetch(SITE + p); ok(res.status === 200, `página ${p} responde 200`); }
let res = await fetch(`${SITE}/cliente`, { redirect: 'manual' }); ok(res.status === 307 && res.headers.get('location').includes('/entrar?destino=%2Fcliente'), 'visitante em /cliente é levado ao login');
res = await fetch(`${SITE}/analista`, { redirect: 'manual', headers: { cookie: cliente.cookie } }); ok(res.status === 307 && res.headers.get('location').endsWith('/cliente'), 'cliente em /analista volta para /cliente');
res = await fetch(`${SITE}/cliente`, { headers: { cookie: cliente.cookie } }); ok(res.status === 200 && (await res.text()).includes('Aprova Aí'), 'cliente logado abre /cliente');
res = await fetch(`${API}/docs`); ok(res.status === 200, 'Swagger em :3001/docs');
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
