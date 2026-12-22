# Lineup Room

Callouts and grenade lineups for the CS2 Active Duty maps, on an interactive radar. No build step and no server: it is plain HTML, CSS and JavaScript.

**Site:** https://alekmalakhov.github.io/cs2-lineups/

## Update the content

The app reads these files. Change them without touching the code.

| File | What it holds |
| --- | --- |
| `data/maps.json` | Map pool, radar images, areas and map order |
| `data/callouts/<map>.json` | Position names, other common names, position on the radar |
| `data/lineups/<map>.json` | Lineups |
| `data/executes.json` | Combinations of lineups for a hit on a site |
| `data/team-tactics.json` | Combinations of the top 5 teams. `lineup` is a similar lineup from this library, never the exact throw of the team |
| `data/i18n/uk.json`, `ru.json` | Ukrainian and Russian texts |
| `data/i18n/about.<lang>.html` | The page "How it was checked" in each language |

Positions are pixels on a 1024 × 1024 radar. To convert in-game coordinates, use the `world` values in `maps.json`:

```
x = (worldX - posX) / scale
y = (posY - worldY) / scale
```

After a change, run the check and look at the site locally:

```
node tools/validate.mjs
python3 -m http.server 8000
```

### Callout fields

- `height` and `pair`: for two positions above each other, such as Heaven and Hell. `pair` holds the id of the other one.
- `regional`: names from local guides, by language (`uk`, `ru`). Add the guide to `regionalSources` of the map in `maps.json`.

### Lineup fields

- `difficulty`: `easy` (stand still and click), `medium` (a jump or a run) or `hard` (both together).
- `essential`: `true` for the short starting list of the map.

- `kind`: `tutorial` (a person shows the throw) or `pro-reconstruction` (automated recording from a pro match demo).
- `chapters`: seconds in the video for `start`, `aim`, `throw` and `result`, or `null`.
- `verification.source` and `verification.video`: add a lineup only after both were really checked. Opening the link is not a video check.
- `verification.inGame.status`: `not-tested`, `third-party-replay` or `seen-in-pro-matches`. Say who saw it in `note`.
- `currency.status`: `current`, `no-change-found` or `recheck`. The site hides `recheck` lineups by default. Use it when a map update changes the area.

### Languages

The data files stay in English. In `data/i18n/<lang>.json` the English text is the key and the translation is the value: `text` holds the content, `ui` holds the interface, and `patterns` holds texts that differ only in numbers or names. A text without a translation shows in English, and the check lists it. After you change an English text, change its key too. Position names are never translated.

When the map pool changes, add or remove the map in `maps.json`, then add its two data files and its radar.

## Quality report

See [docs/QA-REPORT.md](docs/QA-REPORT.md).

## Credits

Videos and still images belong to [CSNADES.gg](https://csnades.gg) and [Smokes.fyi](https://www.smokes.fyi). They play from their servers and are not copied here. Radar images are from Counter-Strike 2 by Valve. The Barlow, Fira Sans and Roboto Condensed fonts use the SIL Open Font License (`assets/fonts/OFL.txt`). This is a free fan project and is not connected to Valve.
