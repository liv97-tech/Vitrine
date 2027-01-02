import { Navigation, staticClasses } from '@decky/ui';
import { definePlugin, routerHook } from '@decky/api';
import { Mark } from './Mark';
import { PageSwitch } from './PageSwitch';
import { DOWNLOADS, LIBRARY, STEAMS_DOWNLOADS, plainNow } from './pages';
import { restoreBrightness } from './Brightness';
import { hookInstalls } from './InstallWindow';
import { hookQuickIcons } from './quickNative';
import { hookQuickAccess } from './QuickGames';
import { endQuick } from './quickCard';
import { unbrighten } from './quickPanes';
import { watchFrost } from './frost';
import { watchUpdates } from './update';
import { watchPower } from './power';
import { hookHomeButton, watchStarts } from './OneBar';
import { HomeSwitch } from './Home';
import { Host } from './Host';
import { crashing, settle } from './guard';
import { report } from './report';
import { getSettings } from './settings';
import { SettingsPanel } from './SettingsPanel';
import { currentPath } from './steam';
import { hookLook } from './look';
import { NAME } from './ownName';
import { hookLights } from './lights';
import { hookSounds } from './sounds';

const HOME = '/library/home';
const HOST = 'ScarlettShellHost';

/** Steam keeps showing the old Home until you leave it, so step out and back. */
function refreshHome() {
  if (!currentPath().startsWith(HOME)) return;
  Navigation.Navigate(HOME);
  Navigation.NavigateBack();
}

/** Steam kept restarting: only the settings are left, with a way back. */
const bare = () => {
  report('Safe mode', 'Steam restarted several times, everything is off');
  return { name: 'Scarlett Shell', titleView: <div className={staticClasses.Title}>{NAME}</div>, content: <SettingsPanel resting />, icon: <Mark />, onDismount() { settled(); } };
};
const settled = settle();

export default definePlugin(() => {
  if (crashing) return bare();
  const patch = routerHook.addPatch(HOME, (props: any) => {
    const original = props.children;
    return { ...props, children: <HomeSwitch original={original} /> };
  });
  // Steam's own ways to these pages, such as its menu, lead to this plugin's as well.
  const library = routerHook.addPatch('/library', (props: any) => {
    // Untouched where Steam's own is wanted, so that other plugins can add their lists to it.
    if (!getSettings().ownLibrary || plainNow('library')) return props;
    return { ...props, children: <PageSwitch which="library" original={props.children ?? null} /> };
  });
  const downloads = STEAMS_DOWNLOADS.map((path) => [path, routerHook.addPatch(path, (props: any) => ({ ...props, children: <PageSwitch which="downloads" original={props.children ?? null} /> }))] as const);
  routerHook.addRoute(LIBRARY, () => <PageSwitch which="library" />, { exact: true });
  routerHook.addRoute(DOWNLOADS, () => <PageSwitch which="downloads" />, { exact: true });
  routerHook.addGlobalComponent(HOST, Host);
  const silence = hookSounds();
  const unhook = hookQuickAccess();
  const steamsIcons = hookQuickIcons();
  if (getSettings().quickBright) restoreBrightness();
  const unlit = hookLights();
  const plain = hookLook();
  const noInstalls = hookInstalls();
  const letGo = hookHomeButton();
  const forget = watchStarts();
  const thaw = watchFrost();
  const noUpdates = watchUpdates();
  const noPower = watchPower();
  setTimeout(refreshHome, 500);

  return {
    name: 'Scarlett Shell',
    titleView: <div className={staticClasses.Title}>{NAME}</div>,
    content: <SettingsPanel />,
    icon: <Mark />,
    onDismount() {
      settled();
      silence();
      steamsIcons(); unhook(); endQuick(); unbrighten(); noInstalls(); unlit(); plain();
      letGo();
      forget(); thaw(); noUpdates(); noPower();
      routerHook.removePatch(HOME, patch);
      routerHook.removePatch('/library', library);
      downloads.forEach(([path, p]) => routerHook.removePatch(path, p));
      routerHook.removeRoute(LIBRARY);
      routerHook.removeRoute(DOWNLOADS);
      routerHook.removeGlobalComponent(HOST);
      setTimeout(refreshHome, 100);
    },
  };
});
