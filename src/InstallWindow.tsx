import { Focusable, ModalRoot, NavEntryPositionPreferences, Navigation, showModal } from '@decky/ui';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isOff } from './guard';
import { Icon } from './Icon';
import { Picture } from './Picture';
import { report } from './report';
import { getSettings } from './settings';
import { Game, artFor, gameById, installer } from './steam';
import { LEAVE_MS, panelCss, still } from './styles';
import { lift, undim } from './topLayer';
import { comeBack } from './tabs';
import { useGameGlass } from './coverTint';

/*
 * The window that asks before a game is installed, wherever Install was pressed. Steam does all the work: its own store of installs says
 * what is being asked, and gets the answer. Licences, keys and errors stay Steam's own windows. So does anything out of the ordinary, such
 * as a backup or several games at once.
 */
const ASKING = 7; // Steam's number for "waiting for the choice of a drive"
interface Request { eInstallState: number; rgApps: { nAppID: number; lDiskSpaceRequiredBytes: number }[]; nDiskSpaceRequired: number; nDiskSpaceAvailable: number; bCanChangeInstallFolder: boolean; iInstallFolder: number; iUnmountedFolder: number; bIsBackupInstall: boolean; strPeerContentServer: string }
interface Drive { nFolderIndex: number; strUserLabel: string; strDriveName: string; nFreeSpace: number; bIsMounted: boolean; bIsFixed: boolean }

export const gb = (bytes: number) => { const n = bytes / 2 ** 30; return n < 1 ? `${Math.max(1, Math.round(bytes / 2 ** 20))} MB` : `${n.toLocaleString(undefined, { maximumFractionDigits: n < 100 ? 1 : 0 })} GB`; };
const nameOf = (d: Drive) => d.strUserLabel || (d.nFolderIndex === 0 ? 'Internal drive' : d.bIsFixed ? d.strDriveName || 'Drive' : 'SD card');

function InstallPanel({ game, store, over, closeModal }: { game: Game; store: any; over: () => void; closeModal?: () => void }) {
  const [ask, setAsk] = useState<Request>(store.m_InstallManager);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [leaving, setLeaving] = useState(false);
  const { animations } = getSettings(), { tinted, glass } = useGameGlass(game);
  const layer = useRef<HTMLDivElement>(null);
  const answered = useRef(false);
  useLayoutEffect(() => { if (!layer.current) return; lift(layer.current); return undim(layer.current); }, []);
  const leave = (after?: () => void) => {
    if (answered.current) return;
    answered.current = true;
    over();
    after?.();
    const shut = () => { comeBack(layer.current?.ownerDocument); closeModal?.(); };
    if (!animations) return shut();
    setLeaving(true);
    setTimeout(shut, LEAVE_MS);
  };
  const cancel = () => leave(() => store.CancelRequestedInstall());
  useEffect(() => {
    (window as any).SteamClient?.InstallFolder?.GetInstallFolders?.().then((l: Drive[]) => setDrives(l.filter((d) => d.bIsMounted)), () => {});
    // Steam gave up on it, or went on by itself: then there is nothing left to ask.
    const t = setInterval(() => { const now = store.m_InstallManager; if (now?.eInstallState === ASKING) setAsk(now); else leave(); }, 300);
    return () => { clearInterval(t); if (!answered.current) { answered.current = true; over(); store.CancelRequestedInstall(); } }; // closed from outside
  }, []);

  const o = game.overview;
  const need = ask.nDiskSpaceRequired, room = need < ask.nDiskSpaceAvailable;
  const several = ask.bCanChangeInstallFolder && drives.length > 1;
  const at = drives.find((d) => d.nFolderIndex === ask.iInstallFolder);
  const note = !room ? `Not enough space. ${gb(need - ask.nDiskSpaceAvailable)} more needed.` : o.vr_only ? 'Needs a VR headset' : o.steam_os_compat_category === 1 ? 'May not run on SteamOS, says Steam' : '';
  const tall = artFor(game).tall;
  const button = (label: string, run: () => void, first = false) => (
    <Focusable noFocusRing className={`scs-ibutton${first ? ' scs-first' : ''}`} focusClassName="scs-focus" autoFocus={first} preferredFocus={first} onActivate={run} onOKActionDescription="Select">{label}</Focusable>
  );
  return (
    <ModalRoot className="scs-modal" modalClassName="scs-modal" bHideCloseIcon closeModal={cancel}>
      <style>{panelCss + installCss}</style>
      <div ref={layer} className="scs-layer">
        <div className={`scs-scrim scs-light${leaving ? ' scs-leaving' : ''}${still(animations)}`} onClick={cancel} />
        <Focusable className={`scs-panel scs-game scs-install${tinted}${leaving ? ' scs-leaving' : ''}${still(animations)}`} flow-children="column" style={glass} navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}
          onCancelButton={cancel} onCancelActionDescription="Cancel">
          <div className="scs-icover"><Picture className="scs-iglow" sources={tall} /><div className="scs-iart"><span>{game.name}</span><Picture sources={tall} /></div></div>
          <div className="scs-iside">
            <div className="scs-eyebrow">Install</div>
            <div className="scs-ititle">{game.name}</div>
            <div className="scs-ifact"><Icon name="download" />{gb(need)}</div>
            {!several && <div className="scs-ifact"><Icon name="drive" />{at ? `${nameOf(at)}, ` : ''}{gb(ask.nDiskSpaceAvailable)} free</div>}
            {note && <div className="scs-inote">{note}</div>}
            {several && <Focusable className="scs-idrives" flow-children="column">{drives.map((d) => (
              <Focusable key={d.nFolderIndex} noFocusRing className={`scs-idrive${d.nFolderIndex === ask.iInstallFolder ? ' scs-on' : ''}`} focusClassName="scs-focus" onOKActionDescription="Install here"
                onActivate={() => { store.SetInstallFolderIndex(d.nFolderIndex).then(() => { const now = store.m_InstallManager; if (now?.eInstallState === ASKING) setAsk(now); }); }}>
                <Icon name={d.nFolderIndex === ask.iInstallFolder ? 'check' : 'drive'} /><span>{nameOf(d)}</span><b>{gb(d.nFreeSpace)} free</b></Focusable>))}</Focusable>}
            <div className="scs-igap" />
            {room ? button('Install', () => leave(() => store.StartRequestedInstall()), true)
              : button('Manage storage', () => leave(() => { store.CancelRequestedInstall(); setTimeout(() => Navigation.Navigate('/settings/storage'), LEAVE_MS); }), true)}
            {button('Cancel', cancel)}
          </div>
        </Focusable>
      </div>
    </ModalRoot>
  );
}

