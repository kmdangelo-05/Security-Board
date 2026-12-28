import { useEffect, useState } from 'react';

const animazioniAttive = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

/** Conta da zero al valore; senza animazioni (o senza matchMedia) mostra subito il valore. */
export function useConteggio(valore: number, durataMs = 900): number {
  const [attuale, setAttuale] = useState(() => (animazioniAttive() ? 0 : valore));

  useEffect(() => {
    if (!animazioniAttive()) return setAttuale(valore);
    let quadro = 0;
    const inizio = performance.now();
    const passo = (ora: number) => {
      const t = Math.min(1, Math.max(0, (ora - inizio) / durataMs));
      setAttuale(Math.round(valore * (1 - (1 - t) ** 3)));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valore, durataMs]);

  return attuale;
}
