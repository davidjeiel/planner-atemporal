import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { gravarContaLocal, lerContaLocal } from '@/auth/conta-local';
import { Autorizacao, carregarGoogle, ErroEntrada, ESCOPO_AGENDA, ESCOPOS_LEITURA, type Conta, type FalhaEntrada } from '@/auth/google';
import { BancoLocal } from '@/data/banco';
import { usePreferencias } from '@/modules/configuracoes/preferencias';
import { calcularEstado } from '@/sync/estado';
import { MENSAGEM_DOS_ANEXOS, MENSAGENS, MENSAGENS_DA_AGENDA, Sincronizador } from '@/sync/sincronizador';
import { Abrindo } from './Abrindo';
import { AvisoFlutuante } from './AvisoFlutuante';
import { ContextoPlanner } from './contexto';
import { Entrada } from './Entrada';
import { Rotas } from './Rotas';
import { aplicarAparencia } from './tema';

const CLIENTE_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const autorizacao = new Autorizacao(CLIENTE_ID ?? '');

const FALHAS: Record<FalhaEntrada, string> = {
  'janela-fechada': 'A janela do Google foi fechada antes de terminar. Tente de novo quando quiser.',
  'janela-bloqueada': 'O navegador bloqueou a janela do Google. Permita janelas deste site e tente de novo.',
  'permissao-negada': 'Sem a permissão do Google Drive, o planner não tem onde guardar seus dados. Tente de novo e mantenha a opção marcada.',
  'sem-conexao': 'Não foi possível falar com o Google. Confira sua internet.',
  desconhecida: 'O Google não concluiu a entrada. Tente de novo em instantes.',
};

export function App() {
  const [conta, setConta] = useState(lerContaLocal);
  const [conectando, setConectando] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);

  useEffect(() => {
    // Sem internet, o script é pedido de novo no próximo toque em Conectar.
    if (CLIENTE_ID) carregarGoogle().catch(() => undefined);
  }, []);

  /** Devolve true se a mesma conta autorizou tudo o que foi pedido. */
  const conectar = useCallback(async (extras: readonly string[] = []) => {
    setConectando(true);
    setFalha(null);
    try {
      const nova = await autorizacao.entrar(conta?.email, extras);
      gravarContaLocal(nova);
      // Escolher outra conta abre outro banco local; os dados das duas nunca se misturam.
      setConta((atual) => (atual?.id === nova.id && atual.email === nova.email && atual.nome === nova.nome ? atual : nova));
      void navigator.storage?.persist?.();
      return nova.id === conta?.id && extras.every((e) => autorizacao.temEscopo(e));
    } catch (erro) {
      setFalha(FALHAS[erro instanceof ErroEntrada ? erro.motivo : 'desconhecida']);
      return false;
    } finally {
      setConectando(false);
    }
  }, [conta]);

  const sair = useCallback(() => {
    autorizacao.invalidar();
    gravarContaLocal(null);
    setConta(null);
  }, []);

  return (
    <>
      {conta ? (
        <ContaAberta key={conta.id} conta={conta} conectar={conectar} conectando={conectando} aoSair={sair} />
      ) : (
        <Entrada configurado={Boolean(CLIENTE_ID)} conectar={() => void conectar()} conectando={conectando} />
      )}
      <AvisoFlutuante mensagem={falha} aoFechar={() => setFalha(null)} />
    </>
  );
}

const observarRede = (aviso: () => void) => {
  window.addEventListener('online', aviso);
  window.addEventListener('offline', aviso);
  return () => {
    window.removeEventListener('online', aviso);
    window.removeEventListener('offline', aviso);
  };
};
const observarAutorizacao = (aviso: () => void) => autorizacao.observar(aviso);

function ContaAberta({ conta, conectar, conectando, aoSair }: { conta: Conta; conectar: (extras?: readonly string[]) => Promise<boolean>; conectando: boolean; aoSair: () => void }) {
  const [banco] = useState(() => new BancoLocal(conta.id));
  const [sincronizador] = useState(() => new Sincronizador(banco, autorizacao));
  const preferencias = usePreferencias(banco);
  const motor = useSyncExternalStore(sincronizador.observar, sincronizador.estado);
  const online = useSyncExternalStore(observarRede, () => navigator.onLine);
  const autorizado = useSyncExternalStore(observarAutorizacao, () => autorizacao.token() !== null);
  const fila = useLiveQuery(
    async () => ({
      // Contagens exatas usam só o índice. Com notEqual, o Dexie percorreria registro por registro.
      pendentes: (await Promise.all([
        ...(['pendente', 'enviando'] as const).map((envio) => banco.revisoes.where({ envio }).count()),
        ...(['enviar', 'recuperar', 'descartar'] as const).map((estado) => banco.arquivos.where({ estado }).count()),
      ])).reduce((soma, n) => soma + n, 0),
      conflitos: await banco.registros.where({ conflito: 1 }).count(),
      ultima: (await banco.lerMeta<string>('ultima_sincronizacao')) ?? null,
    }),
    [banco],
  );

  // Reconectar pede de novo o que o usuário já ligou, para a autorização valer para tudo.
  const autorizar = useCallback(
    (extras: readonly string[] = []) =>
      conectar([
        ...new Set([
          ...(preferencias?.google_agenda ? [ESCOPO_AGENDA] : []),
          ...(preferencias?.google_leitura.length ? ESCOPOS_LEITURA : []),
          ...extras,
        ]),
      ]),
    [conectar, preferencias],
  );

  useEffect(() => sincronizador.iniciar(), [sincronizador]);
  useEffect(() => {
    if (autorizado) void sincronizador.executar();
  }, [autorizado, sincronizador]);
  useEffect(() => {
    if (preferencias) aplicarAparencia(preferencias);
  }, [preferencias]);

  const sair = useCallback(
    async ({ apagarDados }: { apagarDados: boolean }) => {
      if (apagarDados) await banco.delete();
      else banco.close();
      aoSair();
    },
    [banco, aoSair],
  );

  const planner = useMemo(() => {
    if (!preferencias || !fila) return null;
    const situacao = {
      configurado: Boolean(CLIENTE_ID),
      online,
      autorizado,
      sincronizando: motor.sincronizando,
      erro: motor.problema ? MENSAGENS[motor.problema] : motor.agenda ? MENSAGENS_DA_AGENDA[motor.agenda] : motor.anexos ? MENSAGEM_DOS_ANEXOS : null,
      ...fila,
    };
    return { conta, banco, preferencias, sincronizador, situacao, estado: calcularEstado(situacao), problema: motor.problema, problemaDaAgenda: motor.agenda, problemaDasSugestoes: motor.sugestoes, conectar: () => void autorizar(), autorizar, conectando, sair };
  }, [preferencias, fila, online, autorizado, motor, conta, banco, sincronizador, autorizar, conectando, sair]);

  if (!planner) return <Abrindo banco={banco} />;
  return (
    <ContextoPlanner value={planner}>
      <Rotas />
    </ContextoPlanner>
  );
}
