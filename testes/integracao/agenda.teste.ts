import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { excluir, listar, salvar } from '@/data/repositorio';
import { cancelarOcorrencia, mover, salvarEvento, salvarOcorrencia, type DadosDoEvento } from '@/modules/agenda/acoes';
import { idDaOcorrencia, paraEvento } from '@/modules/agenda/eventos';
import { itensEntre } from '@/modules/agenda/itens';
import { exportar } from '@/data/exportacao';
import { lerCopia, planejar, restaurar } from '@/modules/copias/copia';
import { gravarPreferencia, lerPreferencias } from '@/modules/configuracoes/preferencias';
import { lerExternos, listarAgendas, sincronizarAgenda } from '@/sync/agenda';
import { ErroAgendaAusente, ErroRede } from '@/sync/erros';
import { criarCliente } from '@/sync/http';
import { sincronizar, type Sessao } from '@/sync/motor';
import { GoogleSimulado } from '../apoio/google-simulado';

/** Google simulado: prova a lógica, não a integração real. */
const SP = 'America/Sao_Paulo';
let google: GoogleSimulado;
let serie = 0;
const dados = (d: Partial<DadosDoEvento>): DadosDoEvento => ({
  titulo: 'Reunião', descricao: '', local: '', tipo: 'compromisso', data: '2027-03-01', dataFim: '2027-03-01', horaInicio: '10:00', horaFim: '11:00',
  fuso: SP, repeticao: [], privado: false, ...d,
});

function aparelho() {
  const banco = new BancoLocal(`agenda-${++serie}`);
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined }, { esperar: () => Promise.resolve() });
  const sessao: Sessao = {};
  return {
    banco, pedir,
    async sinc() {
      await sincronizar(banco, pedir, sessao);
      const r = await sincronizarAgenda(banco, pedir);
      await sincronizar(banco, pedir, sessao);
      return r;
    },
    async evento(id: string) {
      const r = await banco.registros.get(['eventos', id]);
      return r && !r.excluido ? paraEvento(r, SP) : null;
    },
    async dias(de: string, ate: string) {
      const eventos = (await listar(banco, 'eventos')).map((r) => paraEvento(r, SP)).filter((e) => e !== null);
      return itensEntre({ eventos, tarefas: [], externos: [] }, de, ate, SP).map((i) => `${i.data} ${i.inicio ?? '-'} ${i.titulo}`);
    },
  };
}
const novoId = () => crypto.randomUUID();
const noGoogle = (id: string) => id.replaceAll('-', '');
const agenda = () => google.agenda;
const depois = () => new Date(Date.now() + 60_000).toISOString();
const antes = () => new Date(Date.now() - 60_000).toISOString();
const escritas = () => google.pedidos.filter((p) => /^(POST|PATCH|DELETE) \/calendar/.test(p)).length;

beforeEach(() => {
  google = new GoogleSimulado();
  vi.stubGlobal('fetch', google.fetch);
});
afterEach(() => vi.unstubAllGlobals());

describe('descrição com formatação', () => {
  const RICA = '<!--formatado--><p>Levar o <strong>contrato</strong> e o <a href="https://exemplo.com/mapa">mapa</a></p><ul><li><p>caneta</p></li></ul>';
  it('vai ao Google como texto, e uma mudança de horário feita lá não a desfaz', async () => {
    const a = aparelho();
    const id = novoId();
    await salvarEvento(a.banco, id, dados({ descricao: RICA }));
    await a.sinc();
    expect(agenda().ativos()[0]?.description).toBe('Levar o contrato e o mapa (https://exemplo.com/mapa)\n• caneta');
    const antesDe = escritas();
    await a.sinc();
    expect(escritas()).toBe(antesDe);
    agenda().agora = depois;
    agenda().gravar(agenda().propria(), noGoogle(id), { start: { dateTime: '2027-03-01T15:00:00-03:00' }, end: { dateTime: '2027-03-01T16:00:00-03:00' } });
    await a.sinc();
    expect(await a.evento(id)).toMatchObject({ horaInicio: '15:00', descricao: RICA });
    agenda().gravar(agenda().propria(), noGoogle(id), { description: 'Outra' });
    await a.sinc();
    expect(await a.evento(id)).toMatchObject({ descricao: 'Outra' });
  });
});

