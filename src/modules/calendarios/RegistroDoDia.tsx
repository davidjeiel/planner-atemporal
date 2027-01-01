import { Minus, Plus } from 'lucide-react';
import { horaValida, minutos, paraHora, type Dia } from '@/shared/datas';
import { gravarLista, lerLista } from '@/shared/listas';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { Aviso, Botao, Campo, Cartao } from '@/shared/ui';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { useRegistro } from '@/shared/useRegistro';
import { AvisoDeConflito } from './Planejamento';

const HUMOR = ['Muito ruim', 'Ruim', 'Neutro', 'Bom', 'Muito bom'];
const ENERGIA = ['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'];
const SONO = ['Péssimo', 'Ruim', 'Regular', 'Bom', 'Ótimo'];
const COPO = 250;

/** Use key={dia}. Cada parte ocupa um lugar da grade-do-dia. */
export function RegistroDoDia({ dia }: { dia: Dia }) {
  const { pronto, valores, alterar, ligar, erro, conflito } = useRegistro('registros_diarios', dia, dia);
  if (!pronto) return null;
  const numero = (campo: string) => (typeof valores[campo] === 'number' ? valores[campo] : null);
  const agua = numero('agua_ml') ?? 0;
  const sono = numero('sono_minutos');
  const prioridades = lerLista(valores.prioridades);
  return (
    <>
      <div className="grid gap-4 lg:[grid-area:prioridades]">
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        {conflito && <AvisoDeConflito />}
        <Cartao titulo="Três prioridades">
          <ListaEditavel rotulo="Prioridades do dia" itens={prioridades} maximo={3} exemplo="Acrescentar prioridade" aoMudar={(i) => alterar({ prioridades: gravarLista(i) })} />
        </Cartao>
      </div>
      <div className="lg:[grid-area:estou]">
        <Cartao titulo="Como estou">
          <div className="grid gap-4">
            <Escala rotulo="Humor" niveis={HUMOR} valor={numero('humor')} aoMudar={(humor) => alterar({ humor })} />
            <Escala rotulo="Energia" niveis={ENERGIA} valor={numero('energia')} aoMudar={(energia) => alterar({ energia })} />
            <Escala rotulo="Qualidade do sono" niveis={SONO} valor={numero('sono_qualidade')} aoMudar={(sono_qualidade) => alterar({ sono_qualidade })} />
            <Campo
              rotulo="Duração do sono (horas e minutos)"
              type="time"
              value={sono === null ? '' : paraHora(sono)}
              onChange={(e) => alterar({ sono_minutos: horaValida(e.target.value) ? minutos(e.target.value) : null })}
            />
            <div className="flex items-center justify-between gap-2" role="group" aria-label="Água">
              <div>
                <p className="text-sm text-secundario">Água</p>
                <p aria-live="polite">{agua.toLocaleString('pt-BR')} ml</p>
              </div>
              <div className="flex gap-2">
                <Botao aria-label={`Tirar ${COPO} ml`} className="px-3" disabled={agua === 0} onClick={() => alterar({ agua_ml: Math.max(0, agua - COPO) || null })}>
                  <Minus size={18} aria-hidden />
                </Botao>
                <Botao aria-label={`Somar ${COPO} ml`} className="px-3" onClick={() => alterar({ agua_ml: agua + COPO })}>
                  <Plus size={18} aria-hidden />
                </Botao>
              </div>
            </div>
          </div>
        </Cartao>
      </div>
      <div className="@container lg:[grid-area:escrita]">
        <Cartao titulo="Escrita do dia">
          {/* Lado a lado quando cabem, com Notas da altura de Diário. */}
          <div className="grid gap-3 @xl:grid-cols-2 @xl:[&>:first-child_[role=textbox]]:min-h-45!">
            <EditorDeTexto rotulo="Notas" {...ligar('notas')} />
            <EditorDeTexto rotulo="Diário" rows={6} {...ligar('diario')} />
            <EditorDeTexto rotulo="Gratidão" {...ligar('gratidao')} />
            <EditorDeTexto rotulo="Revisão do dia" {...ligar('revisao')} />
          </div>
        </Cartao>
      </div>
    </>
  );
}

function Escala({ rotulo, niveis, valor, aoMudar }: { rotulo: string; niveis: readonly string[]; valor: number | null; aoMudar: (valor: number | null) => void }) {
  return (
    <div role="group" aria-label={rotulo}>
      <div className="mb-1 flex justify-between gap-2 text-sm">
        <span className="text-secundario">{rotulo}</span>
        <span>{valor ? niveis[valor - 1] : ''}</span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {niveis.map((nome, i) => (
          <button
            key={nome}
            type="button"
            aria-label={nome}
            aria-pressed={valor === i + 1}
            title={nome}
            onClick={() => aoMudar(valor === i + 1 ? null : i + 1)}
            className="min-h-11 rounded-lg border border-borda bg-fundo text-sm aria-pressed:border-destaque aria-pressed:bg-destaque aria-pressed:text-sobre-destaque"
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
