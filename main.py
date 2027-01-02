"""Scarlett Shell's helper: hands the picture of the running game to the pause menu, for its blurred background.

While the pause menu is open it can also ask gamescope to blur the running game itself, which needs no picture at all.

It also keeps one small picture per game, of where you stopped, for the Home screen. Those stay in this plugin's own folder.

It asks gamescope, SteamOS's own compositor, for one picture each time a menu opens. That large one is kept in memory only, for as long
as the menu is open, and can be read on this device alone, at an address that changes with every picture.

And it drives a light strip on an ASUS board, through the board's own light controller.
"""
import asyncio
import base64
import colorsys
import glob
import json
import math
import os
import random
import re
import secrets
import select
import shutil
import struct
import tempfile
import threading
import time

try:
    import decky
    log = decky.logger
except ImportError:  # when tested on its own
    import logging
    log = logging.getLogger("scarlett-shell")

END = b"IEND\xaeB`\x82"  # how every complete PNG ends
OLD = "/tmp/gamescope.png"  # where gamescope puts it when asked the older way


def _env(**more):
    env = {k: v for k, v in os.environ.items() if k not in ("LD_LIBRARY_PATH", "LD_PRELOAD")}
    env.setdefault("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}")
    env.update(more)
    return env


async def _run(args, env, seconds=2.0):
    p = await asyncio.create_subprocess_exec(*args, env=env, stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL)
    try:
        return await asyncio.wait_for(p.wait(), seconds)
    except asyncio.TimeoutError:
        p.kill()
        await p.wait()
        return -1


async def _complete(path, seconds):
    """The picture, once it has been written to the end."""
    for _ in range(int(seconds / 0.03)):
        try:
            with open(path, "rb") as f:
                data = f.read()
            if data.endswith(END):
                return data
        except OSError:
            pass
        await asyncio.sleep(0.03)
    return None


def _sockets(runtime):
    named = os.environ.get("GAMESCOPE_WAYLAND_DISPLAY")
    found = [os.path.basename(p) for p in sorted(glob.glob(os.path.join(runtime, "gamescope-*")), key=os.path.getmtime, reverse=True)
             if re.fullmatch(r"gamescope-\d+", os.path.basename(p))]  # others lie there too: the frame limiter's, its statistics
    return ([named] if named else []) + [x for x in found if x != named]


