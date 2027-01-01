import * as DFL from '@decky/ui';
import { report } from './report';
import { getSettings } from './settings';
import { WAKE } from './wakeSound';

/*
 * Steam plays every sound of its interface through one function that gets the address of a file. Sounds for moving, choosing and
 * opening are made here instead, note by note, so there are no files to install. Only the alarm of a timer stays Steam's: it has to be heard.
 */

export type SoundSet = 'steam' | 'soft' | 'glass' | 'wood';
export const SOUNDS: Record<SoundSet, string> = { steam: "Steam's own", soft: 'Soft', glass: 'Glass', wood: 'Wood' };

interface Voice { base: number; parts: [times: number, level: number][]; length: number; bend: number; type: OscillatorType; level: number }
const VOICES: Record<Exclude<SoundSet, 'steam'>, Voice> = {
  soft: { base: 392, parts: [[1, 1], [2, 0.14]], length: 0.11, bend: 0.97, type: 'sine', level: 1 },
  glass: { base: 784, parts: [[1, 1], [2.76, 0.24], [5.4, 0.08]], length: 0.32, bend: 1, type: 'sine', level: 0.6 },
  wood: { base: 330, parts: [[1, 1], [2.42, 0.4]], length: 0.055, bend: 0.62, type: 'triangle', level: 1.15 },
};

/** Each sound as notes: semitones from the voice's own, when it starts, how loud, how long. */
type Note = [semitones: number, at?: number, level?: number, longer?: number];
const TUNES = {
  move: [[0, 0, 0.42]],
  tab: [[5, 0, 0.6]],
  ok: [[7, 0, 0.7], [12, 0.045, 0.8]],
  open: [[5, 0, 0.6], [12, 0.06, 0.65]],
  close: [[12, 0, 0.55], [5, 0.06, 0.55]],
  on: [[7, 0, 0.7], [14, 0.06, 0.7]],
  off: [[7, 0, 0.6], [2, 0.06, 0.6]],
  up: [[4, 0, 0.45]],
  down: [[2, 0, 0.45]],
  end: [[-12, 0, 0.8]],
  no: [[-5, 0, 0.8], [-6, 0.1, 0.8]],
  volume: [[9, 0, 0.6]],
  type: [[3, 0, 0.3, 0.6]],
  start: [[0, 0, 0.6, 2], [7, 0.09, 0.6, 2], [12, 0.18, 0.65, 2.5], [16, 0.27, 0.7, 4]],
  toast: [[7, 0, 0.55, 2], [14, 0.1, 0.6, 3]],
  message: [[12, 0, 0.55, 1.6], [16, 0.09, 0.6, 2.4]],
  trophy: [[0, 0, 0.55, 2], [4, 0.08, 0.55, 2], [7, 0.16, 0.6, 2], [12, 0.24, 0.65, 4], [19, 0.36, 0.45, 4]],
  shot: [[19, 0, 0.5, 0.5], [12, 0.06, 0.55, 0.7]],
  record: [[7, 0, 0.6, 1.5], [12, 0.12, 0.65, 2]],
  stop: [[12, 0, 0.6, 1.5], [7, 0.12, 0.6, 2]],
} satisfies Record<string, Note[]>;
type Tune = keyof typeof TUNES;

