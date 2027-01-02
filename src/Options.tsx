import { Focusable, ModalRoot, NavEntryPositionPreferences, showModal } from '@decky/ui';
import { useLayoutEffect, useRef, useState } from 'react';
import { gb } from './InstallWindow';
import { Title } from './Title';
import { growFrom } from './growFrom';
import { useGameGlass } from './coverTint';
import { Icon } from './Icon';
import type { IconName } from './icons';
import {
  Game, ago, changeArtwork, closeGame, hideGame, isFavorite, isShortcut, notHere, openController, openPage, openProperties, ownCollections,
  removeShortcut, setFavorite, setInCollection, uninstall,
} from './steam';
import { getSettings } from './settings';
import { around } from './tabs';
import { lift, undim } from './topLayer';
import { comeBack } from './tabs';
import { LEAVE_MS, panelCss, still } from './styles';

type Page = 'options' | 'collections' | 'remove' | 'close';
interface Row { id?: string; icon: IconName; label: string; detail?: string; more?: boolean; apart?: boolean; run: () => void }

/** The options menu. It grows out of what it was opened from, and A there already plays or installs the game, so neither is in it. Steam's own dialog holds it, so focus stays inside and B works as usual. */
function OptionsPanel({ game, running, first, closeModal }: { game: Game; running: boolean; first: Page; closeModal?: () => void }) {
  const [trail, setTrail] = useState<Page[]>([first]);
  const page = trail[trail.length - 1];
  const go = (to: Page) => setTrail((t) => [...t, to]);
  const [lists, setLists] = useState(() => ownCollections(game));
  const [loved, setLoved] = useState(() => isFavorite(game));
  const [away] = useState(() => !running && notHere(game));
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  const { animations, logos } = getSettings(), { tinted, glass } = useGameGlass(game); // in the main colour of the game's cover, as the Library is
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (!layer.current) return; lift(layer.current); return undim(layer.current); }, []);
  // The logo is in the menu now, so the one on the artwork makes way until it closes.
  useLayoutEffect(() => { const body = layer.current?.ownerDocument.body; if (!body || leaving) return undefined; body.setAttribute('data-scs-options', ''); return () => body.removeAttribute('data-scs-options'); }, [leaving]);
  const [placed, setPlaced] = useState(false);
  useLayoutEffect(() => { if (layer.current) setPlaced(growFrom(layer.current)); }, [page, lists.length]);

  /** Fades the panel out, then closes it and does what was chosen. */
  const leave = (after?: () => void) => {
    if (left.current) return;
    left.current = true;
    const done = () => { comeBack(layer.current?.ownerDocument); closeModal?.(); after?.(); };
    if (!animations) return done();
    setLeaving(true);
    setTimeout(done, LEAVE_MS);
  };
  const close = () => leave();
  const back = () => { if (!left.current) trail.length < 2 ? close() : setTrail((t) => t.slice(0, -1)); };
  const then = (action: (g: Game) => void) => () => leave(() => action(game));

  const pages: Record<Page, { eyebrow: string; title: string; note?: string; rows: Row[] }> = {
    options: {
      eyebrow: '',
      title: game.name,
      rows: [
        { id: 'favorite', icon: 'star', label: loved ? 'Remove from favorites' : 'Add to favorites', run: () => { if (setFavorite(game, !loved)) setLoved(!loved); } },
        ...(away ? [] : [{ icon: 'gamepad' as const, label: 'Controller settings', run: then(openController) }]),
        { icon: 'page', label: 'Game page', run: then(openPage) },
        ...(lists.length ? [{ icon: 'add' as const, label: 'Add to a collection', more: true, run: () => go('collections') }] : []),
        { icon: 'photo', label: 'Change artwork', run: then(changeArtwork) },
        { icon: 'sliders', label: 'Properties', run: then(openProperties) },
        ...(running ? [{ icon: 'close' as const, label: 'Close game', apart: true, run: () => go('close') }] : []),
        { icon: 'eyeoff', label: 'Hide this game', apart: !running, run: then(hideGame) },
        ...(isShortcut(game) ? [{ icon: 'trash' as const, label: 'Remove from library', more: true, run: () => go('remove') }]
          : away ? [] : [{ icon: 'trash' as const, label: 'Uninstall', run: then(uninstall) }]), // Steam asks first
      ],
    },
    collections: {
      eyebrow: game.name,
      title: 'Add to a collection',
      rows: lists.map((l) => ({
        id: l.id, icon: l.has ? 'check' as const : 'folder' as const, label: l.name, detail: l.has ? 'Added. Select again to take it out' : undefined,
        run: () => { setInCollection(game, l.id, !l.has); setLists((all) => all.map((x) => (x.id === l.id ? { ...x, has: !l.has } : x))); },
      })),
    },
    remove: {
      eyebrow: game.name,
      title: 'Remove from library?',
      note: "Steam forgets this shortcut, its artwork and its settings. The game's own files stay on your drive.",
      rows: [
        { icon: 'back', label: 'Keep it', run: back },
        { icon: 'trash', label: 'Remove', run: then(removeShortcut) },
      ],
    },
    close: {
      eyebrow: game.name,
      title: 'Close game?',
      note: 'Unsaved progress will be lost.',
      rows: [
        { icon: 'back', label: 'Keep playing', run: back },
        { icon: 'close', label: 'Close game', run: then(closeGame) },
      ],
    },
  };
  const { eyebrow, title, note, rows } = pages[page];
  const size = Number(game.overview?.size_on_disk) || 0, facts = [away ? 'Not installed' : size > 0 ? gb(size) : '', running ? 'Running' : ago(game.lastPlayed)].filter(Boolean).join(' · ');

  return (
    <ModalRoot className="scs-modal" modalClassName="scs-modal" bHideCloseIcon closeModal={close}>
      <style>{panelCss}</style>
      <div ref={layer} className="scs-layer">
      <div className={`scs-scrim scs-light${placed ? ' scs-from' : ''}${leaving ? ' scs-leaving' : ''}${still(animations)}`} onClick={close} />
      <Focusable className={`scs-panel scs-game${tinted}${placed ? ' scs-from' : ''}${leaving ? ' scs-leaving' : ''}${still(animations)}`} flow-children="column" style={glass}
        navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}
        onCancelButton={back} onCancelActionDescription={trail.length < 2 ? 'Close' : 'Back'} onMenuButton={close}>
        <div key={page} className={`scs-panel-head${page === 'options' ? ' scs-top' : ''}`}>
          {eyebrow && <div className="scs-eyebrow">{eyebrow}</div>}
          {page === 'options' ? <div className="scs-o-logo" aria-label={title}><Title game={game} logos={logos} /></div> : <div className="scs-panel-title">{title}</div>}
          {page === 'options' && <div className="scs-o-facts">{facts}</div>}
          {note && <div className="scs-note">{note}</div>}
        </div>
        {rows.map((r, i) => (
          <Focusable key={page + (r.id ?? r.label)} noFocusRing className={`scs-prow${r.apart ? ' scs-apart' : ''}`} focusClassName="scs-focus"
            autoFocus={i === 0} preferredFocus={i === 0} onGamepadDirection={around as any} onActivate={r.run} onOKActionDescription="Select">
            <span className="scs-picon"><Icon name={r.icon} /></span>
            <span className="scs-ptext">
              <span className="scs-plabel">{r.label}</span>
              {r.detail && <span className="scs-pdetail">{r.detail}</span>}
            </span>
            {r.more && <span className="scs-more"><Icon name="more" /></span>}
          </Focusable>
        ))}
      </Focusable>
      </div>
    </ModalRoot>
  );
}

export const openOptions = (game: Game, running: boolean, first: Page = 'options') =>
  void showModal(<OptionsPanel game={game} running={running} first={first} />);
