import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { emOrdem, GRUPOS, type Modulo } from '@/app/modulos';
import { baixar, emJson, exportar } from '@/data/exportacao';
import { PastasDoInstagram } from '@/modules/salvos/PastasDoInstagram';
import { dataEHora } from '@/shared/datas';
import { Aviso, Botao, Cartao, Dialogo, Interruptor, Pagina } from '@/shared/ui';
import { ROTULOS } from '@/sync/estado';
import { Aplicativo } from './Aplicativo';
import { Armazenamento } from './Armazenamento';
import { Calendario } from './Calendario';
import { Conflitos } from './Conflitos';
import { GoogleCalendar } from './GoogleCalendar';
import { gravarPreferencia } from './preferencias';

const DESTAQUES = [
  ['Lagoa', '#277E84'],
  ['Areia', '#C0A080'],
  ['Sálvia', '#8FAE8B'],
  ['Névoa', '#7FA3C7'],
  ['Lavanda', '#A592C9'],
  ['Coral', '#D98C73'],
] as const;

export function Configuracoes() {
  return (
    <Pagina titulo="Configurações" descricao="Conta, sincronização, calendário, aparência e dados.">
      <div className="grid gap-4">
        <Conflitos />
        <Sincronizacao />
        <GoogleCalendar />
        <Calendario />
        <PastasDoInstagram />
        <Aparencia />
        <Modulos />
        <Aplicativo />
        <Dados />
      </div>
    </Pagina>
  );
}

