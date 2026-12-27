import * as rrule from 'rrule';

// O Node carrega a versão CommonJS deste pacote, em que tudo fica dentro de default.
const { RRule } = 'RRule' in rrule ? rrule : (rrule as unknown as { default: typeof rrule }).default;

/** Imitação em memória do Google Calendar, com as regras de que a sincronização depende. */
export interface EventoSimulado {
  id: string;
  status: string;
  updated: string;
  etag: string;
  ordem: number;
  [campo: string]: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}
interface Agenda {
  summary: string;
  eventos: Map<string, EventoSimulado>;
}
type Resposta = { status: number; corpo: unknown };
const ok = (corpo: unknown): Resposta => ({ status: 200, corpo });
const erro = (status: number): Resposta => ({ status, corpo: {} });

const instante = (m: { date?: string; dateTime?: string }) =>
  Date.parse(m.date ? `${m.date}T00:00:00Z` : /Z|[+-]\d\d:\d\d$/.test(m.dateTime ?? '') ? (m.dateTime as string) : `${m.dateTime}-03:00`);

export class AgendaSimulada {
  agendas = new Map<string, Agenda>();
  /** Relógio próprio, para os testes decidirem quem mudou por último. */
  agora = () => new Date().toISOString();
  tokensAntigos = false;
  #ordem = 0;