describe('envio', () => {
  it('cria a agenda uma vez, envia o evento uma vez e não repete nada', async () => {
    const [a, b] = [aparelho(), aparelho()];
    const id = novoId();
    await salvarEvento(a.banco, id, dados({ descricao: '=1+1', local: 'Sala 2' }));
    await a.sinc();
    await b.sinc();
    expect(agenda().agendas.size).toBe(1);
    expect(agenda().ativos()).toMatchObject([
      { id: noGoogle(id), summary: 'Reunião', location: 'Sala 2', start: { dateTime: '2027-03-01T10:00:00-03:00', timeZone: SP }, end: { dateTime: '2027-03-01T11:00:00-03:00' } },
    ]);
    const total = escritas();
    await a.sinc();
    await b.sinc();
    expect(escritas()).toBe(total);
    expect((await listar(b.banco, 'eventos'))).toHaveLength(1);
  });

  it('envia o dia inteiro com o fim exclusivo e troca para horário sem misturar os dois', async () => {
    const a = aparelho();
    const id = novoId();
    await salvarEvento(a.banco, id, dados({ horaInicio: null, horaFim: null, dataFim: '2027-03-02' }));
    await a.sinc();
    expect(agenda().ativos()[0]).toMatchObject({ start: { date: '2027-03-01' }, end: { date: '2027-03-03' } });
    await salvarEvento(a.banco, id, dados({}));
    await a.sinc();
    expect(agenda().ativos()[0]?.start).toEqual({ dateTime: '2027-03-01T10:00:00-03:00', timeZone: SP });
    expect((await a.evento(id))?.horaInicio).toBe('10:00');
  });

  it('não duplica se a resposta do envio se perder', async () => {
    const a = aparelho();
    await a.sinc();
    await salvarEvento(a.banco, novoId(), dados({}));
    google.falha = (m, u) => (m === 'POST' && u.pathname.endsWith('/events') ? { depois: 'rede' } : undefined);
    await expect(a.sinc()).rejects.toBeInstanceOf(ErroRede);
    google.falha = null;
    await a.sinc();
    expect(agenda().ativos()).toHaveLength(1);
    expect(await listar(a.banco, 'eventos')).toHaveLength(1);
  });

  it('usa título genérico em eventos privados, e ele não volta', async () => {
    const a = aparelho();
    const id = novoId();
    await salvarEvento(a.banco, id, dados({ titulo: 'Exame de sangue', descricao: 'jejum', local: 'Clínica', privado: true }));
    await a.sinc();
    expect(JSON.stringify(agenda().ativos())).not.toMatch(/Exame|jejum|Clínica/);
    agenda().agora = depois;
    agenda().gravar(agenda().propria(), noGoogle(id), { summary: 'Outro', start: { dateTime: '2027-03-01T15:00:00-03:00', timeZone: SP }, end: { dateTime: '2027-03-01T16:00:00-03:00', timeZone: SP } });
    await a.sinc();
    expect(await a.evento(id)).toMatchObject({ titulo: 'Exame de sangue', horaInicio: '15:00', horaFim: '16:00', local: 'Clínica' });
  });

  it('separa um evento recusado e segue com os demais', async () => {
    const a = aparelho();
    await a.sinc();
    await salvarEvento(a.banco, novoId(), dados({ titulo: 'A' }));
    await salvarEvento(a.banco, novoId(), dados({ titulo: 'B' }));
    let n = 0;
    google.falha = (m, u) => (m === 'POST' && u.pathname.endsWith('/events') && ++n === 1 ? { antes: { status: 400, corpo: {} } } : undefined);
    expect(await a.sinc()).toEqual({ recusados: 1 });
    expect(agenda().ativos()).toHaveLength(1);
    expect(await a.sinc()).toEqual({ recusados: 0 });
    expect(agenda().ativos()).toHaveLength(2);
  });
});

