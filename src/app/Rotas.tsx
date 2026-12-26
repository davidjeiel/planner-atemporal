import { HashRouter, Link, Route, Routes } from 'react-router';
import { Configuracoes } from '@/modules/configuracoes/Configuracoes';
import { ListaDeNotas } from '@/modules/notas/ListaDeNotas';
import { EditorDeNota } from '@/modules/notas/EditorDeNota';
import { Painel } from '@/modules/painel/Painel';
import { Pagina, Vazio } from '@/shared/ui';
import { Leiaute } from './Leiaute';
import { disponivel, MODULOS, type Modulo } from './modulos';

export function Rotas() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Leiaute />}>
          <Route index element={<Painel />} />
          <Route path="notas" element={<ListaDeNotas />} />
          <Route path="notas/:id" element={<EditorDeNota />} />
          <Route path="configuracoes" element={<Configuracoes />} />
          {MODULOS.filter((m) => !disponivel(m)).map((m) => (
            <Route key={m.id} path={`${m.rota.slice(1)}/*`} element={<EmBreve modulo={m} />} />
          ))}
          <Route path="*" element={<NaoEncontrada />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

function EmBreve({ modulo }: { modulo: Modulo }) {
  return (
    <Pagina titulo={modulo.nome} descricao={modulo.descricao}>
      <Vazio>Este módulo ainda não foi construído. Ele está previsto para a Fase {modulo.fase}.</Vazio>
    </Pagina>
  );
}

function NaoEncontrada() {
  return (
    <Pagina titulo="Página não encontrada" descricao="O endereço pode ter mudado.">
      <Link to="/" className="text-destaque-texto underline">
        Voltar ao painel
      </Link>
    </Pagina>
  );
}
