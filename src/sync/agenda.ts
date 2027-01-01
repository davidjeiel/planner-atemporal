import { v5 as uuidv5 } from 'uuid';
import type { BancoLocal, Registro, Vinculada } from '@/data/banco';
import type { NomeEntidade, Valor } from '@/data/esquema';
import { salvar } from '@/data/repositorio';
import { iguais } from '@/data/versoes';
import { idDaOcorrencia, paraEvento, type Evento } from '@/modules/agenda/eventos';
import { gravarPreferencia, lerPreferencias, type Preferencias } from '@/modules/configuracoes/preferencias';
import { paraConta } from '@/modules/financas/financas';
import { DURACAO_DA_CONSULTA, paraConsulta } from '@/modules/saude/saude';
import { DURACAO_PADRAO, paraTarefa } from '@/modules/tarefas/tarefas';
import { textoComLinks } from '@/shared/escrita/formatado';
import { diasEntre, diaValido, fusoValido, instanteDe, minutos, noFuso, somarDias, somarMinutos } from '@/shared/datas';
import { ErroAgendaAusente, ErroGoogle } from './erros';
import type { Pedir } from './http';

/**
 * Sincronização com a agenda "Planner Atemporal" do Google Calendar.
 *
 * Para cada evento, guarda o último conteúdo igual dos dois lados. Quem difere
 * dele foi quem mudou; se os dois mudaram o mesmo campo, vale o mais recente.
 * Só toca na agenda criada pelo planner, nunca nas outras.
 */
const API = 'https://www.googleapis.com/calendar/v3/calendars';
const NOME = 'Planner Atemporal';
const ESPACO_IMPORTADO = '3f0c6f0b-7e02-4b34-9d3f-6f4f3a0a7f52';
const MAXIMO_RODADAS = 3;

const ORIGENS = ['eventos', 'tarefas', 'consultas', 'contas'] as const satisfies readonly NomeEntidade[];
type Origem = (typeof ORIGENS)[number];

interface Momento {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}
interface EventoGoogle {
  id: string;
  etag?: string;
  status?: string;
  updated?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: Momento;
  end?: Momento;
  recurrence?: string[];
  recurringEventId?: string;
  originalStartTime?: Momento;
  extendedProperties?: { private?: Record<string, string> };
}

/** Conteúdo comum aos dois lados, em um formato só. */
type Conteudo = {
  titulo: Valor;
  descricao: Valor;
  local: Valor;
  data: string;
  hora_inicio: string | null;
  data_fim: string;
  hora_fim: string | null;
  fuso: string | null;
  repeticao: string[] | null;
};
type Campo = keyof Conteudo;
const HORARIO: Campo[] = ['data', 'hora_inicio', 'data_fim', 'hora_fim', 'fuso'];

/** Mostrado no Google no lugar do título de itens privados. */
export const TITULO_GENERICO = 'Compromisso';
export const TITULO_DE_CONTA = 'Vencimento';

const nulo = (t: string | undefined): string | null => t || null;

function deMomento(m: Momento | undefined, fuso: string): { data: string; hora: string | null } | null {
  if (m?.date && diaValido(m.date)) return { data: m.date, hora: null };
  const instante = Date.parse(m?.dateTime ?? '');
  return Number.isNaN(instante) ? null : noFuso(instante, fuso);
}

function deGoogle(e: EventoGoogle, fusoPadrao: string, fusoFixo: boolean): Conteudo | null {
  const fuso = !fusoFixo && fusoValido(e.start?.timeZone) ? e.start.timeZone : fusoPadrao;
  const [inicio, fim] = [deMomento(e.start, fuso), deMomento(e.end, fuso)];
  if (!inicio || !diaValido(inicio.data)) return null;
  const diaInteiro = inicio.hora === null;
  // No Google, o fim de um evento de dia inteiro é o dia seguinte ao último.
  const ultimo = fim && diaInteiro ? somarDias(fim.data, -1) : fim?.data;
  return {
    titulo: nulo(e.summary),
    descricao: nulo(e.description),
    local: nulo(e.location),
    data: inicio.data,
    hora_inicio: inicio.hora,
    data_fim: ultimo && ultimo >= inicio.data ? ultimo : inicio.data,
    hora_fim: diaInteiro ? null : (fim?.hora ?? inicio.hora),
    fuso: diaInteiro ? null : fuso,
    repeticao: e.recurrence?.length ? e.recurrence : null,
  };
}

