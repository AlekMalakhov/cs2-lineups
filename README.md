# Lineup Room

Callouts and grenade lineups for the CS2 Active Duty maps, on an interactive radar. No build step and no server: it is plain HTML, CSS and JavaScript.

**Site:** https://alekmalakhov.github.io/cs2-lineups/

## Update the content

The app reads three kinds of file. Change them without touching the code.

| File | What it holds |
| --- | --- |
| `data/maps.json` | Map pool, radar images, areas and map order |
| `data/callouts/<map>.json` | Position names, other common names, position on the radar |
| `data/lineups/<map>.json` | Lineups |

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

### Lineup fields

- `kind`: `tutorial` (a person shows the throw) or `pro-reconstruction` (automated recording from a pro match demo).
- `chapters`: seconds in the video for `start`, `aim`, `throw` and `result`, or `null`.
- `verification.source` and `verification.video`: add a lineup only after both were really checked. Opening the link is not a video check.
- `verification.inGame.status`: `not-tested`, `third-party-replay` or `seen-in-pro-matches`. Say who saw it in `note`.
- `currency.status`: `current`, `no-change-found` or `recheck`. The site hides `recheck` lineups by default. Use it when a map update changes the area.

When the map pool changes, add or remove the map in `maps.json`, then add its two data files and its radar.

## Quality report

See [docs/QA-REPORT.md](docs/QA-REPORT.md).

## Credits

Videos and still images belong to [CSNADES.gg](https://csnades.gg) and [Smokes.fyi](https://www.smokes.fyi). They play from their servers and are not copied here. Radar images are from Counter-Strike 2 by Valve. The Barlow fonts use the SIL Open Font License (`assets/fonts/OFL.txt`). This is a free fan project and is not connected to Valve.