async def _talk(display, wishes):
    """Sets numbers on the root window of an X display, in X's own language: quicker than starting a program for it.

    Only names that gamescope itself has made known count, so this does nothing anywhere else. True if all of them were set."""
    reader, writer = await asyncio.open_unix_connection(f"/tmp/.X11-unix/X{display}")
    try:
        writer.write(struct.pack("<BxHHHHxx", 0x6C, 11, 0, 0, 0))
        ok, _, _, _, more = struct.unpack("<BBHHH", await reader.readexactly(8))
        rest = await reader.readexactly(more * 4)
        if ok != 1:
            return False
        vendor, formats = struct.unpack("<H", rest[16:18])[0], rest[21]
        root = struct.unpack("<I", rest[32 + (vendor + 3) // 4 * 4 + formats * 8:][:4])[0]
        for name, value in wishes:
            raw = name.encode()
            raw += b"\0" * (-len(raw) % 4)
            writer.write(struct.pack("<BBHHxx", 16, 1, 2 + len(raw) // 4, len(name)) + raw)
            while True:  # its answer; anything else that comes in between is passed over
                got = await reader.readexactly(32)
                if got[0] == 1:
                    break
                if got[0] == 0:
                    return False
            atom = struct.unpack("<I", got[8:12])[0]
            if not atom:
                return False
            writer.write(struct.pack("<BBHIIIBxxxII", 18, 0, 7, root, atom, 6, 32, 1, value))
        writer.write(struct.pack("<BBH", 43, 0, 1))  # any question: once it is answered, the rest has been done
        while True:
            got = await reader.readexactly(32)
            if got[0] in (0, 1):
                return got[0] == 1
    finally:
        writer.close()


DESK = ("org.kde.ScreenBrightness", "/org/kde/ScreenBrightness", "org.kde.ScreenBrightness")


async def _busctl(*args):
    """What the desktop answers, or nothing where there is none. It isn't started for this."""
    tool = shutil.which("busctl")
    if not tool:
        return None
    env = _env()
    env.setdefault("DBUS_SESSION_BUS_ADDRESS", f"unix:path={env['XDG_RUNTIME_DIR']}/bus")
    p = await asyncio.create_subprocess_exec(tool, "--user", "--auto-start=no", *args, env=env, stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
    try:
        out, _ = await asyncio.wait_for(p.communicate(), 2)
    except asyncio.TimeoutError:
        p.kill()
        await p.wait()
        return None
    return out.decode(errors="replace").strip() if p.returncode == 0 else None


async def _desk(level):
    """The desktop's own brightness of the first screen, in percent; sets it first unless level is negative. None without a desktop."""
    names = await _busctl("get-property", *DESK, "DisplaysDBusNames")
    screens = [x.strip('"') for x in (names or "").split()[2:]]
    if not screens:
        return None
    at = [f"{DESK[1]}/{x}" for x in screens]
    kind = DESK[2] + ".Display"
    most = [int((await _busctl("get-property", DESK[0], x, kind, "MaxBrightness") or "i 0").split()[1]) for x in at]
    if level >= 0:
        for x, m in zip(at, most):
            if m:
                await _busctl("call", DESK[0], x, kind, "SetBrightness", "iu", str(round(m * level / 100)), "1")  # 1: without the desktop's own sign
        return level
    now = await _busctl("get-property", DESK[0], at[0], kind, "Brightness")
    return round(int(now.split()[1]) * 100 / most[0]) if now and most[0] else None


def _pq(y):
    p = y ** (2610 / 16384)
    return ((3424 / 4096 + 2413 / 128 * p) / (1 + 2392 / 128 * p)) ** (2523 / 32)


def _light(v):
    p = v ** (32 / 2523)
    return (max(p - 3424 / 4096, 0) / (2413 / 128 - 2392 / 128 * p)) ** (16384 / 2610)


def _cube(size, f):
    v = [f"{f(i / (size - 1)):.6f}" for i in range(size)]
    return f"LUT_3D_SIZE {size}\n" + "".join(f"{r} {g} {b}\n" for b in v for g in v for r in v)


LACT = "/run/lactd.sock"
KEEP = 5  # pictures of where you stopped; the oldest go first
LARGEST = 700_000


def _folder():
    try:
        base = decky.DECKY_PLUGIN_RUNTIME_DIR
    except NameError:
        base = os.environ.get("SCARLETT_TEST_DIR", tempfile.gettempdir())
    path = os.path.join(base, "moments")
    os.makedirs(path, exist_ok=True)
    return path


def _file(appid):
    return os.path.join(_folder(), f"{int(appid)}.jpg")


def _all():
    found = [(p, os.path.getmtime(p)) for p in glob.glob(os.path.join(_folder(), "*.jpg")) if os.path.basename(p)[:-4].isdigit()]
    return sorted(found, key=lambda x: x[1], reverse=True)


AURA = "00000B05:000019AF"  # the light controller on many ASUS boards
MOST = 120  # lights on one connector
MILLIAMPS = 2500  # the connector can give 3000


def _hsv(h, s=1.0, v=1.0):
    return colorsys.hsv_to_rgb(h % 1, s, v)


def _mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


class Lights:
    """A light strip on the board's addressable connectors. Every picture of it is worked out here and sent as plain colours, which the
    controller only shows and never stores. One thread does it all; it sleeps while nothing on the strip moves."""
    MOVING = {"breathe": 20, "cycle": 12, "rainbow": 25, "comet": 30, "stars": 20, "wave": 25}  # pictures a second

    def __init__(self):
        self.cond = threading.Condition()
        self.want = None  # what the strip should show
        self.rows = []  # the connectors: channel, number
        self.fd = None
        self.thread = None
        self.ended = False
        self.dark = None  # since when it is dark for the PC's sleep
        self.length = 0.0  # until when it shows how long it is
        self.stars = []

    @staticmethod
    def find():
        for d in glob.glob("/sys/class/hidraw/*"):
            try:
                with open(d + "/device/uevent") as f:
                    if AURA in f.read():
                        path = "/dev/" + os.path.basename(d)
                        return path if os.access(path, os.R_OK | os.W_OK) else None
            except OSError:
                pass
        return None

    def _send(self, *b):
        os.write(self.fd, bytes([0xEC, *b]).ljust(65, b"\0"))

    def _read(self, seconds):
        return os.read(self.fd, 65) if select.select([self.fd], [], [], seconds)[0] else b""

    def _open(self):
        path = self.find()
        if not path:
            return False
        self.fd = os.open(path, os.O_RDWR | os.O_NONBLOCK | os.O_CLOEXEC)
        if not self.rows:  # asks which connectors there are
            for c in range(8):
                while self._read(0.01):
                    pass
                self._send(0x31, c)
                self._send(0xB1)
                r = self._read(0.5)
                if len(r) < 6 or r[1] != 0x31 or r[2] != c or not r[3]:
                    break
                if r[3] & 0xF0 == 0x20:
                    self.rows.append((c, r[3] & 15))
        if not self.rows:
            self._close()
            return False
        for c, _ in self.rows:
            self._send(0x35, c, 0, 0, 0xFF)  # from here on it shows what it is sent
        return True

    def _close(self):
        if self.fd is not None:
            os.close(self.fd)
            self.fd = None

    def there(self):
        """Whether there is a strip's controller here that can be used."""
        with self.cond:
            if self.fd is not None:
                return True
            try:
                return self._open()
            except OSError as e:
                log.info("lights: %s", e)
                self._close()
                return False

    def set(self, want):
        clean = {"on": bool(want.get("on")), "mode": str(want.get("mode") or "colour"), "level": max(0.0, min(1.0, float(want.get("level", 70)) / 100)), "count": max(0, min(MOST, int(want.get("count") or 0))),
                 "colours": [tuple(max(0, min(255, int(x))) / 255 for x in c[:3]) for c in (want.get("colours") or [])[:8] if len(c) >= 3] or [(1.0, 0.9, 0.75)]}
        with self.cond:
            if want.get("measure"):
                self.length = time.monotonic() + 4
            self.want = clean
            if not self.thread:
                self.ended = False
                self.thread = threading.Thread(target=self._run, name="lights", daemon=True)
                self.thread.start()
            self.cond.notify()

    def sleep(self):
        with self.cond:
            self.dark = time.monotonic()
            self.cond.notify()

    def stop(self):
        with self.cond:
            self.ended = True
            self.cond.notify()
        if self.thread:
            self.thread.join(2)
            self.thread = None
        self._close()

    def picture(self, w, t, n):
        """The colours of n lights at the time t, each from 0 to 1, as the eye sees them."""
        c, mode = w["colours"], w["mode"]
        if mode == "cycle":
            return [_hsv(t / 24)] * n
        if mode == "rainbow":
            return [_hsv(i / n - t / 8) for i in range(n)]
        if mode == "breathe":
            k = 0.18 + 0.82 * (0.5 - 0.5 * math.cos(t * math.tau / 5)) ** 1.3
            return [tuple(x * k for x in c[0])] * n
        if mode == "wave":
            deep = tuple(x * 0.22 for x in c[0])
            return [_mix(deep, c[0], (0.5 + 0.5 * math.sin(i / n * math.tau * 1.5 - t * 1.6)) ** 1.5) for i in range(n)]
        if mode == "comet":
            tail = max(4.0, n * 0.4)
            head = (t / 2.6 % 1) * (n + tail)
            return [tuple(x * max(0.0, 1 - (head - i) / tail) ** 1.6 for x in c[0]) if i <= head else tuple(x * max(0.0, 1 - (i - head)) for x in c[0]) for i in range(n)]
        if mode == "stars":
            self.stars = [s for s in self.stars if t - s[1] < s[2] and s[0] < n and s[1] <= t]
            if len(self.stars) < max(2, n // 5) and random.random() < 0.35:
                self.stars.append((random.randrange(n), t, random.uniform(1.2, 3.2)))
            out = [tuple(x * 0.07 for x in c[0])] * n
            for at, began, lasts in self.stars:
                out[at] = _mix(out[at], _mix(c[0], (1, 1, 1), 0.35), math.sin((t - began) / lasts * math.pi) ** 2)
            return out
        if len(c) == 1 or n == 1:
            return [c[0]] * n
        out = []
        for i in range(n):
            at = i / (n - 1) * (len(c) - 1)
            k = min(int(at), len(c) - 2)
            out.append(_mix(c[k], c[k + 1], at - k))
        return out

    def _show(self, colours, level, rest):
        """Sends it. The lights are far brighter in the dark tones than a screen is, which the power evens out."""
        raw = [tuple((x ** 2.2) * level for x in c) for c in colours]
        uses = sum(map(sum, raw)) * 20  # milliamps: 20 for each of a light's three colours
        if uses > MILLIAMPS:
            raw = [tuple(x * MILLIAMPS / uses for x in c) for c in raw]
        flat = [max(0, min(255, int(x * 255 + 0.5))) for c in raw for x in c] + [0] * (3 * rest)
        total = len(flat) // 3
        for _, row in self.rows:
            for o in range(0, total, 20):
                k = min(20, total - o)
                self._send(0x40, row | (0x80 if o + k >= total else 0), o, k, *flat[o * 3:(o + k) * 3])

    def _run(self):
        slept = lambda: time.clock_gettime(time.CLOCK_BOOTTIME) - time.clock_gettime(time.CLOCK_MONOTONIC)
        asleep, shown, before, since, last, began = slept(), None, None, 0.0, None, time.monotonic()
        while True:
            with self.cond:
                if self.ended:
                    return
                now, gone = time.monotonic(), slept()
                if gone - asleep > 2:  # the PC has slept: the controller starts anew
                    self._close()
                    self.dark, last, before = None, None, None
                asleep = gone
                if self.dark and now - self.dark > 30:
                    self.dark = None  # it stayed awake after all
                want, measure, dark = self.want, now < self.length, self.dark
                wait = 2.0
                try:
                    if self.fd is None and not self._open():
                        raise OSError("not there")
                    n = want["count"] or MOST
                    key = (want["on"] and not dark, want["mode"], tuple(want["colours"]), want["level"], n, measure)
                    if key != shown:  # from what is there now to the new one
                        before, since, shown = last, now, key
                    if measure:  # as many as it is told to have, and the last one white
                        colours, level = [(0.1, 0.35, 1.0)] * (n - 1) + [(1, 1, 1)], 0.6
                    elif not key[0]:
                        colours, level = [(0, 0, 0)] * n, 0.0
                    else:
                        colours, level = self.picture(want, now - began, n), want["level"]
                    part = 1 if measure or dark else min(1.0, (now - since) / 0.7)
                    lit = [tuple(x * level ** (1 / 2.2) for x in c) for c in colours]
                    if part < 1 and before and len(before) == n:
                        lit = [_mix(a, b, part) for a, b in zip(before, lit)]
                    else:
                        part = 1
                    if lit != last:
                        self._show(lit, 1, MOST - n)
                        last = lit
                    if part < 1:
                        wait = 1 / 30
                    elif key[0] and not measure and want["mode"] in self.MOVING:
                        wait = 1 / self.MOVING[want["mode"]]
                    elif measure:
                        wait = 0.2
                except OSError as e:
                    if self.fd is not None:
                        log.info("lights: %s", e)
                    self._close()
                    last = None
                self.cond.wait(max(0.002, wait - (time.monotonic() - now)))


class Plugin:
    lights = None
    server = None
    port = 0
    key = ""
    picture = b""
    way = ""
    dimmed = None  # which gamescope has been given its brightness, and which level
    dimming = None
    card = None  # the graphics card, as LACT calls it
    limiting = None
    blurring = None  # ends the blur by itself should nobody do it

    async def _answer(self, reader, writer):
        try:
            line = (await asyncio.wait_for(reader.readline(), 3)).decode("latin-1").split(" ")
            while (await asyncio.wait_for(reader.readline(), 3)) not in (b"\r\n", b"\n", b""):
                pass
            right = len(line) > 1 and line[0] == "GET" and self.key and secrets.compare_digest(line[1], f"/{self.key}.png")
            body = self.picture if right else b""
            writer.write((f"HTTP/1.1 {'200 OK' if body else '404 Not Found'}\r\nContent-Type: image/png\r\nContent-Length: {len(body)}\r\n"
                          "Cache-Control: no-store\r\nAccess-Control-Allow-Origin: *\r\nCross-Origin-Resource-Policy: cross-origin\r\nConnection: close\r\n\r\n").encode() + body)
            await writer.drain()
        except Exception:
            pass
        finally:
            writer.close()

    async def _take(self):
        env = _env()
        tool = shutil.which("gamescopectl")
        if tool:
            for socket in _sockets(env["XDG_RUNTIME_DIR"])[:2]:
                folder = tempfile.mkdtemp(prefix="scarlett-shell-")
                try:
                    path = os.path.join(folder, "frame.png")
                    if await _run([tool, "screenshot", path], _env(GAMESCOPE_WAYLAND_DISPLAY=socket)) == 0:
                        data = await _complete(path, 1.5)
                        if data:
                            return data, "gamescopectl"
                finally:
                    shutil.rmtree(folder, ignore_errors=True)
        tool = shutil.which("xprop")
        if tool:
            try:
                os.remove(OLD)
            except OSError:
                pass
            for display in [":0", ":1"]:
                if await _run([tool, "-display", display, "-root", "-f", "GAMESCOPECTRL_REQUEST_SCREENSHOT", "32c", "-set", "GAMESCOPECTRL_REQUEST_SCREENSHOT", "0"], env) == 0:
                    data = await _complete(OLD, 1.5)
                    try:
                        os.remove(OLD)
                    except OSError:
                        pass
                    if data:
                        return data, "xprop"
        return None, "nothing answered"

    async def frame(self):
        """Address of a picture of the game as it is right now, or an empty one."""
        try:
            data, way = await self._take()
            if not data:
                return {"url": "", "way": way}
            return {"url": await self._offer(data), "way": f"{way}, {len(data) // 1024} KB"}
        except Exception as e:
            log.warning("no picture of the game: %s", e)
            return {"url": "", "way": f"{type(e).__name__}: {e}"}

    def _level_file(self):
        try:
            base = decky.DECKY_PLUGIN_SETTINGS_DIR
        except NameError:
            base = os.environ.get("SCARLETT_TEST_DIR", tempfile.gettempdir())
        return os.path.join(base, "brightness")

    def _level(self):
        try:
            with open(self._level_file()) as f:
                return max(10, min(100, int(f.read())))
        except (OSError, ValueError):
            return 100

    async def brightness(self, level):
        """Percent of the picture's full light. Negative only asks. -1 as the answer: not possible here."""
        level = int(level)
        only_asked = level < 0
        if level >= 0:
            level = max(10, min(100, level))
        if glob.glob("/sys/class/backlight/*"):
            return -1  # a screen of its own: Steam has its slider for that
        self.dimming = self.dimming or asyncio.Lock()
        async with self.dimming:
            desk = await _desk(level)
            if desk is not None:
                return desk
            if level >= 0:
                with open(self._level_file(), "w") as f:
                    f.write(str(level))
            else:
                level = self._level()
            return level if await self._dim(level, only_asked) else -1

    async def _dim(self, level, only_asked=False):
        """Has gamescope dim everything it shows, games as well: a table of colours for ordinary pictures, and one for HDR."""
        env = _env()
        tool = shutil.which("gamescopectl")
        for socket in _sockets(env["XDG_RUNTIME_DIR"])[:2] if tool else []:
            try:
                which = (socket, os.stat(os.path.join(env["XDG_RUNTIME_DIR"], socket)).st_ino)
            except OSError:
                continue
            if self.dimmed == (which, level) or only_asked and (self.dimmed is None or self.dimmed[0] != which) and level >= 100:
                return True
            words = []
            if level < 100:
                k = level / 100
                folder = os.path.dirname(_folder())
                self.slot = 1 - getattr(self, "slot", 0)  # gamescope may still be reading the last ones
                for name, size, f in (("g22", 2, lambda v: v * k ** (1 / 2.2)), ("pq", 17, lambda v: _pq(k * _light(v)) if v else 0.0)):
                    path = os.path.join(folder, f"dim{self.slot}_{name}.cube")
                    if " " in path:
                        return False
                    with open(path, "w") as out:
                        out.write(_cube(size, f))
                    words.append(path)
            if await _run([tool, "set_look", *words], _env(GAMESCOPE_WAYLAND_DISPLAY=socket)) == 0:
                self.dimmed = (which, level)
                return True
        return False

    async def _lact(self, command, args=None):
        """Asks LACT's daemon, which looks after the graphics card. Its socket belongs to this user; nothing here needs more rights."""
        reader, writer = await asyncio.wait_for(asyncio.open_unix_connection(LACT, limit=4 << 20), 2)
        try:
            writer.write(json.dumps({"command": command, **({} if args is None else {"args": args})}).encode() + b"\n")
            answer = json.loads(await asyncio.wait_for(reader.readline(), 4))
        finally:
            writer.close()
        if answer.get("status") != "ok":
            raise RuntimeError(f"{command}: {answer.get('data')}")
        return answer.get("data")

    async def _card(self):
        """The graphics card games run on: the one of its own, not the small one in the processor."""
        if not self.card:
            all_ = await self._lact("list_devices")
            own = [x for x in all_ if x.get("device_type") == "Dedicated"] or all_
            self.card = (own[0]["id"], own[0].get("name") or "") if own else None
        return self.card

    async def gpu(self):
        """How the graphics card is doing, or nothing where there is no LACT or it can't limit the power."""
        if not os.path.exists(LACT):
            return None
        try:
            card = await self._card()
            if not card:
                return None
            s = await self._lact("device_stats", {"id": card[0]})
            power, temps, fan = s.get("power") or {}, s.get("temps") or {}, s.get("fan") or {}
            if not (power.get("cap_current") and power.get("cap_min") and power.get("cap_max")):
                return None
            watts = power.get("average") if power.get("average") is not None else power.get("current")
            return {"name": card[1], "temp": (temps.get("edge") or {}).get("current") or 0, "watts": watts or 0, "fan": int(fan.get("speed_current") or 0), "busy": int(s.get("busy_percent") or 0),
                    "cap": round(power["cap_current"]), "min": round(power["cap_min"]), "max": round(power["cap_max"]), "usual": round(power.get("cap_default") or power["cap_max"])}
        except Exception as e:
            self.card = None
            log.info("LACT: %s", e)
            return None

    async def gpu_busy(self):
        """How much the busiest graphics card has to do, in percent, or -1 where the system doesn't say."""
        most = -1
        for path in glob.glob("/sys/class/drm/card*/device/gpu_busy_percent"):
            try:
                with open(path) as f:
                    most = max(most, int(f.read()))
            except (OSError, ValueError):
                pass
        return most

    async def gpu_limit(self, watts):
        """Changes LACT's power limit and nothing else of what is set there. Answers with the limit that holds now, 0 if it didn't work."""
        self.limiting = self.limiting or asyncio.Lock()
        async with self.limiting:
            try:
                now = await self.gpu()
                if not now:
                    return 0
                watts = max(now["min"], min(now["max"], int(watts)))
                card = self.card[0]
                config = await self._lact("get_gpu_config", {"id": card})
                if not isinstance(config, dict):
                    return 0  # nothing set up in LACT for this card: then its own window comes first
                config["power_cap"] = float(watts)
                await self._lact("set_gpu_config", {"id": card, "config": config})
                await self._lact("confirm_pending_config", {"command": "confirm"})
                after = await self.gpu()
                return after["cap"] if after else 0
            except Exception as e:
                log.warning("LACT: %s", e)
                return 0

    async def blur(self, on):
        """Has gamescope blur the running game, live, or stop it. Must be asked for again every few seconds, or it ends."""
        if self.blurring:
            self.blurring.cancel()
            self.blurring = None
        wishes = [("GAMESCOPE_BLUR_FADE_DURATION", 160), ("GAMESCOPE_BLUR_RADIUS", 34), ("GAMESCOPE_BLUR_MODE", 2)] if on else [("GAMESCOPE_BLUR_MODE", 0)]
        done = False
        for display in (0, 1):
            try:
                if await asyncio.wait_for(_talk(display, wishes), 1):
                    done = True
                    break
            except Exception as e:
                log.info("display %s: %s", display, e)
        if on and done:
            self.blurring = asyncio.create_task(self._end())
        return done

    async def _end(self):
        await asyncio.sleep(12)
        self.blurring = None
        await self.blur(False)

    async def whole(self):
        """Address of a picture of everything on the screen, menus included: tells whether the game can be seen behind them."""
        env = _env()
        tool = shutil.which("gamescopectl")
        for socket in _sockets(env["XDG_RUNTIME_DIR"])[:2] if tool else []:
            folder = tempfile.mkdtemp(prefix="scarlett-shell-")
            try:
                path = os.path.join(folder, "whole.png")
                if await _run([tool, "screenshot", path, "3"], _env(GAMESCOPE_WAYLAND_DISPLAY=socket)) == 0:
                    data = await _complete(path, 4)
                    if data:
                        return await self._offer(data)
            finally:
                shutil.rmtree(folder, ignore_errors=True)
        return ""

    async def _offer(self, data):
        if not self.server:
            self.server = await asyncio.start_server(self._answer, "127.0.0.1", 0)
            self.port = self.server.sockets[0].getsockname()[1]
        self.picture, self.key = data, secrets.token_urlsafe(24)
        return f"http://127.0.0.1:{self.port}/{self.key}.png"

    async def save_moment(self, appid, picture):
        """Keeps a small JPEG, sent as base64, of where a game was left."""
        data = base64.b64decode(str(picture), validate=True)
        if not data.startswith(b"\xff\xd8\xff") or len(data) > LARGEST:
            return False
        path = _file(appid)
        with open(path + ".new", "wb") as f:
            f.write(data)
        os.replace(path + ".new", path)
        for old, _ in _all()[KEEP:]:
            os.remove(old)
        return True

    async def moments(self):
        return [{"appid": int(os.path.basename(p)[:-4]), "at": int(t)} for p, t in _all()]

    async def moment(self, appid):
        try:
            with open(_file(appid), "rb") as f:
                return base64.b64encode(f.read()).decode()
        except OSError:
            return ""

    async def clear_moments(self):
        for p, _ in _all():
            os.remove(p)

    async def forget(self):
        self.picture, self.key = b"", ""

    async def lights_there(self):
        """Whether the board has a light controller this helper knows."""
        self.lights = self.lights or Lights()
        return await asyncio.to_thread(self.lights.there)

    async def lights_set(self, want):
        if not await self.lights_there():
            return False
        self.lights.set(want)
        return True

    async def lights_sleep(self):
        """Dark while the PC sleeps. It comes back by itself."""
        if self.lights and self.lights.thread:
            self.lights.sleep()

    async def names(self, old):
        """What Steam calls its parts now, for names of older versions. From the list of the DeckThemes project: the copy CSS Loader keeps, or
        one of our own where there is none. Nothing about this PC is sent."""
        theirs = os.path.expanduser("~/homebrew/themes/css_translations.json")
        mine = os.path.join(os.path.dirname(_folder()), "names.json")
        age = lambda p: time.time() - os.path.getmtime(p) if os.path.exists(p) else float("inf")
        if min(age(theirs), age(mine)) > 86400 and shutil.which("curl"):
            kind = "beta" if os.path.exists(os.path.expanduser("~/.local/share/Steam/package/beta")) else "stable"
            if await _run(["curl", "-fsSL", "--max-time", "25", "-o", mine + ".new", f"https://api.deckthemes.com/{kind}.json"], _env(), 30) == 0:
                try:
                    with open(mine + ".new") as f:
                        if len(json.load(f)) > 1000:
                            os.replace(mine + ".new", mine)
                except ValueError:
                    log.warning("the list of names can't be read")
        for path in sorted((p for p in (theirs, mine) if os.path.exists(p)), key=age):
            try:
                with open(path) as f:
                    every = json.load(f)
                want = set(old[:1000])
                return {x: was[-1] for was in every.values() for x in was[:-1] if x in want}
            except (OSError, ValueError, AttributeError, TypeError, IndexError) as e:
                log.warning("names: %s", e)
        return {}

    async def _main(self):
        await self.blur(False)  # should it have been left on

    async def _unload(self):
        await self.blur(False)
        if self.dimmed and self.dimmed[1] < 100:
            await self._dim(100)  # nobody would be left to make it light again
        if self.lights:
            await asyncio.to_thread(self.lights.stop)
        await self.forget()
        if self.server:
            self.server.close()
            self.server = None