function paraGoogle(c: Conteudo, novo: boolean): Record<string, unknown> {
  const momento = (data: string, hora: string | null) => {
    if (hora !== null) return { dateTime: `${data}T${hora}:00`, timeZone: c.fuso, ...(novo ? {} : { date: null }) };
    return { date: data, ...(novo ? {} : { dateTime: null, timeZone: null }) };
  };
  return {
    summary: c.titulo ?? '',
    description: c.descricao ?? '',
    location: c.local ?? '',
    start: momento(c.data, c.hora_inicio),
    end: momento(c.hora_inicio === null ? somarDias(c.data_fim, 1) : c.data_fim, c.hora_fim),
    ...(c.repeticao ? { recurrence: c.repeticao } : novo ? {} : { recurrence: [] }),
  };
}

function doEvento(e: Evento): Conteudo {
  return {
    titulo: e.privado ? TITULO_GENERICO : nulo(e.titulo),
    descricao: e.privado ? null : nulo(textoComLinks(e.descricao)),
    local: e.privado ? null : nulo(e.local),
    data: e.data,
    hora_inicio: e.horaInicio,
    data_fim: e.dataFim,
    hora_fim: e.horaFim,
    fuso: e.horaInicio ? e.fuso : null,
    repeticao: e.repeticao.length > 0 ? e.repeticao : null,
  };
}

/** O que o Google pode alterar de volta. O resto fica como o planner enviou. */
function camposDeVolta(origem: Origem, registro: Registro | undefined): Campo[] {
  // De uma consulta ou conta, só o agendamento: o registro de origem não muda por causa do Google.
  if (origem === 'consultas' || origem === 'contas') return HORARIO;
  const privado = registro?.campos.privado === true;
  const campos: Campo[] = privado ? [...HORARIO] : [...HORARIO, 'titulo', 'descricao'];
  if (origem === 'eventos') campos.push('repeticao', ...(privado ? [] : (['local'] as const)));
  return campos;
}

/** O id do Google aceita só dígitos e letras de a a v; o nosso, sem hífens, já serve. */
const idNoGoogle = (id: string) => id.replaceAll('-', '');

export interface ResultadoDaAgenda {
  /** Eventos que o Google recusou nesta rodada. */
  recusados: number;
}

export async function sincronizarAgenda(banco: BancoLocal, pedir: Pedir): Promise<ResultadoDaAgenda> {
  const preferencias = await lerPreferencias(banco);
  const calendario = await abrirAgenda(banco, pedir, preferencias.google_agenda_id);
  let recusados = 0;
  for (let rodada = 0; rodada < MAXIMO_RODADAS; rodada++) {
    await receber(banco, pedir, calendario, preferencias);
    const envio = await enviar(banco, pedir, calendario, preferencias);
    recusados = envio.recusados;
    // Alguém mexeu no evento entre a leitura e o envio: lê de novo antes de insistir.
    if (!envio.repetir) break;
  }
  return { recusados };
}

const caminho = (calendario: string, ...partes: string[]) => [API, calendario, ...partes].map((p, i) => (i === 0 ? p : encodeURIComponent(p))).join('/');
const codigo = (erro: unknown) => (erro instanceof ErroGoogle ? erro.codigo : null);