describe('mudanças feitas no Google', () => {
  it('traz um evento novo para todos os aparelhos, sem duplicar', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.sinc();
    agenda().gravar(agenda().propria(), 'abc123xyz_google', { summary: 'Dentista', start: { dateTime: '2027-03-05T14:00:00-03:00', timeZone: SP }, end: { dateTime: '2027-03-05T15:00:00-03:00', timeZone: SP } });
    await a.sinc();
    await b.sinc();
    await a.sinc();
    for (const x of [a, b]) expect(await x.dias('2027-03-01', '2027-03-31')).toEqual(['2027-03-05 14:00 Dentista']);
    expect(agenda().ativos()).toHaveLength(1);
  });

  it('concilia: campos diferentes se somam e, no mesmo, vale o mais recente', async () => {
    const a = aparelho();
    const id = novoId();
    await salvarEvento(a.banco, id, dados({}));
    await a.sinc();
    agenda().gravar(agenda().propria(), noGoogle(id), { summary: 'Reunião geral' });
    await salvarEvento(a.banco, id, dados({ horaInicio: '16:00', horaFim: '17:00' }));
    await a.sinc();
    expect(await a.evento(id)).toMatchObject({ titulo: 'Reunião geral', horaInicio: '16:00' });
    expect(agenda().ativos()[0]).toMatchObject({ summary: 'Reunião geral', start: { dateTime: '2027-03-01T16:00:00-03:00' } });

    agenda().agora = antes;
    agenda().gravar(agenda().propria(), noGoogle(id), { summary: 'Mudança antiga' });
    await salvarEvento(a.banco, id, dados({ titulo: 'Mudança nova', horaInicio: '16:00', horaFim: '17:00' }));
    await a.sinc();
    expect((await a.evento(id))?.titulo).toBe('Mudança nova');
    expect(agenda().ativos()[0]?.summary).toBe('Mudança nova');
  });

  it('exclui dos dois lados, e uma edição posterior à exclusão não se perde', async () => {
    const a = aparelho();
    const [um, dois, tres] = [novoId(), novoId(), novoId()];
    for (const id of [um, dois, tres]) await salvarEvento(a.banco, id, dados({}));
    await a.sinc();
    agenda().excluir(agenda().propria(), noGoogle(um));
    await excluir(a.banco, 'eventos', dois);
    agenda().agora = antes;
    agenda().excluir(agenda().propria(), noGoogle(tres));
    agenda().agora = () => new Date().toISOString();
    await salvarEvento(a.banco, tres, dados({ titulo: 'Editada depois' }));
    await a.sinc();
    expect(await a.evento(um)).toBeNull();
    expect(agenda().ativos().map((e) => e.summary)).toEqual(['Editada depois']);
    await a.sinc();
    expect(await a.dias('2027-03-01', '2027-03-01')).toEqual(['2027-03-01 10:00 Editada depois']);
  });

  it('relê tudo quando o marcador vence, sem duplicar', async () => {
    const a = aparelho();
    for (let i = 0; i < 5; i++) await salvarEvento(a.banco, novoId(), dados({ titulo: `E${i}` }));
    await a.sinc();
    agenda().tokensAntigos = true;
    await a.sinc();
    expect(await listar(a.banco, 'eventos')).toHaveLength(5);
    expect(agenda().ativos()).toHaveLength(5);
  });

  it('avisa se a agenda sumiu e recria com os mesmos eventos', async () => {
    const a = aparelho();
    await salvarEvento(a.banco, novoId(), dados({}));
    await a.sinc();
    agenda().agendas.clear();
    await expect(a.sinc()).rejects.toBeInstanceOf(ErroAgendaAusente);
    expect(await listar(a.banco, 'eventos')).toHaveLength(1);
    await gravarPreferencia(a.banco, 'google_agenda_id', null);
    await a.sinc();
    expect(agenda().ativos()).toHaveLength(1);
  });
});

