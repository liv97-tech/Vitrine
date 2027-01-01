# Vitrine

**Your games, behind glass.** A new Home, menus and Quick Access for SteamOS Game Mode. The colours come from the game you pick.

![Vitrine](docs/vitrine.jpg)

## Install

1. Install [Decky Loader](https://decky.xyz) 4.0.0 or newer.
2. Download `Vitrine-<version>.zip` from Releases.
3. In Decky: Settings > General > Developer mode on, then Developer > Install Plugin from ZIP File.

Decky still lists it under its first internal name, "Scarlett Shell", until the plugin has started.

## What it does

- **Home:** tall covers that open wide, or square tiles that stay square. Press down for time played, achievements, screenshots and news.
- **One bar:** pages, Wi-Fi, controllers, settings and power in one row, with menus that open below it. The same bar over a running game.
- **Quick Access:** big sliders and tiles, in a floating glass panel.
- **Library and downloads:** Steam and Epic side by side, and a ring that shows how far a download is.
- **Away and back:** a clock with your games after a few minutes, and a welcome after sleep.

Every part can be switched off. Help > What options do shows each option as a small moving picture.

## Some parts need more

| Part | Needs |
| --- | --- |
| Epic games | The Decky plugin Unifideck |
| Changing artwork | The Decky plugin SteamGridDB |
| Graphics card page | LACT |
| Light strip | An ASUS board with an AURA controller (USB 0b05:19af) |

## Good to know

- Made and used on one SteamOS PC with a Radeon card, a 4K TV and a Steam Controller. Other devices, the Steam Deck included, are untested.
- No system files are changed. Removing the plugin brings Steam's own look back.
- If the new Home runs into an error, Steam's own Home is shown.
- It goes online for two things. Steam's own servers give it artwork and news; it sends them the game's number, or the name of a game you added by hand. And api.deckthemes.com gives it a list of Steam's class names, at most once a day.

## Build

    npm install && npm run build

## Credits

Vitrine is unofficial and not made by Valve. It began as a theme after [Scarlett](https://github.com/Eltarras/scarlett) by Hussein Eltarras (MIT) and isn't affiliated with that project. Typeface: Inter (SIL Open Font License). Icons: Material Icons (Apache License 2.0). The games in the pictures belong to their owners.