async function abrirAgenda(banco: BancoLocal, pedir: Pedir, conhecida: string | null): Promise<string> {
  let id = conhecida;
  if (id) {
    try {
      await pedir(`${caminho(id)}?fields=id`);
    } catch (erro) {
      if (codigo(erro) === 404 || codigo(erro) === 410) throw new ErroAgendaAusente('A agenda do planner não foi encontrada no Google Calendar.');
      throw erro;
    }
  } else {
    const { fuso } = await lerPreferencias(banco);
    id = (await pedir<{ id: string }>(API, { metodo: 'POST', repetivel: false, corpo: { summary: NOME, timeZone: fuso } })).id;
    await gravarPreferencia(banco, 'google_agenda_id', id);
  }
  // Agenda diferente da última vez: o que se sabia da outra não vale para esta.
  if ((await banco.lerMeta<string>('agenda_calendario')) !== id) {
    await banco.transaction('rw', banco.vinculadas, banco.meta, async () => {
      await banco.vinculadas.clear();
      await banco.gravarMeta('agenda_token', null);
      await banco.gravarMeta('agenda_calendario', id);
    });
  }
  return id;
}

async function listarMudancas(pedir: Pedir, calendario: string, token: string | null) {
  const eventos: EventoGoogle[] = [];
  let pagina: string | undefined;
  for (;;) {
    const busca = new URLSearchParams({
      maxResults: '2500', showDeleted: 'true', singleEvents: 'false',
      ...(token ? { syncToken: token } : {}), ...(pagina ? { pageToken: pagina } : {}),
    });
    const r = await pedir<{ items?: EventoGoogle[]; nextPageToken?: string; nextSyncToken?: string }>(`${caminho(calendario, 'events')}?${busca}`);
    eventos.push(...(r.items ?? []));
    if (!r.nextPageToken) return { eventos, token: r.nextSyncToken ?? null };
    pagina = r.nextPageToken;
  }
}

async function receber(banco: BancoLocal, pedir: Pedir, calendario: string, preferencias: Preferencias): Promise<void> {
  const anterior = (await banco.lerMeta<string>('agenda_token')) ?? null;
  let completa = anterior === null;
  let lidas;
  try {
    lidas = await listarMudancas(pedir, calendario, anterior);
  } catch (erro) {
    // O Google descarta marcadores antigos. Nesse caso, relê tudo.
    if (anterior === null || codigo(erro) !== 410) throw erro;
    completa = true;
    lidas = await listarMudancas(pedir, calendario, null);
  }
  // As séries vêm antes das ocorrências alteradas, que dependem delas.
  const ordenados = [...lidas.eventos.filter((e) => !e.recurringEventId), ...lidas.eventos.filter((e) => e.recurringEventId)];
  const vinculos = new Map((await banco.registros.where({ entidade: 'vinculos' }).toArray()).map((r) => [r.campos.evento, r]));
  for (const e of ordenados) await integrar(banco, e, calendario, preferencias, vinculos);
  if (completa) {
    const vistos = new Set(lidas.eventos.map((e) => e.id));
    for (const v of await banco.vinculadas.toArray()) if (!vistos.has(v.evento)) await excluidoNoGoogle(banco, v, null, preferencias);
  }
  await banco.gravarMeta('agenda_token', lidas.token);
}

/** Vínculos já sincronizados pela planilha, por id do evento no Google. */
type Vinculos = ReadonlyMap<Valor | undefined, Registro>;

interface Alvo {
  origem: Origem;
  id: string;
  serie: string | null;
  original: string | null;
}

/** Descobre a que registro do planner um evento do Google corresponde. */
async function localizar(banco: BancoLocal, e: EventoGoogle, preferencias: Preferencias, vinculos: Vinculos): Promise<Alvo | null> {
  const porEvento = async (evento: string): Promise<{ origem: Origem; id: string }> => {
    const local = await banco.vinculadas.where({ evento }).first();
    if (local) return { origem: local.entidade as Origem, id: local.id };
    const compartilhado = vinculos.get(evento);
    if (compartilhado) return { origem: ORIGENS.find((o) => o === compartilhado.campos.origem) ?? 'eventos', id: compartilhado.id };
    for (const origem of ORIGENS) {
      const id = evento.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
      if (await banco.registros.get([origem, id])) return { origem, id };
    }
    return { origem: 'eventos', id: uuidv5(evento, ESPACO_IMPORTADO) };
  };
  if (!e.recurringEventId) return { ...(await porEvento(e.id)), serie: null, original: null };
  const serie = await porEvento(e.recurringEventId);
  if (serie.origem !== 'eventos') return null;
  const registro = await banco.registros.get(['eventos', serie.id]);
  const evento = registro && paraEvento(registro, preferencias.fuso);
  const original = deMomento(e.originalStartTime, evento?.fuso ?? preferencias.fuso)?.data;
  return original ? { origem: 'eventos', id: idDaOcorrencia(serie.id, original), serie: serie.id, original } : null;
}

