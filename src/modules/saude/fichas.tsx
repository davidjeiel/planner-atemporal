import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import type { Valor } from '@/data/esquema';
import { salvar } from '@/data/repositorio';
import { base } from '@/data/leitura';
import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import { Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { simplificar } from '@/shared/texto';
import { Botao, Campo } from '@/shared/ui';
import { lerHorarios, lerSeries, paraRegistroDeSaude, SITUACOES_DA_CONSULTA, TIPOS_DE_CONSULTA, type Serie } from './saude';

export function FichaDeTreino(props: PropsDaFicha) {
  const hoje = useHoje();
  return (
    <Formulario
      {...props}
      entidade="treinos"
      campos={[
        { chave: 'titulo', rotulo: 'Treino', tipo: 'texto', obrigatorio: true },
        { chave: 'data_ref', rotulo: 'Dia', tipo: 'data', padrao: hoje, obrigatorio: true },
        { chave: 'hora', rotulo: 'Horário', tipo: 'hora' },
        { chave: 'duracao', rotulo: 'Duração em minutos', tipo: 'inteiro', min: 1, max: 1440 },
        { chave: 'modalidade', rotulo: 'Modalidade', tipo: 'texto', sugestoes: ['Musculação', 'Corrida', 'Caminhada', 'Ciclismo', 'Natação', 'Alongamento', 'Funcional'] },
        { chave: 'status', rotulo: 'Situação', tipo: 'opcoes', padrao: 'planejado', opcoes: [['planejado', 'Planejado'], ['feito', 'Feito']] },
        { chave: 'exercicios', rotulo: 'Exercícios', tipo: 'livre', conteudo: (v, mudar) => <Series valor={v} mudar={mudar} /> },
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
      ]}
    />
  );
}

const MEDIDAS = [['series', 'Séries'], ['repeticoes', 'Repetições'], ['carga', 'Carga (kg)'], ['minutos', 'Minutos']] as const;

function Series({ valor, mudar }: { valor: Valor; mudar: (v: Valor) => void }) {
  const { banco } = usePlanner();
  const catalogo = useRegistros('exercicios', base);
  const [novo, setNovo] = useState('');
  const series = lerSeries(valor);
  const gravar = (s: Serie[]) => mudar(s.length > 0 ? s.map((x) => ({ ...x })) : null);
  const trocar = (id: string, parte: Partial<Serie>) => gravar(series.map((s) => (s.id === id ? { ...s, ...parte } : s)));
  const acrescentar = async () => {
    const nome = novo.trim();
    if (!nome) return;
    // O nome pode já estar no catálogo, com outra acentuação ou maiúsculas.
    const existente = catalogo?.find((e) => simplificar(e.titulo) === simplificar(nome));
    const id = existente?.id ?? crypto.randomUUID();
    if (!existente) await salvar(banco, 'exercicios', id, { campos: { titulo: nome } });
    gravar([...series, { id: crypto.randomUUID(), exercicio: id, series: null, repeticoes: null, carga: null, minutos: null }]);
    setNovo('');
  };
  return (
    <div role="group" aria-label="Exercícios">
      <p className="mb-1 text-sm text-secundario">Exercícios</p>
      <ul className="grid gap-3">
        {series.map((s) => {
          const nome = catalogo?.find((e) => e.id === s.exercicio)?.titulo ?? 'Exercício removido';
          return (
            <li key={s.id} className="rounded-lg border border-borda p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 wrap-anywhere">{nome}</span>
                <button type="button" aria-label={`Remover ${nome}`} onClick={() => gravar(series.filter((x) => x.id !== s.id))} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario hover:text-texto">
                  <X size={16} aria-hidden />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MEDIDAS.map(([campo, rotulo]) => (
                  <Campo
                    key={campo}
                    rotulo={rotulo}
                    type="number"
                    min={0}
                    step={campo === 'carga' ? 0.5 : 1}
                    value={s[campo] ?? ''}
                    onChange={(e) => trocar(s.id, { [campo]: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })}
                  />
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex items-end gap-2">
        <Campo
          rotulo="Acrescentar exercício"
          className="flex-1"
          value={novo}
          sugestoes={(catalogo ?? []).map((e) => e.titulo)}
          onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            void acrescentar();
          }}
        />
        <Botao aria-label="Acrescentar" className="px-3" disabled={!novo.trim()} onClick={() => void acrescentar()}>
          <Plus size={18} aria-hidden />
        </Botao>
      </div>
    </div>
  );
}

export function FichaDeExercicio(props: PropsDaFicha) {
  return (
    <Formulario
      {...props}
      entidade="exercicios"
      campos={[
        { chave: 'titulo', rotulo: 'Exercício', tipo: 'texto', obrigatorio: true },
        { chave: 'grupo', rotulo: 'Grupo muscular ou tipo', tipo: 'texto', larga: true },
        { chave: 'notas', rotulo: 'Como fazer', tipo: 'area' },
      ]}
    />
  );
}

export function FichaDeConsulta(props: PropsDaFicha) {
  const { google_agenda, google_consultas } = usePlanner().preferencias;
  return (
    <Formulario
      {...props}
      entidade="consultas"
      campos={[
        { chave: 'titulo', rotulo: 'Consulta ou exame', tipo: 'texto', obrigatorio: true },
        { chave: 'tipo', rotulo: 'Tipo', tipo: 'opcoes', opcoes: Object.entries(TIPOS_DE_CONSULTA), padrao: 'consulta' },
        { chave: 'status', rotulo: 'Situação', tipo: 'opcoes', opcoes: Object.entries(SITUACOES_DA_CONSULTA), padrao: 'marcada' },
        { chave: 'data_ref', rotulo: 'Data', tipo: 'data' },
        { chave: 'hora', rotulo: 'Horário', tipo: 'hora' },
        { chave: 'duracao', rotulo: 'Duração em minutos', tipo: 'inteiro', min: 5, max: 1440, padrao: 60 },
        { chave: 'profissional', rotulo: 'Profissional', tipo: 'texto' },
        { chave: 'local', rotulo: 'Local', tipo: 'texto', larga: true },
        { chave: 'notas', rotulo: 'Notas e resultados', tipo: 'area' },
        ...(google_agenda && google_consultas
          ? [{ chave: 'titulo_aberto', rotulo: 'Mostrar o nome no Google Calendar', tipo: 'sim', detalhe: 'Desligado, aparece só "Compromisso".' } as const]
          : []),
      ]}
      validar={(v) => (v.hora && !v.data_ref ? 'Para ter horário, a consulta precisa de uma data.' : null)}
    />
  );
}

/** Uma medida, um medicamento ou um autocuidado, conforme o tipo guardado ou o pedido. */
export function FichaDeSaude(props: PropsDaFicha) {
  const hoje = useHoje();
  const registros = useRegistros('registros_saude', paraRegistroDeSaude);
  if (!registros) return null;
  const tipo = props.novo?.tipo ?? registros.find((r) => r.id === props.id)?.tipo;
  if (tipo === 'medida' || tipo === undefined) {
    const nomes = [...new Set(registros.filter((r) => r.tipo === 'medida').map((r) => r.titulo))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return (
      <Formulario
        {...props}
        entidade="registros_saude"
        campos={[
          { chave: 'titulo', rotulo: 'O que foi medido ou anotado', tipo: 'texto', obrigatorio: true, sugestoes: nomes },
          { chave: 'data_ref', rotulo: 'Data', tipo: 'data', padrao: hoje, obrigatorio: true },
          { chave: 'hora', rotulo: 'Horário', tipo: 'hora' },
          { chave: 'valor', rotulo: 'Valor', tipo: 'texto' },
          { chave: 'unidade', rotulo: 'Unidade', tipo: 'texto' },
          { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
        ]}
      />
    );
  }
  return (
    <Formulario
      {...props}
      entidade="registros_saude"
      campos={[
        { chave: 'titulo', rotulo: tipo === 'medicamento' ? 'Medicamento' : 'Autocuidado', tipo: 'texto', obrigatorio: true },
        ...(tipo === 'medicamento' ? [{ chave: 'dose', rotulo: 'Dose, como foi prescrita', tipo: 'texto', larga: true } as const] : []),
        { chave: 'data_ref', rotulo: 'Começa em', tipo: 'data', padrao: hoje, obrigatorio: true },
        { chave: 'data_fim', rotulo: 'Último dia (opcional)', tipo: 'data' },
        { chave: 'horarios', rotulo: 'Horários', tipo: 'livre', conteudo: (v, mudar) => <Horarios valor={v} mudar={mudar} /> },
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
      ]}
      validar={(v) => (v.data_fim && v.data_ref && v.data_fim < v.data_ref ? 'O último dia vem antes do primeiro.' : null)}
    />
  );
}

function Horarios({ valor, mudar }: { valor: Valor; mudar: (v: Valor) => void }) {
  const [novo, setNovo] = useState('');
  const horarios = lerHorarios(valor);
  const gravar = (h: string[]) => mudar(h.length > 0 ? h : null);
  const acrescentar = () => {
    if (!novo) return;
    gravar(lerHorarios([...horarios, novo]));
    setNovo('');
  };
  return (
    <div role="group" aria-label="Horários">
      <ul className="mb-2 flex flex-wrap gap-2 empty:hidden">
        {horarios.map((h) => (
          <li key={h}>
            <Botao aria-label={`Remover ${h}`} onClick={() => gravar(horarios.filter((x) => x !== h))}>
              {h} <X size={14} aria-hidden />
            </Botao>
          </li>
        ))}
      </ul>
      <div className="flex items-end gap-2">
        <Campo rotulo="Horário (sem nenhum, vale uma vez ao dia)" type="time" className="flex-1" value={novo} onChange={(e) => setNovo(e.target.value)} />
        <Botao disabled={!novo} onClick={acrescentar}>
          Acrescentar
        </Botao>
      </div>
    </div>
  );
}