function Sincronizacao() {
  const { conta, estado, situacao, problema, sincronizador, conectar, conectando } = usePlanner();
  const [recriando, setRecriando] = useState(false);
  return (
    <Cartao titulo="Conta e sincronização">
      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-secundario">Conta</dt>
        <dd className="min-w-0 truncate">{conta.email}</dd>
        <dt className="text-secundario">Estado</dt>
        <dd>{ROTULOS[estado]}</dd>
        <dt className="text-secundario">Por enviar</dt>
        <dd>{situacao.pendentes === 1 ? '1 alteração' : `${situacao.pendentes} alterações`}</dd>
        <dt className="text-secundario">Última vez</dt>
        <dd>{situacao.ultima ? dataEHora(situacao.ultima) : 'Ainda não sincronizado'}</dd>
      </dl>
      {situacao.erro && (
        <div className="mb-4">
          <Aviso tipo="erro">{situacao.erro}</Aviso>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {situacao.autorizado ? (
          <Botao estilo="principal" disabled={situacao.sincronizando || !situacao.online} onClick={() => void sincronizador.executar()}>
            {situacao.sincronizando ? 'Sincronizando…' : 'Sincronizar agora'}
          </Botao>
        ) : (
          <Botao estilo="principal" disabled={conectando || !situacao.online || !situacao.configurado} onClick={conectar}>
            {conectando ? 'Aguardando o Google…' : 'Conectar ao Google'}
          </Botao>
        )}
        {problema === 'planilha-ausente' && <Botao onClick={() => setRecriando(true)}>Criar outra planilha</Botao>}
      </div>
      {!situacao.autorizado && (
        <p className="mt-3 text-sm text-secundario">
          Por segurança, a autorização do Google dura pouco e não fica gravada. Depois de recarregar o aplicativo, conecte de novo para sincronizar.
        </p>
      )}
      {recriando && (
        <Dialogo titulo="Criar outra planilha?" aoFechar={() => setRecriando(false)}>
          <p className="mb-5 text-secundario">
            A nova planilha receberá os dados guardados neste aparelho. O que só existia em outro aparelho, ou na planilha antiga, não estará nela.
          </p>
          <div className="flex justify-end gap-2">
            <Botao onClick={() => setRecriando(false)}>Cancelar</Botao>
            <Botao
              estilo="principal"
              onClick={() => {
                setRecriando(false);
                void sincronizador.executar({ recriar: true });
              }}
            >
              Criar planilha
            </Botao>
          </div>
        </Dialogo>
      )}
    </Cartao>
  );
}

function Aparencia() {
  const { banco, preferencias } = usePlanner();
  const atual = preferencias.destaque.toUpperCase();
  return (
    <Cartao titulo="Aparência">
      <Interruptor rotulo="Tema claro" ligado={preferencias.tema === 'claro'} aoMudar={(claro) => void gravarPreferencia(banco, 'tema', claro ? 'claro' : 'escuro')} />
      <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Cor de destaque">
        <span className="mr-2">Cor de destaque</span>
        {DESTAQUES.map(([nome, cor]) => (
          <button
            key={cor}
            type="button"
            aria-label={nome}
            aria-pressed={atual === cor}
            title={nome}
            onClick={() => void gravarPreferencia(banco, 'destaque', cor)}
            className="flex size-11 items-center justify-center rounded-full border-2 border-transparent aria-pressed:border-texto"
          >
            <span className="size-7 rounded-full" style={{ backgroundColor: cor }} />
          </button>
        ))}
        <label className="flex min-h-11 items-center gap-2 text-sm text-secundario">
          Outra
          <input type="color" value={preferencias.destaque} onChange={(e) => void gravarPreferencia(banco, 'destaque', e.target.value)} className="h-9 w-12 rounded border border-borda bg-fundo" />
        </label>
      </div>
    </Cartao>
  );
}

function Modulos() {
  const { banco, preferencias } = usePlanner();
  const { modulos_desligados: desligados, menu_ordem } = preferencias;
  const trocar = (modulos: readonly Modulo[], i: number, n: -1 | 1) => {
    const ids = modulos.map((m) => m.id);
    const [a, b] = [ids[i], ids[i + n]];
    if (!a || !b) return;
    [ids[i], ids[i + n]] = [b, a];
    void gravarPreferencia(banco, 'menu_ordem', [...menu_ordem.filter((id) => !ids.includes(id)), ...ids]);
  };
  return (
    <Cartao titulo="Módulos e menu">
      <p className="mb-2 text-sm text-secundario">Desligar um módulo só o esconde do menu; seus dados são mantidos. As setas mudam a ordem dentro de cada grupo.</p>
      <div className="grid gap-x-8 gap-y-3 lg:grid-cols-2">
        {GRUPOS.slice(1, -1).map((g) => {
          const modulos = emOrdem(g.modulos, menu_ordem);
          return (
            <section key={g.nome} aria-label={g.nome}>
              <h3 className="text-sm text-secundario">{g.nome}</h3>
              <ul>
                {modulos.map((m, i) => (
                  <li key={m.id} className="flex items-center">
                    <button type="button" aria-label={`Subir ${m.nome}`} disabled={i === 0} onClick={() => trocar(modulos, i, -1)} className="flex h-11 w-9 items-center justify-center rounded-lg text-secundario hover:text-texto disabled:opacity-30">
                      <ArrowUp size={16} aria-hidden />
                    </button>
                    <button type="button" aria-label={`Descer ${m.nome}`} disabled={i === modulos.length - 1} onClick={() => trocar(modulos, i, 1)} className="flex h-11 w-9 items-center justify-center rounded-lg text-secundario hover:text-texto disabled:opacity-30">
                      <ArrowDown size={16} aria-hidden />
                    </button>
                    <div className="min-w-0 flex-1">
                      <Interruptor
                        rotulo={m.nome}
                        ligado={!desligados.includes(m.id)}
                        aoMudar={(ligado) => void gravarPreferencia(banco, 'modulos_desligados', ligado ? desligados.filter((id) => id !== m.id) : [...desligados, m.id].sort())}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Cartao>
  );
}

function Dados() {
  const { banco, situacao, sair } = usePlanner();
  const navegar = useNavigate();
  const [saindo, setSaindo] = useState(false);
  const [apagar, setApagar] = useState(false);
  const emRisco = apagar && situacao.pendentes > 0;
  const baixarCopia = async () => baixar(`planner-atemporal-${new Date().toISOString().slice(0, 10)}.json`, emJson(await exportar(banco)));
  return (
    <Cartao titulo="Seus dados">
      <p className="mb-4 text-sm text-secundario">
        Exporte seus dados, guarde cópias no Google Drive e restaure uma delas quando precisar.
      </p>
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => void navegar('/configuracoes/copias')}>Cópias de segurança</Botao>
        <Botao onClick={() => setSaindo(true)}>Sair desta conta</Botao>
      </div>
      <Armazenamento />
      {saindo && (
        <Dialogo titulo="Sair desta conta?" aoFechar={() => setSaindo(false)}>
          <p className="mb-3 text-secundario">Seus dados continuam no Google Drive. Neste aparelho, você decide.</p>
          <label className="mb-4 flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={apagar} onChange={(e) => setApagar(e.target.checked)} className="size-5 accent-(--destaque-texto)" />
            Apagar os dados deste aparelho
          </label>
          {emRisco && (
            <div className="mb-4">
              <Aviso tipo="erro">
                Há {situacao.pendentes === 1 ? '1 alteração que ainda não foi enviada' : `${situacao.pendentes} alterações que ainda não foram enviadas`} ao Google. Apagar agora as perde. Sincronize ou exporte antes.
              </Aviso>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => setSaindo(false)}>Cancelar</Botao>
            {emRisco && <Botao onClick={() => void baixarCopia()}>Exportar antes</Botao>}
            <Botao estilo={apagar ? 'perigo' : 'principal'} onClick={() => void sair({ apagarDados: apagar })}>
              {emRisco ? 'Apagar mesmo assim' : 'Sair'}
            </Botao>
          </div>
        </Dialogo>
      )}
    </Cartao>
  );
}