const maisRecente = (e: EventoGoogle, r: Registro) => Date.parse(e.updated ?? '') >= Date.parse(r.atualizado_em);

async function integrar(banco: BancoLocal, e: EventoGoogle, calendario: string, preferencias: Preferencias, vinculos: Vinculos): Promise<void> {
  const alvo = await localizar(banco, e, preferencias, vinculos);
  if (!alvo) return;
  const { origem, id, serie, original } = alvo;
  const [registro, vinculada] = await Promise.all([banco.registros.get([origem, id]), banco.vinculadas.get(id)]);

  if (e.status === 'cancelled') {
    // Se este registro já usa outro evento, a exclusão é de um antigo e não importa mais.
    if (vinculada && vinculada.evento !== e.id) return;
    if (serie && original) {
      const daSerie = await banco.registros.get(['eventos', serie]);
      if (!daSerie || daSerie.excluido) return;
      if (registro && !vinculada && !maisRecente(e, registro)) return;
      if (vinculada?.enviado !== 'cancelado') {
        await salvar(banco, 'eventos', id, { data_ref: original, status: 'cancelado', campos: { titulo: daSerie.campos.titulo ?? null, serie_id: serie, original } });
      }
      await banco.vinculadas.put({ id, entidade: 'eventos', evento: e.id, etag: e.etag ?? null, enviado: 'cancelado' });
      return;
    }
    if (registro) await excluidoNoGoogle(banco, vinculada ?? { id, entidade: origem, evento: e.id, etag: null, enviado: {} }, e, preferencias);
    return;
  }

  const remoto = deGoogle(e, preferencias.fuso, origem !== 'eventos');
  if (!remoto) return;
  const guardar = (enviado: Conteudo) => banco.vinculadas.put({ id, entidade: origem, evento: e.id, etag: e.etag ?? null, enviado });

  if (!registro) {
    // Nasceu no Google, dentro da agenda do planner.
    await salvar(banco, 'eventos', id, { data_ref: remoto.data, campos: { ...camposDoEvento(remoto), tipo: 'compromisso', serie_id: serie, original } });
    await guardar(remoto);
    await vincular(banco, id, origem, e.id, calendario);
    return;
  }
  const atual = conteudoLocal(origem, registro, preferencias);
  if (!atual) {
    // Excluído aqui: o envio, logo depois, retira do Google. Uma edição mais nova lá não o traz de volta.
    if (!vinculada) await guardar(remoto);
    else await banco.vinculadas.update(id, { etag: e.etag ?? null });
    return;
  }
  const base = vinculada && vinculada.enviado !== 'cancelado' ? (vinculada.enviado as Partial<Conteudo>) : null;
  const recente = maisRecente(e, registro);
  const unido = { ...atual };
  const enviado = { ...(base ?? remoto) } as Conteudo;
  // Data e horário mudam juntos: misturar metade de cada lado criaria um horário que ninguém escolheu.
  const deVolta = camposDeVolta(origem, registro);
  const grupos: Campo[][] = [HORARIO, ...deVolta.filter((c) => !HORARIO.includes(c)).map((c) => [c])];
  for (const grupo of grupos) {
    const difere = (a: Partial<Conteudo> | null, b: Partial<Conteudo>) => !a || grupo.some((c) => !iguais(a[c], b[c]));
    if (difere(base, remoto) && difere(atual, remoto) && (recente || (base !== null && !difere(base, atual)))) {
      for (const c of grupo) Object.assign(unido, { [c]: remoto[c] });
    }
    for (const c of grupo) Object.assign(enviado, { [c]: remoto[c] });
  }
  if (!iguais(unido, atual)) await gravarLocal(banco, origem, registro, unido, atual);
  await guardar(enviado);
  await vincular(banco, id, origem, e.id, calendario);
}

