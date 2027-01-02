# <img src="docs/logo.svg" alt="" height="28"> Vitrine

A different Home, Library and Quick Access for SteamOS Game Mode. Everything takes its colour from the game you pick.

![Vitrine](docs/vitrine.jpg)

## Install

1. Install [Decky Loader](https://decky.xyz) 4.0.0 or newer.
2. Download `Vitrine-<version>.zip` from Releases.
3. In Decky: Settings > General > Developer mode on, then Developer > Install Plugin from ZIP File.

Decky still lists it under its first internal name, "Scarlett Shell", until the plugin has started.

From 0.64.7 on, Vitrine tells you when there is a new version and shows what is new. Nothing is installed without you. Updates come from this page's Releases, and Decky only installs the download if its SHA-256 matches the one GitHub shows for it.

## What it does

- **Home, two ways:** large covers at the bottom, or small ones below the bar with the artwork left free. Press down for time played, achievements, screenshots and news.
- **Options:** a menu that opens from the game itself, in the colour of its cover.
- **One bar:** pages, Wi-Fi, controllers, settings and power in one row, with menus that open below it. Handhelds and laptops get a battery there too. The same bar over a running game.
- **Quick Access:** big sliders and tiles, in a floating glass panel.
- **Library and downloads:** Steam, Epic, GOG and others side by side, in the colour of the game you choose, and a ring that shows how far a download is.
- **A game's page:** its picture over the whole screen, logo and Play at the bottom left, and everything below it in glass.
- **Away and back:** a clock with your games after a few minutes, and a welcome after sleep.

Every part can be switched off. Help > What options do shows each option as a small moving picture.

## Some parts need more

| Part | Needs |
| --- | --- |
| Games from Epic, GOG, Amazon and others | The Decky plugin Unifideck |
| Changing artwork | The Decky plugin SteamGridDB |
| Graphics card page | LACT |
| Light strip | An ASUS board with an AURA controller (USB 0b05:19af) |

## Good to know

- Made and used on one SteamOS PC with a Radeon card, a 4K TV and a Steam Controller. Other devices, the Steam Deck included, are untested.
- No system files are changed. Removing the plugin brings Steam's own look back.
- If the new Home runs into an error, Steam's own Home is shown.
- It goes online for three things. Steam's own servers give it artwork and news; it sends them the game's number, or the name of a game you added by hand. And api.deckthemes.com gives it a list of Steam's class names, at most once a day. And GitHub is asked a few times a day whether there is a newer Vitrine; that can be switched off in Help > Updates.

## Build

    npm install && npm run build

## Credits

Vitrine is unofficial and not made by Valve. It began as a theme after [Scarlett](https://github.com/Eltarras/scarlett) by Hussein Eltarras (MIT) and isn't affiliated with that project. Typeface: Inter (SIL Open Font License). Icons: Material Icons (Apache License 2.0). The games in the pictures belong to their owners.
