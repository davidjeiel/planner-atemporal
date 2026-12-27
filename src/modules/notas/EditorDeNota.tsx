import { useCallback, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Pin, PinOff, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import type { Valor } from '@/data/esquema';
import { excluir, salvar } from '@/data/repositorio';
import { Aviso, Botao, Campo, Dialogo, Pagina, Vazio } from '@/shared/ui';
import { useRascunho } from '@/shared/useRascunho';
import { lerEtiquetas } from '@/shared/texto';
import { useRegistros } from '@/data/useRegistros';
import { paraNota } from './notas';

export function EditorDeNota() {
  const { id = '' } = useParams();
  // A chave recria o editor ao trocar de nota: um rascunho nunca passa para outra.
  return <Editor key={id} id={id} />;
}

interface Campos {
  titulo: string;
  texto: string;
  etiquetas: string;
  categoria: string;
  fixada: boolean;
}

function Editor({ id }: { id: string }) {
  const { banco } = usePlanner();
  const navegar = useNavigate();
  const [excluindo, setExcluindo] = useState(false);
  const registro = useLiveQuery(async () => (await banco.registros.get(['notas', id])) ?? null, [banco, id]);
  const gravar = useCallback(
    ({ etiquetas, ...resto }: Partial<Campos>) => {
      const campos: Record<string, Valor> = { ...resto };
      if (etiquetas !== undefined) campos.etiquetas = lerEtiquetas(etiquetas);
      return salvar(banco, 'notas', id, { campos });
    },
    [banco, id],
  );
  const categorias = [...new Set((useRegistros('notas', paraNota) ?? []).map((n) => n.categoria).filter(Boolean))];
  const { rascunho, alterar, salvarJa, erro } = useRascunho<Campos>(gravar);

  if (registro === undefined) return null;
  if (registro?.excluido) {
    return (
      <Pagina titulo="Nota excluída" descricao="Esta nota não está mais disponível.">
        <Vazio acao={<Link to="/notas" className="text-destaque-texto underline">Ver as outras notas</Link>}>Ela foi excluída aqui ou em outro aparelho.</Vazio>
      </Pagina>
    );
  }
  const nota = registro && paraNota(registro);
  const campos: Campos = {
    titulo: nota?.titulo ?? '',
    texto: nota?.texto ?? '',
    etiquetas: nota?.etiquetas.join(', ') ?? '',
    categoria: nota?.categoria ?? '',
    fixada: nota?.fixada ?? false,
    ...rascunho,
  };

  return (
    <Pagina
      titulo={nota ? 'Nota' : 'Nova nota'}
      descricao="O que você escreve é salvo sozinho."
      acoes={
        <div className="flex gap-2">
          <Botao onClick={() => void navegar('/notas')}>
            <ArrowLeft size={18} aria-hidden /> Notas
          </Botao>
          <Botao aria-pressed={campos.fixada} onClick={() => alterar({ fixada: !campos.fixada })} disabled={!nota}>
            {campos.fixada ? <PinOff size={18} aria-hidden /> : <Pin size={18} aria-hidden />}
            {campos.fixada ? 'Desafixar' : 'Fixar'}
          </Botao>
          <Botao estilo="perigo" onClick={() => setExcluindo(true)} disabled={!nota} aria-label="Excluir nota">
            <Trash2 size={18} aria-hidden />
          </Botao>
        </div>
      }
    >
      <div className="grid gap-4">
        {erro && <Aviso tipo="erro">{erro} O texto continua nesta tela; reduza-o para salvar.</Aviso>}
        {nota?.conflito && (
          <Aviso>
            Esta nota foi editada em dois aparelhos ao mesmo tempo.{' '}
            <Link to="/configuracoes" className="underline">
              Escolher o que manter
            </Link>
          </Aviso>
        )}
        <Campo rotulo="Título" value={campos.titulo} onChange={(e) => alterar({ titulo: e.target.value })} onBlur={() => void salvarJa()} />
        <div>
          <label htmlFor="texto-da-nota" className="mb-1 block text-sm text-secundario">
            Texto
          </label>
          <textarea
            id="texto-da-nota"
            value={campos.texto}
            onChange={(e) => alterar({ texto: e.target.value })}
            onBlur={() => void salvarJa()}
            rows={14}
            className="w-full rounded-lg border border-borda bg-fundo p-3 leading-relaxed"
          />
        </div>
        <Campo rotulo="Categoria" sugestoes={categorias} value={campos.categoria} onChange={(e) => alterar({ categoria: e.target.value })} onBlur={() => void salvarJa()} autoComplete="off" />
        <Campo rotulo="Etiquetas, separadas por vírgula" value={campos.etiquetas} onChange={(e) => alterar({ etiquetas: e.target.value })} onBlur={() => void salvarJa()} />
      </div>
      {excluindo && (
        <Dialogo titulo="Excluir esta nota?" aoFechar={() => setExcluindo(false)}>
          <p className="mb-5 text-secundario">Ela deixará de aparecer em todos os seus aparelhos.</p>
          <div className="flex justify-end gap-2">
            <Botao onClick={() => setExcluindo(false)}>Cancelar</Botao>
            <Botao
              estilo="perigo"
              onClick={() => {
                void excluir(banco, 'notas', id).then(() => navegar('/notas'));
              }}
            >
              Excluir
            </Botao>
          </div>
        </Dialogo>
      )}
    </Pagina>
  );
}