const camposDoEvento = (c: Conteudo): Record<string, Valor> => {
  const { data, ...campos } = c;
  return campos;
};

async function gravarLocal(banco: BancoLocal, origem: Origem, registro: Registro, novo: Conteudo, atual: Conteudo): Promise<void> {
  const mudou = (Object.keys(novo) as Campo[]).filter((c) => !iguais(novo[c], atual[c]));
  if (origem === 'eventos') {
    const campos = Object.fromEntries(mudou.filter((c) => c !== 'data').map((c) => [c, novo[c]]));
    // Um evento que ganhou horário precisa das duas pontas, mesmo que só uma tenha mudado.
    if (mudou.some((c) => HORARIO.includes(c))) for (const c of HORARIO) if (c !== 'data') campos[c] = novo[c];
    return salvar(banco, 'eventos', registro.id, { data_ref: novo.data, campos });
  }
  // Uma conta vence no dia todo; um horário dado no Google é desfeito no próximo envio.
  if (origem === 'contas') return salvar(banco, 'contas', registro.id, { data_ref: novo.data });
  const campos: Record<string, Valor> = {};
  if (mudou.includes('titulo')) campos.titulo = novo.titulo;
  if (mudou.includes('descricao')) campos.descricao = novo.descricao;
  campos.hora = novo.hora_inicio;
  if (novo.hora_inicio && novo.hora_fim) {
    const duracao = diasEntre(novo.data, novo.data_fim) * 1440 + minutos(novo.hora_fim) - minutos(novo.hora_inicio);
    const anterior = typeof registro.campos.duracao === 'number' ? registro.campos.duracao : origem === 'consultas' ? DURACAO_DA_CONSULTA : DURACAO_PADRAO;
    if (duracao > 0 && duracao <= 1440 && duracao !== anterior) campos.duracao = duracao;
  }
  return salvar(banco, origem, registro.id, { data_ref: novo.data, campos });
}

/** Excluir no Google apaga o evento daqui; de uma tarefa, consulta ou conta, retira só o vínculo. */
async function excluidoNoGoogle(banco: BancoLocal, v: Vinculada, e: EventoGoogle | null, preferencias: Preferencias): Promise<void> {
  const origem = v.entidade as Origem;
  const registro = await banco.registros.get([origem, v.id]);
  const retirado = (await banco.registros.get(['vinculos', v.id]))?.status === 'retirado';
  if (registro && !registro.excluido && !retirado) {
    const atual = conteudoLocal(origem, registro, preferencias);
    // Editado aqui depois da exclusão: a edição não se perde, e o envio recria o evento.
    const editado = atual !== null && v.enviado !== 'cancelado' && !iguais(atual, v.enviado) && !(e && maisRecente(e, registro));
    if (!editado) {
      if (origem === 'eventos') {
        if (registro.campos.serie_id) return;
        await salvar(banco, 'eventos', v.id, { excluido: true });
      } else await salvar(banco, 'vinculos', v.id, { status: 'desligado', campos: { origem, evento: v.evento } });
    }
  }
  await banco.vinculadas.delete(v.id);
}

const vincular = (banco: BancoLocal, id: string, origem: Origem, evento: string, calendario: string) =>
  salvar(banco, 'vinculos', id, { status: 'ativo', campos: { origem, evento, calendario } });

