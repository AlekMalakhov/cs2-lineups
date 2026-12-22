# QA report

Checked on 22 December 2026, Premier Season 5.

## Summary

- 7 maps, 282 callouts and 359 lineups. The site shows 326 lineups and hides 33 that may be outdated.
- Every lineup passed a source check and a video check. **None was thrown in the game for this site.**
- The video check compared sampled frames with the description. The clips were not watched in full.
- Every video and still image on the site loaded in a test on 22 December 2026.

| Map | Callouts | Smokes | Molotovs | Flashes | HE | Shown | Hidden |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mirage | 46 | 26 | 9 | 10 | 6 | 51 | 0 |
| Inferno | 48 | 21 | 9 | 9 | 5 | 44 | 14 |
| Dust II | 43 | 21 | 10 | 11 | 6 | 48 | 0 |
| Nuke | 35 | 19 | 9 | 9 | 5 | 42 | 0 |
| Ancient | 40 | 22 | 9 | 9 | 6 | 46 | 1 |
| Anubis | 29 | 23 | 14 | 8 | 6 | 51 | 15 |
| Cache | 41 | 18 | 10 | 9 | 7 | 44 | 3 |
| **All** | **282** | **150** | **70** | **65** | **41** | **326** | **33** |

## Map pool

The pool is Ancient, Anubis, Cache, Dust II, Inferno, Mirage and Nuke. Cache replaced Overpass in the update of 8 July 2026. Published copies of the patch notes say so, and the veto of the PGL Major Singapore match between NAVI and FURIA (13 December 2026) used the same seven maps. The official Counter-Strike page returned no text to the tool used here, so the patch notes were read on news sites.

## What each check means

**Source verification: 359 of 359.** The original page or listing was opened, and its map, type, side, positions and dates were read.

**Video verification: 359 of 359.** Frames of the start, aim, throw and result were compared with the map, grenade type, start and target. For the pro match recordings, target names, positions and purposes were written after looking at the clip.

**In-game verification: 0 of 359 by this project.** Evidence from others:

| Evidence | Lineups |
| --- | ---: |
| The same start and aim appear in recent pro match demos (Smokes.fyi data) | 170 |
| Replayed in the game engine by another project (VSEM PRAC data) | 53 |
| No in-game evidence | 136 |

A match needed nearly the same start, view angle and landing point. The limits were 20 to 25 units, 1 to 1.2 degrees sideways, 1.5 degrees up or down, and 150 to 220 units at the landing.

**Map version.**

| Status | Lineups | Meaning |
| --- | ---: | --- |
| Current | 224 | The throw appears in recent pro matches, was replayed on a recent build, or was published after the last large change found for that area |
| No change found | 102 | The patch notes found do not name this area after the video was published |
| Recheck, hidden by default | 33 | An update changed or may have changed this area after the video was published |

## Two kinds of video

- 216 gameplay tutorials from CSNADES.gg.
- 143 automated recordings of throws from pro match demos, from Smokes.fyi. The site labels them as pro throws. They have no spoken or written aiming guide from the source, so those pages rely on the clip, the still image and the setpos command.

No AI-generated videos are used.

## Removed content

- 1 obsolete lineup: Inferno, Front Graveyard from Arch.
- 3 wrong or unclear clips: a Cache molotov that burns on a roof, a Nuke molotov with no visible fire, and a Dust II HE that explodes in the tunnel doorway.
- 14 near-duplicates. Where a tutorial and a pro throw were nearly the same, the pro version stayed.

## Callouts

Positions were placed on the radar and compared with the place names stored in the game files. Names follow common English use in European play, and other common names are listed. There is no official list, so teams may use other names.

## App tests

158 automated tests passed in Chrome. They cover:

- each type, side, area and source filter on every map, compared with the data
- search by position and by community name
- favorites, learned marks, progress, and all three after a reload
- direct links to all 359 lineups, shared filters, unknown maps and unknown lineups
- map selection, zoom, pan, keyboard use and touch
- layouts at 360, 390, 768, 1024 and 1440 pixels wide

Safari and Firefox were not tested, and neither was a physical phone.

`node tools/validate.mjs` checks the data files for repeated ids, repeated videos, positions outside the radar and missing fields.

## Known issues and open questions

1. Videos and images play from CSNADES.gg and Smokes.fyi. The files allow this today, but neither site gave written permission. If they block it or remove a clip, the page shows a link to the original.
2. Throw counts come from the sites named beside them and were not counted again.
3. Many tutorials date from 2023. Patch notes do not always list small geometry or clip changes, so a "no change found" lineup can still be wrong.
4. For Smokes.fyi, the date is when the lineup was added there, not when it was thrown in a match.
5. YouTube and player tutorials were searched but not used. The two libraries gave exact positions and dates that could be compared.
6. Premier Season 5 ends in January 2027, and the map pool may change then.
7. Favorites and progress stay in one browser. They do not move between devices.