describe('séries', () => {
  const semanal = dados({ titulo: 'Aula', repeticao: ['RRULE:FREQ=WEEKLY;BYDAY=MO'] });
  it('altera e cancela só uma ocorrência, dos dois lados', async () => {
    const [a, b] = [aparelho(), aparelho()];
    const id = novoId();
    await salvarEvento(a.banco, id, semanal);
    await salvarOcorrencia(a.banco, id, '2027-03-08', { ...semanal, data: '2027-03-09', dataFim: '2027-03-09' });
    await cancelarOcorrencia(a.banco, id, '2027-03-15', 'Aula');
    await a.sinc();
    const g = [...agenda().agendas.get(agenda().propria())!.eventos.values()];
    expect(g).toHaveLength(3);
    expect(g.find((e) => e.id.endsWith('_20270308'))).toMatchObject({ status: 'confirmed', start: { dateTime: '2027-03-09T10:00:00-03:00' } });
    expect(g.find((e) => e.id.endsWith('_20270315'))?.status).toBe('cancelled');

    agenda().agora = depois;
    agenda().excluir(agenda().propria(), `${noGoogle(id)}_20270322`);
    const chave = `${noGoogle(id)}_20270329`;
    agenda().responder('PATCH', new URL(`https://www.googleapis.com/calendar/v3/calendars/${agenda().propria()}/events/${chave}`), { summary: 'Prova' }, null);
    await b.sinc();
    await a.sinc();
    for (const x of [a, b]) {
      expect(await x.dias('2027-03-01', '2027-04-05')).toEqual(['2027-03-01 10:00 Aula', '2027-03-09 10:00 Aula', '2027-03-29 10:00 Prova', '2027-04-05 10:00 Aula']);
    }
    const total = escritas();
    await a.sinc();
    await b.sinc();
    expect(escritas()).toBe(total);
  });

  it('excluir a série retira tudo', async () => {
    const a = aparelho();
    const id = novoId();
    await salvarEvento(a.banco, id, semanal);
    await salvarOcorrencia(a.banco, id, '2027-03-08', { ...semanal, titulo: 'Extra' });
    await a.sinc();
    await excluir(a.banco, 'eventos', id);
    await a.sinc();
    expect(agenda().ativos()).toEqual([]);
    expect(await a.dias('2027-01-01', '2027-12-31')).toEqual([]);
  });

  it('mover uma ocorrência mantém a série', async () => {
    const a = aparelho();
    const id = novoId();
    await salvarEvento(a.banco, id, semanal);
    const evento = await a.evento(id);
    const [item] = itensEntre({ eventos: [evento!], tarefas: [], externos: [] }, '2027-03-08', '2027-03-08', SP);
    await mover(a.banco, item!, { data: '2027-03-10', hora: '23:30' }, SP);
    expect(await a.evento(idDaOcorrencia(id, '2027-03-08'))).toMatchObject({ data: '2027-03-10', horaInicio: '23:30', dataFim: '2027-03-11', horaFim: '00:30' });
    expect((await a.evento(id))?.data).toBe('2027-03-01');
  });
});

