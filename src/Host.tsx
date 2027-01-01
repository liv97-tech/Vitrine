import { SteamSpinner } from '@decky/ui';
import { CSSProperties, Component, ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Curtain, drop, setPage, useCurtain, watchGames } from './curtain';
import { ClockScreen } from './ClockScreen';
import { SavedNote } from './SavedNote';
import { Entrance } from './Welcome';
import { keepGameBar } from './gameBar';
import { keepMenuDressed } from './menuWindow';
import { currentPath, overlayOf } from './steam';
import { useSettings } from './settings';
import { curtainCss, still } from './styles';
import { lift } from './topLayer';
import { dressWindows } from './windows';

/** Steam's own spinner. If this Steam doesn't have it, or it fails, a plain ring turns instead. */
class Spinner extends Component<{}, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render(): ReactNode {
    return this.state.failed || !SteamSpinner ? <div className="scs-turning" /> : <SteamSpinner background="transparent" />;
  }
}

function Cover({ curtain }: { curtain: Curtain }) {
  const { animations } = useSettings();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    lift(el);
    const heroes = el.ownerDocument.querySelectorAll('.scs-home .scs-hero');
    const now = heroes.length ? /^matrix\(([\d.]+)/.exec(el.ownerDocument.defaultView!.getComputedStyle(heroes[heroes.length - 1]).transform)?.[1] : undefined;
    if (now) el.style.setProperty('--from', now);
  }, []);
  useEffect(() => {
    // A button press means you want to see what is underneath. The press that started the game doesn't count, and while
    // Steam loads there is only its loading screen underneath.
    const doc = ref.current?.ownerDocument;
    const from = Date.now();
    const press = () => { if (Date.now() - from > 900 && !currentPath().startsWith('/apprunning')) drop(curtain.key); };
    doc?.addEventListener('vgp_onbuttondown', press, true);
    return () => doc?.removeEventListener('vgp_onbuttondown', press, true);
  }, []);
  return (
    <div ref={ref} className={`scs-curtain${curtain.instant ? ' scs-now' : ''}${curtain.loading ? ' scs-loads' : ''}${curtain.leaving ? ' scs-leaving' : ''}${still(animations)}`}>
      <style>{curtainCss}</style>
      {curtain.hero && <img className="scs-cover" src={curtain.hero} alt="" draggable={false} />}
      {curtain.logo ? (
        <div className="scs-intro">
          <div className="scs-intro-logo" style={{ '--logo': `url("${curtain.logo.replace(/["\\\n]/g, encodeURIComponent)}")` } as CSSProperties}>
            <img className="scs-intro-glow" src={curtain.logo} alt="" draggable={false} />
            <img src={curtain.logo} alt="" draggable={false} />
            <i />
          </div>
        </div>
      ) : curtain.loading && <div className="scs-loading"><Spinner /></div>}
    </div>
  );
}

/**
 * Sits in Steam's main window for as long as the plugin runs. Over a game on the desktop Steam has a second window with
 * pages of its own, and Decky puts this into both: two of them would draw every menu twice.
 */
export function Host() {
  const ref = useRef<HTMLSpanElement>(null);
  const [main, setMain] = useState(false);
  useLayoutEffect(() => {
    // Asked again a little later: Steam may list its new window only after filling it.
    const look = () => { const doc = ref.current?.ownerDocument; setMain(!!doc && !overlayOf(doc) && !/^SP Overlay/.test(doc.title)); };
    look();
    const later = [400, 2500].map((ms) => setTimeout(look, ms));
    return () => later.forEach(clearTimeout);
  }, []);
  return <><span ref={ref} style={{ display: 'none' }} />{main && <Parts />}</>;
}

/** Styles Steam's windows and draws the cover over starting games. */
function Parts() {
  const ref = useRef<HTMLSpanElement>(null);
  const curtain = useCurtain();
  useEffect(() => (ref.current ? dressWindows(ref.current.ownerDocument) : undefined), []);
  useEffect(watchGames, []);
  useEffect(keepMenuDressed, []);
  useEffect(() => (ref.current ? keepGameBar(ref.current.ownerDocument) : undefined), []);
  useEffect(() => { setPage(ref.current?.ownerDocument ?? null); return () => setPage(null); }, []);
  return <><span ref={ref} style={{ display: 'none' }} />{curtain && <Cover key={curtain.key} curtain={curtain} />}<ClockScreen /><SavedNote /><Entrance /></>;
}