function conteudoLocal(origem: Origem, r: Registro, { fuso }: Preferencias): Conteudo | null {
  if (r.excluido) return null;
  if (origem === 'eventos') {
    const evento = paraEvento(r, fuso);
    return evento && !evento.cancelado ? doEvento(evento) : null;
  }
  if (origem === 'contas') {
    const c = paraConta(r);
    // O pagamento de uma fatura também fica em contas, e não é um vencimento a mais.
    if (!c.data || c.cartao) return null;
    return { titulo: c.tituloAberto ? nulo(c.titulo) : TITULO_DE_CONTA, descricao: null, local: null, data: c.data, hora_inicio: null, data_fim: c.data, hora_fim: null, fuso: null, repeticao: null };
  }
  if (origem === 'consultas') {
    const c = paraConsulta(r);
    if (!c.data || c.situacao === 'cancelada') return null;
    const fim = c.hora ? somarMinutos(c.data, c.hora, c.duracao) : { data: c.data, hora: null };
    return {
      titulo: c.tituloAberto ? nulo(c.titulo) : TITULO_GENERICO, descricao: null, local: c.tituloAberto ? nulo(c.local) : null,
      data: c.data, hora_inicio: c.hora, data_fim: fim.data, hora_fim: fim.hora, fuso: c.hora ? fuso : null, repeticao: null,
    };
  }
  const t = paraTarefa(r);
  if (!t.data) return null;
  const fim = t.hora ? somarMinutos(t.data, t.hora, t.duracao) : { data: t.data, hora: null };
  return {
    titulo: t.privado ? TITULO_GENERICO : nulo(t.titulo),
    descricao: t.privado ? null : nulo(textoComLinks(t.descricao)),
    local: null, data: t.data, hora_inicio: t.hora, data_fim: fim.data, hora_fim: fim.hora, fuso: t.hora ? fuso : null, repeticao: null,
  };
}

interface Desejado {
  origem: Origem;
  id: string;
  conteudo: Conteudo | 'cancelado' | null;
  serie: Evento | null;
  original: string | null;
}

async function listarDesejados(banco: BancoLocal, p: Preferencias): Promise<Desejado[]> {
  const ler = (entidade: NomeEntidade) => banco.registros.where({ entidade }).toArray();
  const [eventos, vinculos] = await Promise.all([ler('eventos'), ler('vinculos')]);
  const desligados = new Set(vinculos.filter((v) => v.status === 'desligado').map((v) => v.id));
  const lidos = new Map(eventos.map((r) => [r.id, { r, evento: paraEvento(r, p.fuso) }]));
  const enviavel = (e: Evento | null | undefined) => e && (e.tipo !== 'aniversario' || p.google_aniversarios);
  const lista: Desejado[] = [];
  for (const { r, evento } of lidos.values()) {
    if (!evento) continue;
    if (!evento.serie) {
      lista.push({ origem: 'eventos', id: r.id, conteudo: enviavel(evento) ? conteudoLocal('eventos', r, p) : null, serie: null, original: null });
      continue;
    }
    const pai = lidos.get(evento.serie);
    if (!pai?.evento || pai.r.excluido || !enviavel(pai.evento) || !evento.original) {
      // Sem a série, a ocorrência some junto com ela no Google.
      await banco.vinculadas.delete(r.id);
      continue;
    }
    const conteudo = evento.cancelado || r.excluido ? 'cancelado' : conteudoLocal('eventos', r, p);
    lista.push({ origem: 'eventos', id: r.id, conteudo, serie: pai.evento, original: evento.original });
  }
  for (const [origem, ligada] of [['tarefas', p.google_tarefas], ['consultas', p.google_consultas], ['contas', p.google_contas]] as const) {
    for (const r of await ler(origem)) {
      lista.push({ origem, id: r.id, conteudo: ligada && !desligados.has(r.id) ? conteudoLocal(origem, r, p) : null, serie: null, original: null });
    }
  }
  // Séries antes das ocorrências alteradas.
  return lista.sort((a, b) => Number(a.serie !== null) - Number(b.serie !== null));
}