describe('tarefas com data', () => {
  it('só vão ao Google se o usuário quiser, e mudar lá remarca a tarefa', async () => {
    const a = aparelho();
    const id = novoId();
    await salvar(a.banco, 'tarefas', id, { data_ref: '2027-03-01', status: 'a_fazer', campos: { titulo: 'Entregar relatório', prioridade: 'alta' } });
    await a.sinc();
    expect(agenda().ativos()).toEqual([]);
    await gravarPreferencia(a.banco, 'google_tarefas', true);
    await a.sinc();
    expect(agenda().ativos()).toMatchObject([{ summary: 'Entregar relatório', start: { date: '2027-03-01' }, end: { date: '2027-03-02' } }]);
    agenda().agora = depois;
    agenda().gravar(agenda().propria(), noGoogle(id), { start: { date: null, dateTime: '2027-03-04T09:00:00-03:00', timeZone: SP }, end: { date: null, dateTime: '2027-03-04T09:45:00-03:00', timeZone: SP } });
    await a.sinc();
    const r = await a.banco.registros.get(['tarefas', id]);
    expect(r).toMatchObject({ data_ref: '2027-03-04', status: 'a_fazer', campos: { hora: '09:00', duracao: 45, prioridade: 'alta' } });
  });

  it('excluir no Google não apaga a tarefa nem a envia de novo, em nenhum aparelho', async () => {
    const [a, b] = [aparelho(), aparelho()];
    const id = novoId();
    await salvar(a.banco, 'tarefas', id, { data_ref: '2027-03-01', campos: { titulo: 'Pagar aluguel' } });
    await gravarPreferencia(a.banco, 'google_tarefas', true);
    await a.sinc();
    agenda().agora = depois;
    agenda().excluir(agenda().propria(), noGoogle(id));
    await a.sinc();
    await b.sinc();
    await a.sinc();
    expect(agenda().ativos()).toEqual([]);
    for (const x of [a, b]) expect(await listar(x.banco, 'tarefas')).toHaveLength(1);
  });

  it('desligar o envio retira as tarefas do Google', async () => {
    const a = aparelho();
    await salvar(a.banco, 'tarefas', novoId(), { data_ref: '2027-03-01', campos: { titulo: 'T' } });
    await gravarPreferencia(a.banco, 'google_tarefas', true);
    await a.sinc();
    await gravarPreferencia(a.banco, 'google_tarefas', false);
    await a.sinc();
    expect(agenda().ativos()).toEqual([]);
    await gravarPreferencia(a.banco, 'google_tarefas', true);
    await a.sinc();
    expect(agenda().ativos()).toHaveLength(1);
  });
});

describe('consultas e contas', () => {
  it('vão com título genérico, e mudar a data no Google só remarca o registro de origem', async () => {
    const a = aparelho();
    const [consulta, conta] = [novoId(), novoId()];
    await salvar(a.banco, 'consultas', consulta, { data_ref: '2027-03-01', status: 'marcada', campos: { titulo: 'Cardiologista', local: 'Clínica Centro', hora: '10:00', notas: 'Levar exames' } });
    await salvar(a.banco, 'contas', conta, { data_ref: '2027-03-10', status: 'pendente', campos: { titulo: 'Financiamento', valor: 123456 } });
    await a.sinc();
    expect(agenda().ativos()).toEqual([]);
    await gravarPreferencia(a.banco, 'google_consultas', true);
    await gravarPreferencia(a.banco, 'google_contas', true);
    await a.sinc();
    expect(agenda().ativos().map((e) => e.summary).sort()).toEqual(['Compromisso', 'Vencimento']);
    expect(JSON.stringify(agenda().ativos())).not.toMatch(/Cardio|Clínica|exames|Financiamento|1234/);

    agenda().agora = depois;
    agenda().gravar(agenda().propria(), noGoogle(consulta), { summary: 'Outro nome', start: { dateTime: '2027-03-02T14:00:00-03:00' }, end: { dateTime: '2027-03-02T14:30:00-03:00' } });
    agenda().gravar(agenda().propria(), noGoogle(conta), { start: { date: '2027-03-12' }, end: { date: '2027-03-13' } });
    await a.sinc();
    expect(await a.banco.registros.get(['consultas', consulta])).toMatchObject({ data_ref: '2027-03-02', status: 'marcada', campos: { titulo: 'Cardiologista', hora: '14:00', duracao: 30, local: 'Clínica Centro' } });
    expect(await a.banco.registros.get(['contas', conta])).toMatchObject({ data_ref: '2027-03-12', status: 'pendente', campos: { titulo: 'Financiamento', valor: 123456 } });
  });

  it('excluir no Google mantém a conta; cancelar a consulta aqui a retira de lá; fatura paga não vira vencimento', async () => {
    const [a, b] = [aparelho(), aparelho()];
    const [consulta, conta] = [novoId(), novoId()];
    await salvar(a.banco, 'consultas', consulta, { data_ref: '2027-03-01', status: 'marcada', campos: { titulo: 'Retorno', titulo_aberto: true } });
    await salvar(a.banco, 'contas', conta, { data_ref: '2027-03-10', campos: { titulo: 'Aluguel', valor: 1 } });
    await salvar(a.banco, 'contas', novoId(), { data_ref: '2027-03-10', status: 'paga', campos: { titulo: 'Fatura', cartao_id: 'c', fatura: '2027-03' } });
    await gravarPreferencia(a.banco, 'google_consultas', true);
    await gravarPreferencia(a.banco, 'google_contas', true);
    await a.sinc();
    expect(agenda().ativos().map((e) => e.summary).sort()).toEqual(['Retorno', 'Vencimento']);
    agenda().agora = depois;
    agenda().excluir(agenda().propria(), noGoogle(conta));
    await a.sinc();
    await b.sinc();
    await salvar(a.banco, 'consultas', consulta, { status: 'cancelada' });
    await a.sinc();
    await b.sinc();
    expect(agenda().ativos()).toEqual([]);
    for (const x of [a, b]) {
      expect(await listar(x.banco, 'contas')).toHaveLength(2);
      expect((await listar(x.banco, 'consultas')).map((r) => r.status)).toEqual(['cancelada']);
    }
  });
});

