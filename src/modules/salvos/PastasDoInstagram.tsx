import { Aviso, AreaDeTexto, Cartao } from '@/shared/ui';
import { FONTES, NOMES_DAS_FONTES, type Fonte } from './salvos';
import { usePastas } from './usePastas';

export function PastasDoInstagram() {
  return (
    <Cartao titulo="Pastas do Instagram">
      <p className="mb-3 text-sm text-secundario">
        De quais pastas de itens salvos vêm as sugestões. Escreva o nome como está no Instagram, uma por linha. Em branco, valem todos os salvos. A mudança chega às sugestões na próxima vez que você usar <b>Trazer sugestões</b>.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        {NOMES_DAS_FONTES.map((f) => (
          <DeUmaFonte key={f} fonte={f} />
        ))}
      </div>
    </Cartao>
  );
}

function DeUmaFonte({ fonte }: { fonte: Fonte }) {
  const { texto, mudar, salvarJa, erro } = usePastas(fonte);
  return (
    <div>
      <AreaDeTexto rotulo={FONTES[fonte].assunto} value={texto} onChange={(e) => mudar(e.target.value)} onBlur={() => void salvarJa()} placeholder="Todos os salvos" />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </div>
  );
}
