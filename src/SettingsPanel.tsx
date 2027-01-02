import { QUICK_PAGES } from './quickIcons';
import { ButtonItem, DropdownItem, Field, Navigation, PanelSection, PanelSectionRow, SliderField, TextField, ToggleField } from '@decky/ui';
import { ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';
import { LightMode, MODES, useLights } from './lights';
import { PARTS, onParts, partsOff, turnOnAll } from './guard';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { showClock } from './ClockScreen';
import { showWelcome } from './Welcome';
import { COLUMNS } from './Library';
import { batteryNow, percentOn, setPercent } from './battery';
import { extras } from './OneBar';
import { finds } from './findSetting';
import { POWER, Power, onPower, powerNow } from './power';
import { Preview, Scene } from './Preview';
import { Settings, setSettings, useOwnSettings } from './settings';
import { SOUNDS, SoundSet, playTune } from './sounds';
import { TABS } from './tabs';
import { VERSION, installUpdate, lookForUpdate, useUpdate } from './update';
import { TILE_SIZES, TILE_STYLES, TileStyle } from './tiles';

/** The plugin's settings, folded into groups by the part of Steam they are about. What has no effect right now isn't shown. */

type Key<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];
const Where = createContext<Scene>('home');
const Guide = createContext(false); // in Help the same list explains, instead of changing anything
const Sought = createContext({ query: '', group: '' }); // while something is looked for, every group is open and only what fits is there
/** A row of this list. In Help it is only its name, and the small screen there shows what it does and says it in a sentence. */
function Row({ of = '', label = '', hint = '', scene, children }: { of?: string; label?: string; hint?: string; scene?: Scene; children: ReactNode }) {
  const around = useContext(Where), { query, group } = useContext(Sought);
  if (query) return of && finds(query, label, hint, group) ? <div className="scs-found"><PanelSectionRow>{children}</PanelSectionRow>{hint && <div style={{ fontSize: 12, lineHeight: 1.35, color: '#d2d6dc', margin: '0 0 8px' }}>{hint}</div>}</div> : null;
  if (!useContext(Guide)) return <PanelSectionRow>{children}</PanelSectionRow>;
  return of ? <div data-pv={of} data-scene={scene ?? around} data-label={label} data-hint={hint}><PanelSectionRow><Field label={label} focusable highlightOnFocus padding="compact" bottomSeparator="none" /></PanelSectionRow></div> : null;
}
interface Of<T> { of: Key<T>; label: string; hint: string; scene?: Scene }

function Toggle(p: Of<boolean>) {
  const s = useOwnSettings();
  return <Row {...p}><ToggleField label={p.label} checked={s[p.of]} onChange={(v: boolean) => setSettings({ [p.of]: v })} /></Row>;
}

/** `follows`: until it is moved, it stands where the slider for all menus does. */
function Percent({ max = 100, follows, ...p }: Of<number> & { max?: number; follows?: boolean }) {
  const s = useOwnSettings();
  return <Row {...p}><SliderField label={p.label} value={follows && s[p.of] < 0 ? s.glass : s[p.of]} min={0} max={max} step={5} valueSuffix="%" showValue onChange={(v: number) => setSettings({ [p.of]: v })} /></Row>;
}

function Choose({ options, then, ...p }: { of: keyof Settings; label: string; hint: string; scene?: Scene; options: { data: any; label: string }[]; then?: () => void }) {
  const s = useOwnSettings();
  return <Row {...p}><DropdownItem label={p.label} selectedOption={s[p.of]} rgOptions={options} onChange={(o) => { setSettings({ [p.of]: o.data }); then?.(); }} /></Row>;
}

const unfolded = new Set<string>(); // stays as it was left while Quick Access closes and opens