const FILES: Record<string, Tune> = {
  deck_ui_navigation: 'move', deck_ui_tile_scroll: 'move', deck_ui_tab_transition_01: 'tab', deck_ui_default_activation: 'ok', confirmation_positive: 'ok',
  confirmation_negative: 'no', deck_ui_show_modal: 'open', deck_ui_side_menu_fly_in: 'open', deck_ui_into_game_detail: 'open',
  deck_ui_hide_modal: 'close', deck_ui_side_menu_fly_out: 'close', deck_ui_out_of_game_detail: 'close', deck_ui_switch_toggle_on: 'on',
  deck_ui_switch_toggle_off: 'off', deck_ui_slider_up: 'up', deck_ui_slider_down: 'down', bumper_end: 'end', deck_ui_bumper_end_02: 'end',
  deck_ui_volume: 'volume', deck_ui_typing: 'type', deck_ui_launch_game: 'start',
  deck_ui_misc_01: 'ok', deck_ui_misc_08: 'tab', deck_ui_misc_10: 'ok', pop_sound: 'tab', deck_ui_toast: 'toast', desktop_toast_default: 'toast', desktop_toast_short: 'toast',
  deck_ui_message_toast: 'message', deck_ui_achievement_toast: 'trophy', camera1: 'shot', recording_highlight: 'shot', recording_start: 'record', recording_stop: 'stop',
};
/** Sounds a newer Steam may bring, by what their names have in common. */
const LIKE: [RegExp, Tune][] = [
  [/achiev/, 'trophy'], [/message|chat/, 'message'], [/toast|notif/, 'toast'], [/camera|screenshot|highlight/, 'shot'], [/record.*(stop|end)/, 'stop'], [/record/, 'record'],
  [/toggle.*off|_off$/, 'off'], [/toggle|_on$/, 'on'], [/hide|close|fly_?out|out_of/, 'close'], [/show|open|fly_?in|into/, 'open'], [/negative|error|fail|invalid/, 'no'],
  [/bumper|end/, 'end'], [/tab|transition/, 'tab'], [/volume/, 'volume'], [/typing|key/, 'type'], [/launch|start/, 'start'], [/nav|scroll|move|focus/, 'move'],
];
const left = new Set<string>(); // what Steam still played itself, for the help page
const tuneFor = (url: unknown): Tune | undefined => {
  const name = /([^/\\]+)\.\w+(?:[?#].*)?$/.exec(String(url))?.[1] ?? '';
  if (FILES[name]) return FILES[name];
  // Only Steam's own interface sounds: not music, trailers, or sounds another plugin brings.
  if (/alarm|timer/i.test(name) || !/(^|\/)sounds\/[^/]+\.(wav|mp3|ogg|m4a)/i.test(String(url))) return undefined;
  return LIKE.find(([like]) => like.test(name.toLowerCase()))?.[1] ?? 'ok';
};

/** Plays into `to` and tells how long it takes. */
function sing(tune: Tune, set: Exclude<SoundSet, 'steam'>, volume: number, to: AudioNode, from = to.context.currentTime): number {
  const ctx = to.context, v = VOICES[set];
  const loud = 0.42 * v.level * Math.pow(Math.max(0, Math.min(100, volume)) / 100, 1.6);
  let end = 0;
  if (!loud) return end;
  for (const [semitones, at = 0, level = 1, longer = 1] of TUNES[tune] as Note[]) {
    for (const [times, part] of v.parts) {
      const length = (v.length * longer) / Math.sqrt(times), t = from + at + 0.005;
      const pitch = v.base * times * 2 ** (semitones / 12);
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = v.type;
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * v.bend, t + length);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(loud * level * part, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      osc.connect(gain).connect(to);
      osc.start(t);
      osc.stop(t + length + 0.02);
      end = Math.max(end, at + length + 0.025);
    }
  }
  return end;
}

const player = (): any => {
  const w = window as any;
  const store = w.SteamUIStore?.m_GamepadUIAudioStore ?? w.SteamUIStore?.GamepadUIAudio
    ?? (() => { try { return (DFL.findModuleExport as any)?.((e: any) => e?.GamepadUIAudio)?.GamepadUIAudio; } catch { return undefined; } })();
  return store?.m_AudioPlaybackManager ?? store?.AudioPlaybackManager;
};

let own: AudioContext | undefined;
/** Where Steam's sounds go, so these reach the same speakers. */
async function output(): Promise<AudioNode> {
  try {
    const to = await player()?.GetActiveDestination?.();
    if (to?.context?.createOscillator) return to;
  } catch { /* straight to the speakers instead */ }
  own ??= new AudioContext();
  return own.destination;
}

let last = 0;
export function playTune(tune: Tune): boolean {
  const { sounds, soundVolume } = getSettings();
  if (sounds === 'steam' || !VOICES[sounds]) return false;
  // Holding a direction moves faster than sounds can end.
  const now = Date.now();
  if (['move', 'up', 'down', 'type'].includes(tune) && now - last < 40) return true;
  last = now;
  output().then(async (to) => {
    const ctx = to.context as AudioContext;
    if (ctx.state === 'suspended') await ctx.resume?.();
    sing(tune, sounds, soundVolume, to);
  }).catch((e) => report('Sounds', String(e)));
  return true;
}

let woken: Promise<AudioBuffer> | undefined;
/** The sound of waking up, as loud as Scarlett's others. Silent if those are Steam's own at no volume. */
export function playWake() {
  const { soundVolume } = getSettings();
  output().then(async (to) => {
    const ctx = to.context as AudioContext;
    if (ctx.state === 'suspended') await ctx.resume?.();
    woken ??= ctx.decodeAudioData(Uint8Array.from(atob(WAKE), (c) => c.charCodeAt(0)).buffer);
    const from = ctx.createBufferSource(), gain = ctx.createGain();
    from.buffer = await woken; gain.gain.value = 0.9 * Math.pow(Math.max(0, Math.min(100, soundVolume)) / 100, 1.2);
    from.connect(gain).connect(to); from.start();
  }).catch((e) => { woken = undefined; report('Sounds', String(e)); });
}

/** Puts these sounds in place of Steam's; the answer takes them out again. */
export function hookSounds(): () => void {
  let patch: DFL.Patch | undefined, tries = 0;
  const hook = () => {
    const p = player();
    const at = p && typeof p.PlayAudioURL === 'function' ? (Object.prototype.hasOwnProperty.call(p, 'PlayAudioURL') ? p : Object.getPrototypeOf(p)) : null;
    if (!at) { report('Sounds', `Steam's player not found (${++tries})`); return tries > 15; }
    patch = DFL.replacePatch(at, 'PlayAudioURL', (args) => {
      try {
        const tune = tuneFor(args[0]);
        if (!tune || !playTune(tune)) {
          if (!tune && left.size < 8) { left.add(String(args[0]).split('/').slice(-2).join('/').slice(-40)); report('Sounds', `connected; still Steam's: ${[...left].join(', ')}`); }
          return DFL.callOriginal;
        }
      } catch { return DFL.callOriginal; }
      // What Steam gets for a sound of its own.
      return { url: args[0], StopPlayback() {}, NotifyPlaybackFinished() {}, RegisterOnPlaybackFinished(done: () => void) { setTimeout(() => done?.(), 200); } };
    });
    report('Sounds', 'connected');
    return true;
  };
  const timer = setInterval(() => { if (hook()) clearInterval(timer); }, 2000);
  if (hook()) clearInterval(timer);
  return () => { clearInterval(timer); patch?.unpatch(); own?.close?.(); own = undefined; };
}
