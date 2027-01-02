import { useSyncExternalStore } from 'react';

import type { LightMode } from './lights';
import type { SoundSet } from './sounds';
import type { TileStyle } from './tiles';

export interface Settings {
  goMiddle: boolean; // Resume and Close in the middle of that tile instead of at its bottom
  moments: boolean; // a larger tile on Home for a running game, with a picture of where you stopped
  quickFrost: boolean; // frosted glass in Quick Access over a running game
  liveGlass: number; // Quick Access over a running game, which can't be blurred: 0 to 60
  pauseLive: boolean; // live, instead of a picture
  pauseFrame: boolean; // the game itself, blurred, behind the pause menu
  sgdb: boolean; // the SteamGridDB plugin's page in glass
  gamePage: boolean; // Steam's page of a game in glass
  home: boolean;
  glow: boolean;
  pulse: boolean; // that glow breathes
  menus: boolean;
  steamMenu: boolean;
  animations: boolean;
  /** Artwork over the screen while a game starts or closes. */
  curtain: boolean;
  intro: boolean; // the game's logo and light on that artwork
  returnHome: boolean;
  homeLayout: 'classic' | 'top'; // the games above the artwork, and the game hub below them on the same page
  tileStyle: TileStyle;
  tileSize: number;
  logos: boolean;
  hub: boolean; // down on a game on Home opens a page about it
  minimal: boolean;
  tileOpens: 'play' | 'page';
  accent: string;
  highlight: string;
  background: string;
  /** How see-through Steam's top bar is, 0 to 100. */
  barHome: number;
  barElsewhere: number;
  /** Scarlett's bar on Home instead of Steam's. */
  topBar: boolean;
  /** Slow zoom of the big artwork on Home. */
  /** The round buttons on the left of that bar. */
  powerButton: boolean;
  settingsButton: boolean;
  heroZoom: boolean;
  heroCrop: boolean; // with the games above, the large picture comes closer where they would hide a head
  /** The slow movements on Home go on without anyone at the controller. */
  keepMoving: boolean;
  power: 'auto' | 'full' | 'save'; // whether the plugin holds back by itself (power.ts)
  updates: boolean; // looks on GitHub for a newer version
  /** Quick Access as a card with a rail of icons beside it. */
  floatQuick: boolean;
  /** Its switches as tiles. */
  quickTiles: boolean;
  /** Its icons in a row above the page, or in a column beside it. */
  quickTabs: 'top' | 'side';
  /** Your last games, and the current download, on its first page. */
  quickGames: boolean;
  quickDownload: boolean;
  quickClean: boolean; // without Steam's controllers and screen scaling
  quickBright: boolean;
  look: boolean; // Steam's own pages and menus in this look
  font: boolean; // Inter in all of Steam
  lights: boolean; // the light strip's tile, and its colours
  lightsOn: boolean;
  lightsMode: LightMode;
  lightsColour: string;
  lightsLevel: number; // 5 to 100
  lightsCount: number; // how many lights it has; 0 is not known
  quickGpu: boolean; // LACT's graphics card on the Performance page
  coverTint: boolean; // the Library in the colour of the chosen cover
  letters: boolean; // A to Z beside the Library, sorted by name
  glassKeys: boolean; // Steam's on-screen keyboard as glass
  cloudNote: boolean; // says when a closed game's save has reached the cloud
  installWindow: boolean; // this plugin's window before a game is installed
  welcome: boolean; // "Welcome back" after the PC has slept
  homeRise: boolean; // Home fades in after Steam's startup video
  clockScreen: boolean; // artwork and the time when nobody is there
  clockAfter: number; // minutes
  /** The card ends where the page does, instead of always being tall. */
  quickAdaptive: boolean;
  quickSmart: boolean; // its button opens the page that fits: notifications, performance or settings
  /** The Steam menu as a card, too. */
  floatMenu: boolean;
  /** Everything in one bar, how many seconds until it hides on Home (0 is never), and whether the Home button opens it. */
  oneBar: boolean;
  barHide: number;
  homeButton: boolean;
  /** How much shows through it, and whether it also lies over running games. */
  barClear: number;
  gameBar: boolean;
  /** Pages on LB and RB in the middle of the bar. */
  tabStrip: boolean;
  /** Pages left out of that row, by name. */
  tabsHidden: string[];
  /** Steam's pages without an icon in Quick Access, by Steam's numbers. */
  quickHidden: string[];
  /** This plugin's pages instead of Steam's. */
  ownLibrary: boolean;
  ownDownloads: boolean;
  librarySort: 'recent' | 'name' | 'played';
  libraryColumns: number;
  /** Which sounds the interface makes, and how loud, 0 to 100. */
  sounds: SoundSet;
  soundVolume: number;
  volumePopup: boolean;
  games: number;
  /** Roundness of every menu window, in pixels. */
  corner: number;
  /** How see-through the menus are, 0 to 80. */
  glass: number;
  /** Glass with a bright rim, like the buttons on an iPhone. Off is the plain, quieter glass. */
  liquid: boolean;
  /** Steam's top line stays away in its Settings and in a game's controller settings. */
  hideTop: boolean;
  /** The button hints at the bottom on glass, like the bar. */
  glassFooter: boolean;
  /** No accent colour: what is selected is glass, and the selected game glows in its own colours. */
  pure: boolean;
  pauseGlass: number; // the menu below Play, the same way
  gameGlass: number; // the menu of a game; below 0 it follows the others
}