  gravar(agenda: string, id: string, campos: Record<string, unknown>): EventoSimulado {
    const eventos = this.agendas.get(agenda)!.eventos;
    const anterior: Record<string, any> = eventos.get(id) ?? { id, status: 'confirmed' }; // eslint-disable-line @typescript-eslint/no-explicit-any
    const novo: Record<string, any> = { ...anterior, ...campos }; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const ponta of ['start', 'end']) {
      if (campos[ponta]) novo[ponta] = Object.fromEntries(Object.entries({ ...anterior[ponta], ...(campos[ponta] as object) }).filter(([, v]) => v !== null));
      // Como no Google: o horário volta sempre com a diferença para o UTC.
      if (novo[ponta]?.dateTime) novo[ponta] = { ...novo[ponta], dateTime: new Date(instante(novo[ponta]) - 3 * 3_600_000).toISOString().slice(0, 19) + '-03:00' };
      if (novo[ponta]?.date && novo[ponta]?.dateTime) throw new Error('evento com data e horário ao mesmo tempo');
    }
    const ordem = ++this.#ordem;
    const pronto = { ...novo, ordem, updated: this.agora(), etag: `"${ordem}"` } as EventoSimulado;
    eventos.set(id, pronto);
    return pronto;
  }

  excluir(agenda: string, id: string) {
    const eventos = this.agendas.get(agenda)!.eventos;
    const e = eventos.get(id) ?? this.#ocorrencia(agenda, id);
    if (!e || e.status === 'cancelled') return erro(410);
    const minimo = e.recurringEventId ? { recurringEventId: e.recurringEventId, originalStartTime: e.originalStartTime } : {};
    eventos.delete(id);
    this.gravar(agenda, id, { ...minimo, status: 'cancelled' });
    if (!e.recurringEventId) for (const o of [...eventos.values()]) if (o.recurringEventId === id) eventos.delete(o.id);
    return { status: 204, corpo: null };
  }

  /** Eventos ativos da agenda do planner, para conferência. */
  ativos(agenda = this.propria()): EventoSimulado[] {
    return [...(this.agendas.get(agenda)?.eventos.values() ?? [])].filter((e) => e.status !== 'cancelled');
  }
  propria = () => [...this.agendas].find(([, a]) => a.summary === 'Planner Atemporal')?.[0] ?? '';

  #dias(serie: EventoSimulado): string[] {
    const regra = (serie.recurrence as string[] | undefined)?.find((l) => l.startsWith('RRULE:'));
    if (!regra) return [];
    const inicio = serie.start.date ?? serie.start.dateTime.slice(0, 10);
    return new RRule({ ...RRule.parseString(regra.slice(6)), dtstart: new Date(`${inicio}T00:00:00Z`) })
      .all((_, i) => i < 60)
      .map((d) => d.toISOString().slice(0, 10));
  }

  #ocorrencia(agenda: string, id: string): EventoSimulado | undefined {
    const [idDaSerie = '', dia = ''] = id.split('_');
    const serie = this.agendas.get(agenda)?.eventos.get(idDaSerie);
    const data = `${dia.slice(0, 4)}-${dia.slice(4, 6)}-${dia.slice(6, 8)}`;
    if (!serie || serie.status === 'cancelled' || !this.#dias(serie).includes(data)) return undefined;
    const em = (m: { date?: string; dateTime?: string; timeZone?: string }) => (m.date ? { date: data } : { ...m, dateTime: `${data}T${m.dateTime?.slice(11)}` });
    const { recurrence, ...resto } = serie;
    return { ...resto, id, recurringEventId: idDaSerie, originalStartTime: em(serie.start), start: em(serie.start), end: em(serie.end) } as EventoSimulado;
  }

  responder(metodo: string, url: URL, corpo: Record<string, unknown>, seVersao: string | null): Resposta | null {
    if (url.pathname === '/calendar/v3/users/me/calendarList') {
      return ok({ items: [...this.agendas].map(([id, a]) => ({ id, summary: a.summary, backgroundColor: '#7986cb' })) });
    }
    const p = /^\/calendar\/v3\/calendars(?:\/([^/]+)(?:\/events(?:\/([^/]+)(\/instances)?)?)?)?$/.exec(url.pathname);
    if (!p) return null;
    if (!p[1]) {
      const id = `agenda-${++this.#ordem}@group.calendar.google.com`;
      this.agendas.set(id, { summary: String(corpo.summary), eventos: new Map() });
      return ok({ id });
    }
    const id = decodeURIComponent(p[1]);
    const agenda = this.agendas.get(id);
    if (!agenda) return erro(404);
    if (!url.pathname.includes('/events')) return ok({ id });
    const evento = p[2] && decodeURIComponent(p[2]);
    if (!evento) return metodo === 'POST' ? this.#criar(id, corpo) : this.#listar(agenda, url.searchParams);
    if (p[3]) {
      const serie = agenda.eventos.get(evento);
      if (!serie || serie.status === 'cancelled') return erro(404);
      const itens = this.#dias(serie).map((d) => {
        const chave = `${evento}_${d.replaceAll('-', '')}`;
        return agenda.eventos.get(chave) ?? this.#ocorrencia(id, chave)!;
      });
      const [de, ate] = [Date.parse(url.searchParams.get('timeMin')!), Date.parse(url.searchParams.get('timeMax')!)];
      return ok({ items: itens.filter((i) => instante(i.originalStartTime) >= de && instante(i.originalStartTime) < ate) });
    }
    const atual = agenda.eventos.get(evento) ?? this.#ocorrencia(id, evento);
    if (!atual) return erro(404);
    if (metodo === 'DELETE') return this.excluir(id, evento);
    if (metodo === 'PATCH') {
      if (seVersao && agenda.eventos.has(evento) && atual.etag !== seVersao) return erro(412);
      if (!agenda.eventos.has(evento)) agenda.eventos.set(evento, atual);
      return ok(this.gravar(id, evento, corpo));
    }
    return ok(atual);
  }

  #criar(agenda: string, corpo: Record<string, unknown>): Resposta {
    const id = String(corpo.id);
    if (!/^[a-v0-9]{5,1024}$/.test(id)) return erro(400);
    if (this.agendas.get(agenda)!.eventos.has(id)) return erro(409);
    return ok(this.gravar(agenda, id, corpo));
  }

  #listar(agenda: Agenda, busca: URLSearchParams): Resposta {
    const token = busca.get('syncToken');
    if (token && (busca.has('timeMin') || busca.has('orderBy'))) return erro(400);
    if (token && this.tokensAntigos) {
      this.tokensAntigos = false;
      return erro(410);
    }
    const desde = Number(token?.slice(1) ?? 0);
    const todos = [...agenda.eventos.values()].filter((e) => e.ordem > desde).filter((e) => busca.get('showDeleted') === 'true' || e.status !== 'cancelled');
    // Duas páginas sempre que possível, para a paginação ser exercitada.
    const inicio = Number(busca.get('pageToken') ?? 0);
    const itens = todos.slice(inicio, inicio + 2);
    const fim = inicio + 2 >= todos.length;
    return ok({ items: itens, ...(fim ? { nextSyncToken: `s${this.#ordem}` } : { nextPageToken: String(inicio + 2) }) });
  }
}
