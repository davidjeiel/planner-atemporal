import type { BancoLocal } from '@/data/banco';
import { salvarVarios } from '@/data/repositorio';
import { lerObras, planejarImportacao } from '@/modules/biblioteca/sugestoes';
import { lerReceitas, planejarReceitas } from '@/modules/casa/receitas';
import type { Dia } from '@/shared/datas';
import { abrirCatalogo, nasPastas, type Pastas } from './salvos';

const contar = (n: number, um: string, varios: string) => (n > 0 ? [`${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`] : []);

/** Grava as sugestões do catálogo e devolve o que aconteceu, em frases. */
export async function importarCatalogo(banco: BancoLocal, conteudo: string, pastas: Pastas, hoje: Dia): Promise<string[]> {
  const { dentro, fora, semPasta } = nasPastas(abrirCatalogo(conteudo), pastas);
  const [obras, receitas] = [lerObras(dentro), lerReceitas(dentro)];
  const registros = (entidade: 'sugestoes' | 'biblioteca' | 'receitas') => banco.registros.where({ entidade }).toArray();
  const daBiblioteca = planejarImportacao(obras.lidas, await registros('sugestoes'), await registros('biblioteca'), hoje);
  const daCasa = planejarReceitas(receitas.lidas, await registros('receitas'));
  await salvarVarios(banco, [...daBiblioteca.itens, ...daCasa.itens]);
  return [
    ...contar(daBiblioteca.novas.ler, 'sugestão nova para ler', 'sugestões novas para ler'),
    ...contar(daBiblioteca.novas.assistir, 'sugestão nova para assistir', 'sugestões novas para assistir'),
    ...contar(daCasa.novas, 'receita nova', 'receitas novas'),
    ...contar(daBiblioteca.atualizadas + daCasa.atualizadas, 'sugestão atualizada', 'sugestões atualizadas'),
    ...contar(daBiblioteca.iguais + daCasa.iguais, 'já estava aqui', 'já estavam aqui'),
    ...contar(daBiblioteca.marcados, 'título que você já tinha marcado entrou no Catálogo', 'títulos que você já tinha marcado entraram no Catálogo'),
    ...contar(fora, 'ficou de fora, por não estar nas pastas escolhidas', 'ficaram de fora, por não estarem nas pastas escolhidas'),
    ...contar(semPasta, 'entrou sem conferir a pasta, porque o arquivo não a informa', 'entraram sem conferir a pasta, porque o arquivo não a informa'),
    ...contar(obras.invalidos + receitas.invalidos, 'item ilegível foi ignorado', 'itens ilegíveis foram ignorados'),
  ];
}
