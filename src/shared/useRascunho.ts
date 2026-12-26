import { useCallback, useEffect, useRef, useState } from 'react';

const ESPERA = 400;

/**
 * Salvamento automático. Guarda só os campos que o usuário mexeu, por pouco
 * tempo, para que mudanças vindas de outro aparelho apareçam nos demais.
 */
export function useRascunho<T extends object>(gravar: (campos: Partial<T>) => Promise<void>) {
  const [rascunho, setRascunho] = useState<Partial<T>>({});
  const [erro, setErro] = useState<string | null>(null);
  const pendente = useRef<Partial<T>>({});
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gravarAtual = useRef(gravar);
  useEffect(() => {
    gravarAtual.current = gravar;
  }, [gravar]);

  const salvarJa = useCallback(async () => {
    clearTimeout(relogio.current);
    const campos = pendente.current;
    if (Object.keys(campos).length === 0) return;
    pendente.current = {};
    try {
      await gravarAtual.current(campos);
      setErro(null);
      // Se o usuário continuou digitando, o valor mais novo permanece na tela.
      setRascunho((r) => Object.fromEntries(Object.entries(r).filter(([c, v]) => campos[c as keyof T] !== v)) as Partial<T>);
    } catch (e) {
      pendente.current = { ...campos, ...pendente.current };
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
    }
  }, []);

  const alterar = useCallback(
    (campos: Partial<T>) => {
      setRascunho((r) => ({ ...r, ...campos }));
      pendente.current = { ...pendente.current, ...campos };
      clearTimeout(relogio.current);
      relogio.current = setTimeout(() => void salvarJa(), ESPERA);
    },
    [salvarJa],
  );

  useEffect(() => {
    // Trocar de app no celular pode encerrar a página sem outro aviso.
    const aoSair = () => void salvarJa();
    window.addEventListener('pagehide', aoSair);
    document.addEventListener('visibilitychange', aoSair);
    return () => {
      window.removeEventListener('pagehide', aoSair);
      document.removeEventListener('visibilitychange', aoSair);
      aoSair();
    };
  }, [salvarJa]);

  return { rascunho, alterar, salvarJa, erro };
}
