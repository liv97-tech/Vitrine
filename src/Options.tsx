import { Focusable, ModalRoot, NavEntryPositionPreferences, showModal } from '@decky/ui';
import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import {
  Game, changeArtwork, closeGame, hideGame, install, isShortcut, notHere, openPage, openProperties, ownCollections, play, removeShortcut,
  setInCollection, uninstall,
} from './steam';
import { getSettings } from './settings';
import { around } from './tabs';
import { lift, undim } from './topLayer';
import { LEAVE_MS, panelCss, still } from './styles';

type Page = 'options' | 'collections' | 'manage' | 'remove' | 'close';
interface Row { id?: string; icon: IconName; label: string; detail?: string; more?: boolean; run: () => void }

/** The options menu, in the middle of the screen. Steam's own dialog holds it, so focus stays inside and B works as usual. */
function OptionsPanel({ game, running, first, closeModal }: { game: Game; running: boolean; first: Page; closeModal?: () => void }) {
  const [trail, setTrail] = useState<Page[]>([first]);
  const page = trail[trail.length - 1];
  const go = (to: Page) => setTrail((t) => [...t, to]);
  const [lists, setLists] = useState(() => ownCollections(game));
  const [away] = useState(() => !running && notHere(game));
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  const { animations } = getSettings();
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (!layer.current) return; lift(layer.current); return undim(layer.current); }, []);

  /** Fades the panel out, then closes it and does what was chosen. */
  const leave = (after?: () => void) => {
    if (left.current) return;
    left.current = true;
    const done = () => { closeModal?.(); after?.(); };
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
        away ? { icon: 'download', label: 'Install', run: then(install) } : { icon: 'play', label: running ? 'Resume' : 'Play', run: then(play) },
        { icon: 'page', label: 'Game page', run: then(openPage) },
        ...(lists.length ? [{ icon: 'add' as const, label: 'Add to', more: true, run: () => go('collections') }] : []),
        { icon: 'tools', label: 'Manage', more: true, run: () => go('manage') },
        { icon: 'photo', label: 'Change artwork', run: then(changeArtwork) },
        { icon: 'sliders', label: 'Properties', run: then(openProperties) },
        ...(running ? [{ icon: 'close' as const, label: 'Close game', run: () => go('close') }] : []),
      ],
    },
    collections: {
      eyebrow: game.name,
      title: 'Add to',
      rows: lists.map((l) => ({
        id: l.id, icon: l.has ? 'check' as const : 'folder' as const, label: l.name, detail: l.has ? 'Added. Select again to take it out' : undefined,
        run: () => { setInCollection(game, l.id, !l.has); setLists((all) => all.map((x) => (x.id === l.id ? { ...x, has: !l.has } : x))); },
      })),
    },
    manage: {
      eyebrow: game.name,
      title: 'Manage',
      rows: [
        { icon: 'eyeoff', label: 'Hide this game', detail: 'Takes it off Home and out of the Library', run: then(hideGame) },
        isShortcut(game)
          ? { icon: 'trash', label: 'Remove from library', more: true, run: () => go('remove') }
          : { icon: 'trash', label: 'Uninstall', detail: 'Steam asks you to confirm', run: then(uninstall) },
      ],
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

  return (
    <ModalRoot className="scs-modal" modalClassName="scs-modal" bHideCloseIcon closeModal={close}>
      <style>{panelCss}</style>
      <div ref={layer} className="scs-layer">
      <div className={`scs-scrim scs-light${leaving ? ' scs-leaving' : ''}${still(animations)}`} onClick={close} />
      <Focusable className={`scs-panel scs-game${leaving ? ' scs-leaving' : ''}${still(animations)}`} flow-children="column"
        navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}
        onCancelButton={back} onCancelActionDescription={trail.length < 2 ? 'Close' : 'Back'} onMenuButton={close}>
        <div key={page} className={`scs-panel-head${page === 'options' ? ' scs-top' : ''}`}>
          {eyebrow && <div className="scs-eyebrow">{eyebrow}</div>}
          <div className="scs-panel-title">{title}</div>
          {note && <div className="scs-note">{note}</div>}
        </div>
        {rows.map((r, i) => (
          <Focusable key={page + (r.id ?? r.label)} noFocusRing className="scs-prow" focusClassName="scs-focus"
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