const KEY = 'scarlett-shell';
const defaults: Settings = { quickHidden: [], heroCrop: true, coverTint: true, keepMoving: false, power: 'auto', updates: true, quickClean: true, look: true, font: true, lights: true, lightsOn: true, lightsMode: 'game', lightsColour: '#FFE2BD', lightsLevel: 70, lightsCount: 0, hub: true, sgdb: true, quickBright: true, quickGpu: true, letters: true, glassKeys: true, cloudNote: true, welcome: true, homeRise: true, installWindow: true, clockScreen: true, clockAfter: 5, quickSmart: true, intro: true, pulse: true, pauseLive: true, goMiddle: false, moments: true, quickFrost: true, liveGlass: 20, pauseFrame: true, gamePage: true, hideTop: true, glassFooter: true, pure: true, liquid: true, gameGlass: -1, pauseGlass: -1, home: true, glow: true, menus: true, steamMenu: true, animations: true, curtain: true, returnHome: true, homeLayout: 'classic', tileStyle: 'square', tileSize: 100, logos: true, minimal: false, tileOpens: 'play', accent: '#4CC2FF', highlight: '#FFFFFF', background: 'charcoal', barHome: 100, barElsewhere: 0, topBar: true, powerButton: true, settingsButton: true, heroZoom: true, floatQuick: true, quickTiles: true, quickTabs: 'top', quickGames: false, quickDownload: true, quickAdaptive: true, floatMenu: true, oneBar: true, barHide: 10, homeButton: true, barClear: 20, gameBar: true, tabStrip: false, tabsHidden: [], ownLibrary: true, ownDownloads: true, librarySort: 'recent', libraryColumns: 6, sounds: 'soft', soundVolume: 60, volumePopup: true, games: 15, corner: 24, glass: 20 };

function load(): Settings {
  try {
    const { saver, ...kept } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // Until 0.64.7 there was only a switch for the battery. Who had it off wants nothing held back.
    return { ...defaults, ...(saver === false ? { power: 'full' as const } : {}), ...kept };
  } catch {
    return defaults;
  }
}

let current = load();
const listeners = new Set<() => void>();

/** With an almost empty battery a few things are simpler for a while. What you chose stays as it is, and is what gets saved. */
let low = false, shown = current;
const SIMPLE = 10, SIMPLE_BAR = 30;
const show = () => { shown = low ? { ...current, animations: false, pauseLive: false, glass: Math.min(current.glass, SIMPLE), gameGlass: SIMPLE, pauseGlass: SIMPLE, barClear: Math.min(current.barClear, SIMPLE_BAR) } : current; };
export const lowPower = () => low;
export function setLow(on: boolean) { if (on === low) return; low = on; show(); notify(); }

export const getSettings = () => shown;
/** As you chose them, for the list of settings. */
export const ownSettings = () => current;

export function setSettings(change: Partial<Settings>) {
  current = { ...current, ...change };
  show();
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch { /* still applies until Steam restarts */ }
  notify();
}

/** Has everything drawn again with the settings as they are. */
export function notify() { listeners.forEach((l) => l()); }

export const onSettings = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useSettings = () => useSyncExternalStore(onSettings, getSettings);
export const useOwnSettings = () => useSyncExternalStore(onSettings, ownSettings);
