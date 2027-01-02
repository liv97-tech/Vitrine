import { Component, ReactNode, useEffect, useState } from 'react';
import { DownloadsPage } from './DownloadsPage';
import { Library } from './Library';
import { onPlain, openSteams, plainNow, wantsPlain } from './pages';
import { failed, isOff } from './guard';
import { shell } from './shell';
import { useSettings } from './settings';

type Which = 'library' | 'downloads';

/** On this plugin's own address there is nothing of Steam's to fall back on, so it goes to Steam's page instead. */
function Leave({ to }: { to: Which }) {
  useEffect(() => { const t = setTimeout(() => openSteams(to), 0); return () => clearTimeout(t); }, []);
  return null;
}

class Safe extends Component<{ which: Which; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: Error) { failed(this.props.which, e); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/**
 * This plugin's page, or Steam's when it is switched off, asked for, or something goes wrong. Plugins such as Unifideck and TabMaster
 * wrap what they find on Steam's library page, two layers deep, and call it as a plain function. So those two layers are plain functions.
 */
export function PageSwitch(props: { which: Which; original?: ReactNode }) { return <Page {...props} />; }
function Page({ which, original }: { which: Which; original?: ReactNode }) {
  const s = useSettings();
  const [plain, setPlain] = useState(() => original !== undefined && (which === 'library' ? plainNow(which) : wantsPlain(which)));
  useEffect(() => (original === undefined ? undefined : onPlain((asked) => { if (asked === which) setPlain(true); })), []);
  const steams = original === undefined ? <Leave to={which} /> : original;
  if (plain || isOff(which) || !(which === 'library' ? s.ownLibrary : s.ownDownloads)) return shell(steams);
  return shell(<Safe which={which} fallback={steams}>{which === 'library' ? <Library /> : <DownloadsPage />}</Safe>);
}
