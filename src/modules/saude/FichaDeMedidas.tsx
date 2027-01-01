import { useEffect, useRef, useState } from 'react';
import { usePlanner } from '@/app/contexto';
import type { Valor } from '@/data/esquema';
import { excluir, salvar, salvarVarios } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import type { PropsDaFicha } from '@/modules/formularios/Formulario';
import { Ausente, EmConflito } from '@/modules/tarefas/FormularioDeTarefa';
import { dataCurta, diaValido, type Dia } from '@/shared/datas';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { Aviso, Botao, Campo } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { Corpo } from './Corpo';
import { CHAVES_DAS_PARTES, escreverMedida, INFORMADAS, lerMedida, NOMES_DAS_MEDIDAS, paraMedidas, PARTES, type Informada, type Medidas, type Parte } from './medidas';

type Escritos = Partial<Record<Informada | 'notas', string>>;

/**
 * Ao registrar (novo), a data escolhe o dia: se ele já tem medidas, elas aparecem
 * e o que for digitado as completa. Ao editar, mudar a data move o registro.
 */
export function FichaDeMedidas({ id, novo, aoFechar }: PropsDaFicha) {
  const hoje = useHoje();
  const lista = useRegistros('medidas', paraMedidas);
  if (!lista) return null;
  const original = novo ? null : lista.find((m) => m.id === id);
  if (original === undefined) return <Ausente aoFechar={aoFechar} />;
  const inicial = original ? original.id : diaValido(novo?.data_ref) ? novo.data_ref : hoje;
  const foco = typeof novo?.foco === 'string' ? novo.foco : novo ? 'peso' : null;
  return <Campos lista={lista} original={original} inicial={inicial} foco={foco} aoFechar={aoFechar} />;
}

function Campos({ lista, original, inicial, foco, aoFechar }: { lista: readonly Medidas[]; original: Medidas | null; inicial: Dia; foco: string | null; aoFechar: () => void }) {
  const { banco } = usePlanner();
  const [data, setData] = useState<string>(inicial);
  // Só o que foi mexido: o resto continua vindo do registro.
  const [escritos, setEscritos] = useState<Escritos>({});
  const [escolhida, setEscolhida] = useState<Parte | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const focar = (chave: string) => formulario.current?.querySelector<HTMLElement>(`[name="${chave}"]`)?.focus();
  useEffect(() => {
    if (foco) focar(foco);
  }, [foco]);

  const doDia = original ?? lista.find((m) => m.id === data) ?? null;
  const mostrado = (c: Informada) => escritos[c] ?? escreverMedida(doDia?.valores[c]);
  const mudar = (c: Informada | 'notas', v: string) => setEscritos((e) => ({ ...e, [c]: v }));
  const campo = (c: Informada) => ({ name: c, value: mostrado(c), inputMode: 'decimal', autoComplete: 'off', onChange: (e: { target: { value: string } }) => mudar(c, e.target.value) }) as const;
  const notas = escritos.notas ?? doDia?.notas ?? '';

  const enviar = async () => {
    if (!diaValido(data)) return setErro('Confira a data.');
    if (original && data !== original.id && lista.some((m) => m.id === data)) return setErro(`Já há medidas em ${dataCurta(data)}. Abra as daquele dia para completar.`);
    const lidos: Record<string, Valor> = {};
    for (const c of INFORMADAS) {
      const v = lerMedida(c, mostrado(c));
      if (v === undefined) {
        focar(c);
        return setErro(`Confira o campo "${NOMES_DAS_MEDIDAS[c]}".`);
      }
      lidos[c] = v;
    }
    if (INFORMADAS.every((c) => lidos[c] === null)) return setErro('Preencha pelo menos uma medida.');
    const tudo = { ...lidos, notas: notas.trim() || null };
    setGravando(true);
    try {
      if (doDia && doDia.id === data) {
        await salvar(banco, 'medidas', data, { campos: Object.fromEntries(Object.entries(tudo).filter(([c]) => c in escritos)) });
      } else {
        await salvarVarios(banco, [
          // Um dia excluído antes pode voltar, então todos os campos são gravados, inclusive os vazios.
          { entidade: 'medidas', id: data, alteracao: { data_ref: data, excluido: false, campos: tudo } },
          ...(original ? [{ entidade: 'medidas' as const, id: original.id, alteracao: { excluido: true } }] : []),
        ]);
      }
      aoFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setGravando(false);
    }
  };

  return (
    <form
      ref={formulario}
      noValidate
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
    >
      {doDia?.conflito && <EmConflito aoFechar={aoFechar} />}
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
        <Campo rotulo="Data" type="date" className="col-span-2 sm:col-span-1" value={data} onChange={(e) => setData(e.target.value)} />
        <Campo rotulo="Peso (kg)" {...campo('peso')} />
        <Campo rotulo="Gordura (%)" {...campo('gordura')} />
      </div>
      {!original && doDia && (
        <p role="status" className="text-sm text-secundario">
          Este dia já tem medidas. O que você mudar aqui completa o que já estava.
        </p>
      )}
      <div role="group" aria-label="Medidas em centímetros">
        <p className="mb-2 text-sm text-secundario">Medidas em centímetros. Preencha só as que quiser: o lado esquerdo do desenho é o seu lado esquerdo, como em um espelho.</p>
        <Corpo
          medidas={new Set(CHAVES_DAS_PARTES.filter((p) => mostrado(p).trim()))}
          escolhida={escolhida}
          aoTocar={focar}
          rotulo={(p) => (
            <label className="block">
              <span className="block text-xs/4 text-secundario">{PARTES[p]}</span>
              <input {...campo(p)} onFocus={() => setEscolhida(p)} onBlur={() => setEscolhida(null)} className="h-9 w-full rounded-lg border border-borda bg-fundo px-2 text-texto" />
            </label>
          )}
        />
      </div>
      <EditorDeTexto rotulo="Notas" value={notas} onChange={(e) => mudar('notas', e.target.value)} />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className="flex flex-wrap justify-end gap-2">
        {original && <BotaoExcluir aoExcluir={() => void excluir(banco, 'medidas', original.id).then(aoFechar)} />}
        <Botao onClick={aoFechar}>Cancelar</Botao>
        <Botao type="submit" estilo="principal" disabled={gravando}>
          Salvar
        </Botao>
      </div>
    </form>
  );
}