it('deixar de enviar aniversários não os exclui de nenhum aparelho', async () => {
  const [a, b] = [aparelho(), aparelho()];
  await salvarEvento(a.banco, novoId(), dados({ tipo: 'aniversario', horaInicio: null, horaFim: null, repeticao: ['RRULE:FREQ=YEARLY'] }));
  await a.sinc();
  await b.sinc();
  await gravarPreferencia(a.banco, 'google_aniversarios', false);
  agenda().agora = depois;
  await a.sinc();
  await b.sinc();
  await a.sinc();
  expect(agenda().ativos()).toEqual([]);
  for (const x of [a, b]) expect(await listar(x.banco, 'eventos')).toHaveLength(1);
  await gravarPreferencia(b.banco, 'google_aniversarios', true);
  await b.sinc();
  await a.sinc();
  expect(agenda().ativos()).toHaveLength(1);
  for (const x of [a, b]) expect(await listar(x.banco, 'eventos')).toHaveLength(1);
});

describe('outras agendas', () => {
  it('copia só para o aparelho e nunca escreve nelas', async () => {
    const a = aparelho();
    agenda().agendas.set('pessoal', { summary: 'Pessoal', eventos: new Map() });
    agenda().gravar('pessoal', 'ev1', { summary: 'Almoço', start: { dateTime: '2027-03-01T12:00:00-03:00' }, end: { dateTime: '2027-03-01T13:00:00-03:00' } });
    await a.sinc();
    const lista = await listarAgendas(a.pedir, (await lerPreferencias(a.banco)).google_agenda_id);
    expect(lista.map((x) => x.nome)).toEqual(['Pessoal']);
    await gravarPreferencia(a.banco, 'google_leitura', lista);
    await lerExternos(a.banco, a.pedir, await lerPreferencias(a.banco));
    expect(await a.banco.externos.toArray()).toMatchObject([{ titulo: 'Almoço', data: '2027-03-01', hora_inicio: '12:00' }]);
    await a.sinc();
    expect(JSON.stringify([...google.planilhas.values()])).not.toContain('Almoço');
    expect(google.pedidos.filter((p) => p.includes('/pessoal/') && !p.startsWith('GET'))).toEqual([]);
    await gravarPreferencia(a.banco, 'google_leitura', []);
    await lerExternos(a.banco, a.pedir, await lerPreferencias(a.banco));
    expect(await a.banco.externos.count()).toBe(0);
  });
});

it('um evento excluído e trazido de volta por uma cópia reaparece uma vez no Google', async () => {
  const a = aparelho();
  const id = novoId();
  await salvarEvento(a.banco, id, dados({}));
  await a.sinc();
  const bytes = new TextEncoder().encode(JSON.stringify(await exportar(a.banco)));
  await excluir(a.banco, 'eventos', id);
  await a.sinc();
  expect(agenda().ativos()).toHaveLength(0);
  const copia = await lerCopia(bytes);
  await restaurar(a.banco, copia, await planejar(a.banco, copia, 'mesclar'));
  await a.sinc();
  await a.sinc();
  expect(agenda().ativos()).toMatchObject([{ summary: 'Reunião' }]);
  expect(await a.evento(id)).not.toBeNull();
});