async function enviar(banco: BancoLocal, pedir: Pedir, calendario: string, p: Preferencias): Promise<{ recusados: number; repetir: boolean }> {
  let recusados = 0;
  let repetir = false;
  const endereco = (evento: string) => caminho(calendario, 'events', evento);
  for (const d of await listarDesejados(banco, p)) {
    const v = await banco.vinculadas.get(d.id);
    if (d.conteudo === null ? !v : v && iguais(v.enviado, d.conteudo)) continue;
    try {
      if (d.conteudo === null) {
        if (!v) continue;
        // Deixar de enviar não é excluir: os outros aparelhos precisam saber a diferença.
        const registro = await banco.registros.get([d.origem, d.id]);
        if (registro && !registro.excluido) await salvar(banco, 'vinculos', d.id, { status: 'retirado' });
        await pedir(endereco(v.evento), { metodo: 'DELETE' }).catch(ignorarAusente);
        await banco.vinculadas.delete(d.id);
        continue;
      }
      if (d.conteudo === 'cancelado') {
        const evento = v?.evento ?? (d.serie && d.original ? await ocorrenciaNoGoogle(banco, pedir, calendario, d.serie, d.original) : null);
        if (evento) await pedir(endereco(evento), { metodo: 'DELETE' }).catch(ignorarAusente);
        await banco.vinculadas.put({ id: d.id, entidade: d.origem, evento: evento ?? '', etag: null, enviado: 'cancelado' });
        continue;
      }
      let resposta: EventoGoogle;
      const existente = v?.evento || (d.serie && d.original ? await ocorrenciaNoGoogle(banco, pedir, calendario, d.serie, d.original) : null);
      if (existente) {
        const corpo = paraGoogle(d.conteudo, false);
        if (d.serie) delete corpo.recurrence;
        if (v?.enviado === 'cancelado' || !v) corpo.status = 'confirmed';
        resposta = await pedir<EventoGoogle>(endereco(existente), { metodo: 'PATCH', corpo, seVersao: v?.etag ?? null });
        if (v && !d.serie && d.conteudo.repeticao && mudouAGrade(v.enviado, d.conteudo)) await esquecerOcorrencias(banco, d.id);
      } else if (d.serie) {
        // A regra da série não tem mais esse dia, então não há o que alterar no Google.
        continue;
      } else {
        const evento = idNoGoogle(d.id);
        const corpo = { ...paraGoogle(d.conteudo, true), id: evento, extendedProperties: { private: { planner: `${d.origem}:${d.id}` } } };
        try {
          resposta = await pedir<EventoGoogle>(caminho(calendario, 'events'), { metodo: 'POST', corpo });
        } catch (erro) {
          if (codigo(erro) !== 409) throw erro;
          // Já existe: outro envio chegou antes, ou o evento foi excluído e está voltando.
          resposta = await pedir<EventoGoogle>(endereco(evento), { metodo: 'PATCH', corpo: { ...paraGoogle(d.conteudo, false), status: 'confirmed' } });
        }
      }
      await banco.vinculadas.put({ id: d.id, entidade: d.origem, evento: resposta.id, etag: resposta.etag ?? null, enviado: d.conteudo });
      await vincular(banco, d.id, d.origem, resposta.id, calendario);
    } catch (erro) {
      const c = codigo(erro);
      if (c === 412) repetir = true;
      else if (c === 404 || c === 410) {
        // Sumiu no Google desde a leitura; a próxima rodada traz a exclusão.
        repetir = true;
      } else if (c === 400) recusados++;
      else throw erro;
    }
  }
  return { recusados, repetir };
}

function ignorarAusente(erro: unknown): void {
  if (codigo(erro) !== 404 && codigo(erro) !== 410) throw erro;
}

const mudouAGrade = (antes: Vinculada['enviado'], depois: Conteudo) =>
  antes === 'cancelado' || (['data', 'hora_inicio', 'fuso', 'repeticao'] as const).some((c) => !iguais(antes[c], depois[c]));

/** Mudar o horário da série refaz as ocorrências no Google; as alteradas são enviadas de novo. */
async function esquecerOcorrencias(banco: BancoLocal, serie: string): Promise<void> {
  const ocorrencias = await banco.registros.where({ entidade: 'eventos' }).filter((r) => r.campos.serie_id === serie).primaryKeys();
  await banco.vinculadas.bulkDelete(ocorrencias.map(([, id]) => id));
}