const installCss = `
.scs-panel.scs-game.scs-install { width: 66em; padding: 3em; display: flex; gap: 3.2em; }
.scs-icover { position: relative; flex: none; width: 22.6em; aspect-ratio: 2 / 3; }
.scs-iart { position: absolute; inset: 0; border-radius: calc(1.6em * var(--scs-k, 1)); overflow: hidden; background: rgba(255,255,255,.08); display: grid; place-items: center; text-align: center; }
.scs-iart span { padding: 1em; font-size: 1.6em; font-weight: 600; }
.scs-icover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .16s ease-out; } .scs-iart img.scs-ready { opacity: 1; }
.scs-icover .scs-iglow { filter: blur(2.4em) saturate(1.4); } .scs-icover .scs-iglow.scs-ready { opacity: .5; }
.scs-iside { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; }
.scs-iside .scs-eyebrow { font-size: 1.5em; opacity: .75; }
.scs-ititle { font-size: 2.9em; line-height: 1.16; font-weight: 700; margin: .2em 0 .45em; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.scs-ifact { display: flex; align-items: center; gap: .6em; font-size: 1.55em; line-height: 1.9; opacity: .88; } .scs-ifact svg { width: 1.25em; height: 1.25em; }
.scs-inote { font-size: 1.4em; line-height: 1.4; margin-top: .7em; padding: .6em .9em; border-radius: calc(.9em * var(--scs-k, 1)); background: rgba(255,255,255,.12); }
.scs-igap { flex: 1; min-height: 1.6em; }
.scs-idrives { margin: .8em -.4em 0; display: flex; flex-direction: column; gap: .5em; max-height: 14.5em; overflow-y: auto; scrollbar-width: none; padding: .4em; }
.scs-idrive { display: flex; align-items: center; gap: 1em; flex: none; height: 4.2em; padding: 0 1.3em; border-radius: calc(1.4em * var(--scs-k, 1)); background: rgba(255,255,255,.07); cursor: pointer; } .scs-idrive svg { width: 2em; height: 2em; opacity: .6; }
.scs-idrive.scs-on { background: rgba(255,255,255,.16); } .scs-idrive.scs-on svg { opacity: 1; }
.scs-idrive span { flex: 1; font-size: 1.5em; } .scs-idrive b { font-size: 1.3em; font-weight: 400; opacity: .75; }
.scs-ibutton { flex: none; height: 3.1em; font-size: 1.6em; display: grid; place-items: center; border-radius: calc(.95em * var(--scs-k, 1)); background: rgba(255,255,255,.1); cursor: pointer; transition: background-color .12s; } .scs-ibutton + .scs-ibutton { margin-top: .55em; }
.scs-ibutton.scs-first { font-weight: 600; background: rgba(255,255,255,.18); }
.scs-ibutton.scs-focus, .scs-idrive.scs-focus { background: var(--scs-select); color: var(--scs-on-select); box-shadow: var(--scs-select-rim); }
`;

/** Puts this window in the place of Steam's. Returns what gives it back. */
export function hookInstalls(): () => void {
  const store = installer();
  if (!store) { report('Install window', "Steam's own: its installs can't be reached"); return () => {}; }
  const was = Object.getPrototypeOf(store);
  let open = false, failing = false;
  let done: unknown = null; // answered already; Steam may still be holding it
  const mine = (m: Request | null | undefined): m is Request => !!m && !failing && getSettings().installWindow && !isOff('dialogs') && m.eInstallState === ASKING
    && m.rgApps?.length === 1 && !m.bIsBackupInstall && m.iUnmountedFolder === -1 && !m.strPeerContentServer && !!gameById(m.rgApps[0].nAppID);
  const show = () => {
    const m = store.m_InstallManager;
    if (open || m === done || !mine(m)) return;
    try {
      open = true;
      showModal(<InstallPanel game={gameById(m.rgApps[0].nAppID)!} store={store} over={() => { open = false; done = store.m_InstallManager; }} />);
      report('Install window', 'shown');
    } catch (e) {
      // Steam's own takes over at once.
      open = false; failing = true; store.m_InstallManager = { ...m };
      report('Install window', String(e));
    }
  };
  // Steam starts without a question where there is only one drive. This has it ask.
  store.BShowDiskSettingsForInstall = function (m: Request) { return mine(m) || was.BShowDiskSettingsForInstall.call(store, m); };
  // Steam's window is drawn from this. While it is this plugin's turn, there is nothing for Steam to draw.
  store.GetInstallManager = function () { const m = was.GetInstallManager.call(store); if (!mine(m)) return m; setTimeout(show, 0); return null; };
  report('Install window', 'ready');
  return () => { delete store.BShowDiskSettingsForInstall; delete store.GetInstallManager; };
}
