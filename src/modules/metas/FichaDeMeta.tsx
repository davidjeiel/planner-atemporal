import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import { paraReserva } from '@/modules/financas/financas';
import { useAreas } from '@/modules/formularios/areas';
import { Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { Campo } from '@/shared/ui';
import { INDICADORES, TIPOS_DE_META } from './metas';

export function FichaDeMeta(props: PropsDaFicha) {
  const hoje = useHoje();
  const areas = useAreas();
  const reservas = useRegistros('reservas', paraReserva);
  if (!reservas) return null;
  const ano = hoje.slice(0, 4);
  return (
    <Formulario
      {...props}
      entidade="metas"
      validar={(v) => {
        if (v.tipo === 'anual' && !/^(19|20|21)\d{2}$/.test(String(v.periodo))) return 'Informe um ano com quatro algarismos.';
        if (v.tipo === 'mensal' && !/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(String(v.periodo))) return 'Escolha o mês da meta.';
        return null;
      }}
      campos={[
        { chave: 'titulo', rotulo: 'Meta', tipo: 'texto', obrigatorio: true },
        { chave: 'tipo', rotulo: 'Tipo', tipo: 'opcoes', opcoes: Object.entries(TIPOS_DE_META), padrao: 'anual' },
        {
          chave: 'periodo', rotulo: 'Período', tipo: 'livre', padrao: ano, visivel: (v) => v.tipo !== 'longo',
          // Um ano ou um mês, na mesma coluna: 2027 ou 2027-03.
          conteudo: (v, mudar, tela) =>
            tela.tipo === 'mensal' ? (
              <Campo rotulo="Mês" type="month" value={typeof v === 'string' && v.length === 7 ? v : ''} onChange={(e) => mudar(e.target.value)} />
            ) : (
              <Campo rotulo="Ano" type="number" min={1900} max={2199} value={typeof v === 'string' ? v.slice(0, 4) : ''} onChange={(e) => mudar(e.target.value)} />
            ),
        },
        { chave: 'data_ref', rotulo: 'Prazo', tipo: 'data' },
        { chave: 'area', rotulo: 'Área da vida', tipo: 'texto', sugestoes: areas },
        { chave: 'criterio', rotulo: 'Como vou saber que consegui', tipo: 'area' },
        { chave: 'indicador', rotulo: 'Progresso medido por', tipo: 'opcoes', opcoes: Object.entries(INDICADORES), padrao: 'etapas', larga: true },
        { chave: 'alvo', rotulo: 'Número a alcançar', tipo: 'decimal', min: 0.000001, obrigatorio: true, visivel: (v) => v.indicador === 'numero' },
        { chave: 'atual', rotulo: 'Número atual', tipo: 'decimal', visivel: (v) => v.indicador === 'numero' },
        { chave: 'unidade', rotulo: 'Unidade', tipo: 'texto', visivel: (v) => v.indicador === 'numero' },
        {
          chave: 'reserva_id', rotulo: 'Reserva financeira', tipo: 'opcoes', obrigatorio: true, visivel: (v) => v.indicador === 'reserva',
          opcoes: [['', reservas.length > 0 ? 'Escolha' : 'Crie uma em Finanças'], ...reservas.map((r) => [r.id, r.titulo] as const)],
        },
        { chave: 'descricao', rotulo: 'Descrição', tipo: 'area' },
      ]}
    />
  );
}