/** Encontra o evento de um dia da série. */
async function ocorrenciaNoGoogle(banco: BancoLocal, pedir: Pedir, calendario: string, serie: Evento, original: string): Promise<string | null> {
  const vinculada = await banco.vinculadas.get(serie.id);
  if (!vinculada) return null;
  const busca = new URLSearchParams({
    timeMin: new Date(instanteDe(somarDias(original, -1), '00:00', serie.fuso)).toISOString(),
    timeMax: new Date(instanteDe(somarDias(original, 2), '00:00', serie.fuso)).toISOString(),
    showDeleted: 'true',
    maxResults: '50',
  });
  const r = await pedir<{ items?: EventoGoogle[] }>(`${caminho(calendario, 'events', vinculada.evento, 'instances')}?${busca}`);
  return r.items?.find((i) => deMomento(i.originalStartTime ?? i.start, serie.fuso)?.data === original)?.id ?? null;
}

/* ---------- Outras agendas, só para leitura ---------- */

export interface AgendaDoGoogle {
  id: string;
  nome: string;
  cor: string;
}

export async function listarAgendas(pedir: Pedir, propria: string | null): Promise<AgendaDoGoogle[]> {
  const agendas: AgendaDoGoogle[] = [];
  let pagina: string | undefined;
  do {
    const busca = new URLSearchParams({ maxResults: '250', ...(pagina ? { pageToken: pagina } : {}) });
    const r = await pedir<{ items?: { id: string; summary?: string; summaryOverride?: string; backgroundColor?: string }[]; nextPageToken?: string }>(
      `https://www.googleapis.com/calendar/v3/users/me/calendarList?${busca}`,
    );
    for (const a of r.items ?? []) if (a.id !== propria) agendas.push({ id: a.id, nome: a.summaryOverride ?? a.summary ?? a.id, cor: a.backgroundColor ?? '#7FA3C7' });
    pagina = r.nextPageToken;
  } while (pagina);
  return agendas;
}

export const MESES_ANTES = 2;
export const MESES_DEPOIS = 12;

/** Copia para este aparelho os eventos das agendas escolhidas. Nada disso vai para a planilha. */
export async function lerExternos(banco: BancoLocal, pedir: Pedir, { google_leitura: escolhidas, fuso }: Preferencias): Promise<void> {
  const hoje = noFuso(Date.now(), fuso).data;
  const limites = {
    timeMin: new Date(instanteDe(somarDias(hoje, -31 * MESES_ANTES), '00:00', fuso)).toISOString(),
    timeMax: new Date(instanteDe(somarDias(hoje, 31 * MESES_DEPOIS), '00:00', fuso)).toISOString(),
  };
  const ids = new Set(escolhidas.map((a) => a.id));
  await banco.externos.filter((x) => !ids.has(x.agenda)).delete();
  for (const { id: agenda } of escolhidas) {
    const eventos: EventoGoogle[] = [];
    let pagina: string | undefined;
    try {
      do {
        const busca = new URLSearchParams({ ...limites, singleEvents: 'true', maxResults: '2500', ...(pagina ? { pageToken: pagina } : {}) });
        const r = await pedir<{ items?: EventoGoogle[]; nextPageToken?: string }>(`${caminho(agenda, 'events')}?${busca}`);
        eventos.push(...(r.items ?? []));
        pagina = r.nextPageToken;
      } while (pagina);
    } catch (erro) {
      // Uma agenda que deixou de ser compartilhada não impede as outras.
      if (codigo(erro) !== 404) throw erro;
    }
    const novos = eventos.filter((e) => e.status !== 'cancelled').flatMap((e) => {
      const c = deGoogle(e, fuso, true);
      if (!c) return [];
      return [{
        chave: `${agenda}|${e.id}`, agenda, titulo: String(c.titulo ?? ''), local: String(c.local ?? ''), data: c.data, data_fim: c.data_fim,
        hora_inicio: c.hora_inicio, hora_fim: c.hora_fim, fuso,
      }];
    });
    await banco.transaction('rw', banco.externos, async () => {
      await banco.externos.where({ agenda }).delete();
      await banco.externos.bulkPut(novos);
    });
  }
}
