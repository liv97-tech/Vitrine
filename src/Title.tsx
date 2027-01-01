import { useEffect, useState } from 'react';
import { logoFor } from './hero';
import { Picture } from './Picture';
import { Game } from './steam';

/** The logo, or the name if there is none. The name also stands in when a logo takes long, and gives way once it arrives. */
export function Title({ game, logos }: { game: Game; logos: boolean }) {
  const [logo, setLogo] = useState<string | null>(null);
  const [named, setNamed] = useState(!logos);
  useEffect(() => {
    if (!logos) { setNamed(true); setLogo(null); return undefined; }
    let gone = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const look = async (retries: number) => {
      const url = await logoFor(game);
      if (gone) return;
      if (url) setLogo(url);
      else {
        setNamed(true);
        if (retries) timers.push(setTimeout(() => look(retries - 1), 4000));
      }
    };
    setNamed(false);
    timers.push(setTimeout(() => setNamed(true), 700));
    look(2);
    return () => { gone = true; timers.forEach(clearTimeout); };
  }, [game.appid, logos]);
  if (logo) return <Picture className="scs-logo" sources={[logo]} onNone={() => { setLogo(null); setNamed(true); }} />;
  return named ? <div className="scs-name">{game.name}</div> : null;
}