function Group({ icon, title, scene, children }: { icon: IconName; title: string; scene: Scene; children: ReactNode }) {
  const [open, setOpen] = useState(unfolded.has(title));
  const last = useRef(0), guide = useContext(Guide), sought = useContext(Sought);
  // A press can arrive both ways, as a button and as a click.
  const turn = () => { if (Date.now() - last.current < 150) return; last.current = Date.now(); if (open) unfolded.delete(title); else unfolded.add(title); setOpen(!open); };
  if (sought.query) return <div className="scs-find-group"><div className="scs-set-head" style={HEAD}>{title}</div><Sought.Provider value={{ ...sought, group: title }}>{children}</Sought.Provider></div>;
  if (guide) return <><Heading>{title}</Heading><Where.Provider value={scene}>{children}</Where.Provider></>;
  return (
    <>
      <Row>
        <Field label={title} icon={<Icon name={icon} />} focusable highlightOnFocus onActivate={turn} onClick={turn}
          onOKActionDescription={open ? 'Close' : 'Open'} bottomSeparator={open ? 'none' : 'standard'}>
          <span style={{ display: 'grid', fontSize: 22, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}><Icon name="expand" /></span>
        </Field>
      </Row>
      {open && <div style={{ margin: '0 0 14px', paddingLeft: 10, borderLeft: '2px solid rgba(255,255,255,.3)' }}><Where.Provider value={scene}>{children}</Where.Provider></div>}
    </>
  );
}

const HEAD = { margin: '14px 0 4px', fontSize: 12, fontWeight: 600, color: '#e6e8eb', opacity: 0.9 };
const Heading = ({ children }: { children: ReactNode }) => (useContext(Sought).query ? null : <div className="scs-set-head" style={HEAD}>{children}</div>);
const plain = (values: (number | string)[], unit = '') => values.map((data) => ({ data, label: `${data}${unit}` }));

/** Shown only when something had to be switched off. */
function SafeMode({ all }: { all?: boolean }) {
  const [, draw] = useState(0);
  useEffect(() => onParts(() => draw((n) => n + 1)), []);
  const list = partsOff();
  if (!all && !list.length) return null;
  return (
    <>
      <div style={{ fontSize: 13, lineHeight: 1.4, margin: '4px 0 8px' }}>{all ? 'Steam restarted several times in a row, so everything here is switched off and you see Steam as it is.' : `Switched off, as it doesn't fit this Steam: ${list.map((p) => PARTS[p]).join(', ')}. The rest works as usual.`}</div>
      <Row><ButtonItem layout="below" onClick={() => { turnOnAll(); if (all) (window as any).SteamClient?.User?.StartRestart?.(false); }}>{all ? 'Switch on and restart Steam' : 'Switch on again'}</ButtonItem></Row>
    </>
  );
}

/** Says why something stands still, so that it isn't taken for broken. */
function Saving() {
  const [, draw] = useState(0);
  useEffect(() => onPower(() => draw((n) => n + 1)), []);
  const { why } = powerNow();
  return useContext(Guide) || useContext(Sought).query || !why ? null : <div className="scs-saving" style={{ fontSize: 12, lineHeight: 1.35, color: '#d2d6dc', margin: '0 0 8px' }}>Saving power: {why}</div>;
}

function PercentRow() {
  const [on, set] = useState(percentOn);
  return <Row of="batteryPercent" label="Battery percentage" hint="The number beside the battery in the bar. Only on a handheld or laptop, and the same switch as in Steam's Settings > Power."><ToggleField label="Battery percentage" checked={on} onChange={(v: boolean) => { set(v); setPercent(v); }} /></Row>;
}

function Options() {
  const s = useOwnSettings(), { there } = useLights(), guide = useContext(Guide);
  const inBar = [...TABS.map((t) => t.label).filter((t) => t !== 'Home'), ...(s.oneBar ? extras() : [])];
  return (
    <>
      <Group icon="palette" title="Look" scene="menu">
        <Toggle of="look" label="Same look everywhere" hint="Steam's own pages and menus in the same colours and shapes. This was the separate theme." />
        <Toggle of="font" label="Inter typeface" hint="In all of Steam, also on the desktop. Off is Steam's own." scene="home" />
        <Percent of="glass" label="See-through menus" hint="How much shows through menus and windows. The bar has its own, and Quick Access on Home follows the bar." max={80} />
        <Row of="corner" label="Round corners" hint="Windows, menus, tiles, buttons and the bar. 0 is square, 24 is how it was drawn. Above that only windows get rounder."><SliderField label="Round corners" value={s.corner} min={0} max={40} step={1} valueSuffix=" px" showValue onChange={(corner: number) => setSettings({ corner })} /></Row>
        <Toggle of="liquid" label="Bright edges" hint="A rim of light around the glass. Off is plainer: no rim, and flat pages in Settings and search." />
        <Toggle of="animations" label="Animations" hint="Fades and slides between games, pages and menus." scene="hub" />
        <Choose of="power" label="Power use" hint="Automatic lets the glow and the zoom rest on battery, during a game or a download, and when nothing is pressed. With a low battery the glass gets simpler too. Your settings stay as they are." scene="home" options={(Object.keys(POWER) as Power[]).map((data) => ({ data, label: POWER[data] }))} />
        <Saving />
      </Group>

      <Group icon="home" title="Home" scene="home">
        <Toggle of="home" label="Home" hint="Off shows Steam's own Home." />
        {s.home && <>
          <Choose of="homeLayout" label="Layout" hint="Games on top has small tiles below the bar and the artwork free below them. The game hub then opens on the same page." scene="hub" options={[{ data: 'classic', label: 'Classic' }, { data: 'top', label: 'Games on top' }]} />
          <Heading>Tiles</Heading>
          {(s.homeLayout !== 'top' || guide) && <Choose of="tileStyle" label="Shape" hint="The shape of the tiles, and how the selected one opens. For the classic layout." options={(Object.keys(TILE_STYLES) as TileStyle[]).map((data) => ({ data, label: TILE_STYLES[data].label }))} />}
          <Choose of="tileSize" label="Size" hint="How large the tiles are." options={plain(TILE_SIZES as unknown as number[], '%')} />
          <Choose of="games" label="Number of games" hint="How many of your last games are in the row." options={plain([5, 10, 15, 20, 30])} />
          <Toggle of="glow" label="Glow" hint="The selected game shines in its own colours." />
          {s.glow && (s.animations || guide) && <Toggle of="pulse" label="Glow breathes" hint="It slowly gets brighter and softer." />}
          {(s.homeLayout !== 'top' || guide) && <Toggle of="moments" label="Large tile for the open game" hint="Shows where you stopped, with Resume and Close. For the classic layout." />}
          {((s.moments && s.homeLayout !== 'top') || guide) && <Toggle of="goMiddle" label="Its buttons in the middle" hint="Off puts Resume and Close at the bottom of the tile. For the classic layout." />}
          <Heading>Buttons</Heading>
          <Toggle of="hub" label="Game hub" hint="Press down on a game: time played, achievements, screenshots and news." scene="hub" />
          <Choose of="tileOpens" label="A on a game" hint="What the A button does." options={[{ data: 'play', label: 'Plays it' }, { data: 'page', label: 'Opens its page' }]} />
          <Heading>Artwork</Heading>
          <Toggle of="logos" label="Game logos" hint="Off writes the name instead." />
          {(s.homeLayout === 'top' || guide) && <Toggle of="heroCrop" label="Keep faces clear of the games" hint="The large picture comes a little closer where the games would hide what it is about. For the layout with the games on top." />}
          {(s.animations || guide) && <Toggle of="heroZoom" label="Slow zoom" hint="The large picture moves gently. It rests while a game runs." />}
          {(s.animations || guide) && <Toggle of="keepMoving" label="Keep zooming hero image" hint="The large picture and its glow also move when you don't touch anything. Off, they rest after 15 seconds, which uses much less power. It still rests when Power use finds a reason." scene="home" />}
          <Toggle of="minimal" label="Only logo and games" hint="Off adds Jump back in, and when you last played." />
        </>}
      </Group>

      <Group icon="bar" title="Bar and button hints" scene="bar">
        <Toggle of="topBar" label="Bar" hint="Pages, Wi-Fi, controller and power in one place." />
        {s.topBar && <>
          <Toggle of="oneBar" label="Everything in one bar" hint="Off is the older bar, with round buttons at the sides." />
          {s.oneBar ? <>
            <Choose of="barHide" label="Hides after" hint="On Home the bar slides away when you don't use it." options={[5, 10, 20, 0].map((data) => ({ data, label: data ? `${data} seconds` : 'Never' }))} />
            <Percent of="barClear" label="See-through bar" hint="The bar, the button hints, the clock, and Quick Access on Home." />
          </> : <>
            <Toggle of="powerButton" label="Power button" hint="At the left of the bar." />
            <Toggle of="settingsButton" label="Settings button" hint="At the left of the bar." />
            <Toggle of="tabStrip" label="Pages on LB and RB" hint="Their icons stand in the middle." />
          </>}
          {(batteryNow() || guide) && <PercentRow />}
        </>}
        <Toggle of="glassFooter" label="Glass button hints" hint="Off is Steam's own black line." />
        <Toggle of="hideTop" label="Hide Steam's top line" hint="The one with Steam's search. It only shows while you are in it." />
        {!s.hideTop && <Percent of="barHome" label="Steam's line on Home" hint="How see-through it is." />}
        {!s.hideTop && <Percent of="barElsewhere" label="Steam's line elsewhere" hint="How see-through it is." />}
        {s.topBar && (s.oneBar || s.tabStrip) && <>
          <Heading>Icons in the bar</Heading>
          {inBar.map((name) => (
            <Row key={name} of={name} label={name} hint="Shows or hides its icon in the bar."><ToggleField label={name} checked={!s.tabsHidden.includes(name)}
              onChange={(on: boolean) => setSettings({ tabsHidden: on ? s.tabsHidden.filter((x) => x !== name) : [...s.tabsHidden, name] })} /></Row>
          ))}
        </>}
      </Group>

      <Group icon="panel" title="Quick Access" scene="quick">
        <Toggle of="floatQuick" label="Floating panel" hint="Off is Steam's own look." />
        {s.floatQuick && <>
          <Choose of="quickTabs" label="Icons" hint="Where the icons of its pages stand." options={[{ data: 'top', label: 'Above the page' }, { data: 'side', label: 'Beside it' }]} />
          <Toggle of="quickSmart" label="Opens the page that fits" hint="Something new: Notifications. In a game: Performance. Otherwise: Settings." />
          <Toggle of="quickAdaptive" label="Only as tall as needed" hint="Off always reaches down to the bottom." />
        </>}
        {(s.floatQuick || guide) && <>
        <Heading>What is in it</Heading>
        <Toggle of="quickTiles" label="Switches as tiles" hint="Off shows Steam's list." />
        {(s.quickTiles || guide) && <Toggle of="quickClean" label="Only sliders and tiles" hint="Leaves out the Bluetooth devices, the controllers and the screen scaling. All of them are in Steam's Settings as well." />}
        <Toggle of="quickBright" label="Brightness" hint="A slider under the volume." />
        <Toggle of="quickGames" label="Recent games" hint="Your last three, on top." />
        <Toggle of="quickDownload" label="Running download" hint="How far it is." />
        <Toggle of="quickGpu" label="Graphics card" hint="Temperature, power and its limit, on the Performance page. Needs LACT." />
        {(there || guide) && <>
          <Heading>Light strip in your PC</Heading>
          <Toggle of="lights" label="Lights" hint="A tile to switch them and choose a mode: A opens it, X turns them on or off. Needs an ASUS board with Aura." />
          {s.lights && <>
            <Choose of="lightsMode" label="Light mode" hint="Follow the game takes the colours of its artwork." options={(Object.keys(MODES) as LightMode[]).map((data) => ({ data, label: MODES[data][0] }))} />
            <Row of="lightsCount" label="Length of the strip" hint="Move it until the white light is the last one on your strip. Then the colours run along it."><SliderField label="Length of the strip" value={s.lightsCount} min={0} max={120} step={1} valueSuffix=" lights" showValue onChange={(lightsCount: number) => setSettings({ lightsCount })} /></Row>
          </>}
        </>}
        <Heading>Over a game</Heading>
        <Toggle of="quickFrost" label="Frosted" hint="Blurs the game behind the panel, as it was when you opened it." />
        {!s.quickFrost && <Percent of="liveGlass" label="See-through" hint="Less is easier to read on bright scenes." max={60} />}
        </>}
        <Heading>Its icons</Heading>
        {QUICK_PAGES.map(([id, name]) => (
          <Row key={id} of={`quick-${id}`} label={name} hint="Shows or hides its icon in Quick Access. Quick Settings and Decky always stay."><ToggleField label={name} checked={!s.quickHidden.includes(id)}
            onChange={(on: boolean) => setSettings({ quickHidden: on ? s.quickHidden.filter((x) => x !== id) : [...s.quickHidden, id] })} /></Row>
        ))}
      </Group>

      <Group icon="gamepad" title="While playing" scene="pause">
        <Heading>Starting</Heading>
        <Toggle of="curtain" label="Artwork while it loads" hint="Off is Steam's black screen." scene="load" />
        {s.curtain && <Toggle of="intro" label="Game intro" hint="The logo comes in with a sweep of light." scene="load" />}
        <Heading>Pause menu</Heading>
        {s.topBar && s.oneBar && <Toggle of="gameBar" label="Bar over the game" hint="Comes together with the pause menu." />}
        <Toggle of="pauseFrame" label="Blurred game behind it" hint="So that the menu is easy to read." />
        {s.pauseFrame && <Toggle of="pauseLive" label="Keeps moving" hint="The live game. Off shows a still picture." />}
        <Percent of="pauseGlass" label="See-through" hint="The menu with Resume." max={95} follows />
        <Heading>Leaving</Heading>
        <Toggle of="returnHome" label="Back to Home" hint="Off goes to the game's page." scene="load" />
        <Toggle of="cloudNote" label="Cloud save message" hint="Says when your save has reached the cloud." scene="saved" />
      </Group>

      <Group icon="library" title="Library and downloads" scene="library">
        <Toggle of="ownLibrary" label="Library" hint="Off shows Steam's own." />
        {s.ownLibrary && <Choose of="libraryColumns" label="Covers in a row" hint="More covers are smaller ones." options={plain(COLUMNS as unknown as number[])} />}
        {s.ownLibrary && <Toggle of="coverTint" label="Colour from the cover" hint="The Library, and the windows with a game's options or its installation, take the main colour of its cover. Off, they have your own background." />}
        {s.ownLibrary && <Toggle of="letters" label="Letters at the side" hint="To jump ahead, when the games are sorted A to Z." />}
        <Toggle of="ownDownloads" label="Downloads" hint="Off shows Steam's own." scene="downloads" />
        <Toggle of="installWindow" label="Install window" hint="Cover, size and drive before a game is installed." scene="install" />
      </Group>

      <Group icon="clock" title="Away and back" scene="clock">
        <Toggle of="clockScreen" label="Clock screen" hint="Your games' artwork and the time." />
        {s.clockScreen && <>
          <Choose of="clockAfter" label="Comes after" hint="How long nothing has to be pressed." options={plain([2, 5, 10, 15, 30], ' minutes')} />
          <Row><ButtonItem layout="below" onClick={() => { Navigation.CloseSideMenus(); showClock(); }}>Show the clock screen</ButtonItem></Row>
        </>}
        <Toggle of="welcome" label="Welcome back" hint="After the PC has slept, until you press a button." scene="welcome" />
        {s.welcome && <Row><ButtonItem layout="below" onClick={() => { Navigation.CloseSideMenus(); showWelcome(); }}>Show Welcome back</ButtonItem></Row>}
        {(s.animations || guide) && <Toggle of="homeRise" label="Home fades in" hint="After Steam's startup video." scene="welcome" />}
      </Group>

      <Group icon="sound" title="Sound" scene="sound">
        <Choose of="sounds" label="Interface sounds" hint="You hear one when you choose." options={(Object.keys(SOUNDS) as SoundSet[]).map((data) => ({ data, label: SOUNDS[data] }))} then={() => playTune('ok')} />
        {s.sounds !== 'steam' && <Row of="soundVolume" label="Loudness" hint="Of these sounds only, not of your games."><SliderField label="Loudness" value={s.soundVolume} min={0} max={100} step={5} valueSuffix="%" showValue
          onChange={(soundVolume: number) => { setSettings({ soundVolume }); playTune('ok'); }} /></Row>}
        <Toggle of="volumePopup" label="Volume indicator" hint="In this look, when the volume changes." />
      </Group>

      <Group icon="menu" title="Steam's own parts" scene="menu">
        <Toggle of="menus" label="Game menus" hint="What opens with the options button, in the middle of the screen." />
        <Percent of="gameGlass" label="See-through game menu" hint="On its own, apart from the other menus." max={95} follows />
        <Toggle of="gamePage" label="A game's page" hint="The one with Install or Play." scene="page" />
        <Toggle of="sgdb" label="SteamGridDB" hint="Where you change a game's artwork." scene="art" />
        <Toggle of="glassKeys" label="Keyboard" hint="Not if you chose a keyboard theme in Steam." scene="keys" />
      </Group>
    </>
  );
}

export function SettingsPanel({ resting }: { resting?: boolean }) {
  const [query, setQuery] = useState('');
  if (resting) return <PanelSection><SafeMode all /></PanelSection>;
  const find = <PanelSectionRow><TextField label="Find a setting" value={query} bShowClearAction onChange={(e: any) => setQuery(e.target.value)} /></PanelSectionRow>;
  if (query.trim()) return (
    <PanelSection>
      {find}
      <style>{`.scs-find-group:not(:has(.scs-found)), .scs-find:has(.scs-found) > .scs-none { display: none; }`}</style>
      <div className="scs-find"><Sought.Provider value={{ query, group: '' }}><Options /><Updates /></Sought.Provider>
        <div className="scs-none" style={{ fontSize: 13, lineHeight: 1.4, margin: '12px 0' }}>Nothing found. Some settings only appear while the part they belong to is switched on.</div></div>
    </PanelSection>
  );
  return (
    <PanelSection>
      {find}
      <SafeMode />
      <NewVersion />
      <Options />
      <Group icon="help" title="Help" scene="home">
        <Group icon="eye" title="What options do" scene="home"><Preview /><Guide.Provider value><Options /></Guide.Provider></Group>
        <Updates />
      </Group>
    </PanelSection>
  );
}

function NewVersion() {
  const { found } = useUpdate();
  return found && <Row><ButtonItem layout="below" onClick={installUpdate}>Update to {found.version}</ButtonItem></Row>;
}
function Updates() {
  const { found, said } = useUpdate(), { updates } = useOwnSettings();
  return <Group icon="download" title="Updates" scene="home">
    <Row of="updates" label="Look for updates"><ToggleField label="Look for updates" description="Asks Vitrine's own GitHub page a few times a day. Each download is checked against the SHA-256 published there, and nothing is installed without you." checked={updates} onChange={(v: boolean) => setSettings({ updates: v })} /></Row>
    <Row><ButtonItem layout="below" label={`Version ${VERSION}`} description={said} onClick={() => (found ? installUpdate() : lookForUpdate())}>{found ? `Update to ${found.version}` : 'Look now'}</ButtonItem></Row>
  </Group>;
}
