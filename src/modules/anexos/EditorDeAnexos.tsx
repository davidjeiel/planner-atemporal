import { useId, useState } from 'react';
import { Download, FileText, Plus, X } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import type { NomeEntidade } from '@/data/esquema';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { ehImagem, excluirAnexo, nomeDoTamanho, preparar, type Anexo, type Preparado } from './anexos';
import { Foto, Imagem } from './Foto';
import { useAnexosPorDono } from './useAnexos';

interface Props {
  dono: NomeEntidade;
  donoId: string;
  rotulo: string;
  soImagens?: boolean;
  maximo?: number;
  /** Escolhidos nesta tela. Só são guardados quando o formulário é salvo. */
  novos: readonly Preparado[];
  setNovos: (novos: Preparado[]) => void;
}

export function EditorDeAnexos({ dono, donoId, rotulo, soImagens = false, maximo = 30, novos, setNovos }: Props) {
  const { banco } = usePlanner();
  const id = useId();
  const [erro, setErro] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const guardados = useAnexosPorDono(dono)?.get(donoId) ?? [];
  const cabem = maximo - guardados.length - novos.length;

  const escolher = async (arquivos: File[]) => {
    setErro(arquivos.length > cabem ? `Cabem só mais ${cabem} aqui; os demais ficaram de fora.` : null);
    setPreparando(true);
    const prontos: Preparado[] = [];
    // Um por vez: várias fotos grandes abertas juntas esgotam a memória de um celular.
    for (const a of arquivos.slice(0, cabem)) {
      try {
        prontos.push(await preparar(a, soImagens));
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.');
      }
    }
    setNovos([...novos, ...prontos]);
    setPreparando(false);
  };

  return (
    <div role="group" aria-label={rotulo}>
      <p className="mb-1 text-sm text-secundario">{rotulo}</p>
      <ul className="mb-2 grid gap-2">
        {guardados.map((a) => (
          <li key={a.id} className="flex items-center gap-3">
            {ehImagem(a) ? <Foto anexo={a} alt="" className="size-14 shrink-0 overflow-hidden rounded-lg object-cover" /> : <FileText size={20} aria-hidden className="shrink-0 text-secundario" />}
            <NomeDoAnexo nome={a.nome} tamanho={a.tamanho} />
            <Baixar anexo={a} />
            <BotaoExcluir rotulo="Remover" nome={a.nome} aoExcluir={() => void excluirAnexo(banco, a.id)} />
          </li>
        ))}
        {novos.map((a) => (
          <li key={a.id} className="flex items-center gap-3">
            {a.mini ? <Imagem dados={a.mini} tipo="image/jpeg" alt="" className="size-14 shrink-0 rounded-lg object-cover" /> : <FileText size={20} aria-hidden className="shrink-0 text-secundario" />}
            <NomeDoAnexo nome={a.nome} tamanho={a.dados.byteLength} />
            <button type="button" aria-label={`Tirar ${a.nome}`} onClick={() => setNovos(novos.filter((n) => n.id !== a.id))} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario hover:text-texto">
              <X size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {cabem > 0 && (
        <label htmlFor={id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borda bg-cartao px-4 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--destaque-texto) hover:border-secundario">
          <Plus size={18} aria-hidden /> {preparando ? 'Preparando…' : soImagens ? (maximo === 1 ? 'Escolher imagem' : 'Escolher fotos') : 'Escolher arquivos'}
          <input
            id={id}
            type="file"
            multiple={maximo > 1}
            disabled={preparando}
            {...(soImagens ? { accept: 'image/jpeg,image/png,image/webp,image/gif' } : {})}
            className="sr-only"
            onChange={(e) => {
              const arquivos = [...(e.target.files ?? [])];
              // Sem isto, escolher de novo o mesmo arquivo não avisaria nada.
              e.target.value = '';
              if (arquivos.length > 0) void escolher(arquivos);
            }}
          />
        </label>
      )}
      {erro && <p role="alert" className="mt-2 text-sm text-erro">{erro}</p>}
    </div>
  );
}

const NomeDoAnexo = ({ nome, tamanho }: { nome: string; tamanho: number }) => (
  <span className="min-w-0 flex-1 text-sm">
    <span className="block truncate">{nome}</span>
    <span className="text-xs text-secundario">{nomeDoTamanho(tamanho)}</span>
  </span>
);

/** Entrega o arquivo ao aparelho, sem nunca abri-lo dentro do app: o conteúdo pode não ser confiável. */
function Baixar({ anexo }: { anexo: Anexo }) {
  const { banco, sincronizador, situacao } = usePlanner();
  const [falhou, setFalhou] = useState(false);
  const baixar = async () => {
    try {
      const dados = (await banco.arquivos.get(anexo.id))?.dados ?? (anexo.driveId && situacao.autorizado ? await sincronizador.baixar(anexo.driveId) : null);
      if (!dados) return setFalhou(true);
      const endereco = URL.createObjectURL(new Blob([dados], { type: 'application/octet-stream' }));
      const link = document.createElement('a');
      link.href = endereco;
      link.download = anexo.nome || 'arquivo';
      link.click();
      setTimeout(() => URL.revokeObjectURL(endereco), 10_000);
      setFalhou(false);
    } catch {
      setFalhou(true);
    }
  };
  return (
    <>
      {falhou && <span role="alert" className="text-xs text-erro">Conecte ao Google para baixar</span>}
      <button type="button" aria-label={`Baixar ${anexo.nome}`} onClick={() => void baixar()} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario hover:text-texto">
        <Download size={16} aria-hidden />
      </button>
    </>
  );
}
