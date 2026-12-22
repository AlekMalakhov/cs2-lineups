# QA report

Checked on 22 December 2026, Premier Season 5.

## Summary

- 7 maps, 286 callouts, 359 lineups and 15 executes. The site shows 326 lineups and hides 33 that may be outdated.
- Every lineup passed a source check and a video check. **None was thrown in the game for this site.**
- The video check compared sampled frames with the description. The clips were not watched in full.
- Every video and still image on the site loaded in a test on 22 December 2026.

| Map | Callouts | Smokes | Molotovs | Flashes | HE | Shown | Hidden |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mirage | 47 | 26 | 9 | 10 | 6 | 51 | 0 |
| Inferno | 48 | 21 | 9 | 9 | 5 | 44 | 14 |
| Dust II | 43 | 21 | 10 | 11 | 6 | 48 | 0 |
| Nuke | 37 | 19 | 9 | 9 | 5 | 42 | 0 |
| Ancient | 40 | 22 | 9 | 9 | 6 | 46 | 1 |
| Anubis | 29 | 23 | 14 | 8 | 6 | 51 | 15 |
| Cache | 42 | 18 | 10 | 9 | 7 | 44 | 3 |
| **All** | **286** | **150** | **70** | **65** | **41** | **326** | **33** |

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

## Tactics of the top 5 teams

- 41 tactics of FURIA, MOUZ, Spirit, Vitality and NAVI, with 91 throws. The teams are the HLTV top 5 of 21 December 2026.
- Counts, win rates, players and techniques were read on nades.ai on 22 December 2026 and were not counted again. Tactics with fewer than 10 rounds are marked.
- A similar lineup from this library is linked where one exists. The match used position names only, so it is not the exact throw of the team. Position names of the throws come from the page addresses on nades.ai.
- nades.ai videos are linked, not embedded. Nothing was tested in the game.

## Languages

The site works in English, Ukrainian and Russian. Claude translated the interface, descriptions, throw steps and executes from the English texts. No native speaker has reviewed them yet, so some terms may sound unusual. A check confirms that every text has a translation. Position names stay in English in every language. Ten kinds of page were opened in both languages at four screen widths, and no English sentence was left on them.

## Removed content

- 1 obsolete lineup: Inferno, Front Graveyard from Arch.
- 3 wrong or unclear clips: a Cache molotov that burns on a roof, a Nuke molotov with no visible fire, and a Dust II HE that explodes in the tunnel doorway.
- 14 near-duplicates. Where a tutorial and a pro throw were nearly the same, the pro version stayed.

## Callouts

Most positions were placed on the radar and compared with the place names stored in the game files. Dark on Mirage and Hell on Cache have no place name there, so they follow published callout guides. Names follow common English use in European play, and other common names are listed. There is no official list, so teams may use other names.

Fixed after the first review:

- Nuke: Heaven and Hell are now two positions with their heights.
- Nuke: the lower position called Control was wrong. It is Window, the room over the B site. Control is now on the upper level, next to Ramp.
- Nuke: every position shows its level, so Ramp, Headshot and Secret can be told apart.
- Mirage: Dark (Shadow, Under Palace) was added under Balcony.
- Cache: Heaven and Hell were split. One smoke named Heaven lands on the ground below it, and its name and description now say so.
- Anubis: Hell was removed, because the game files and the guides checked name only Heaven.

**Names in Ukrainian and Russian** come from published guides, linked under each callout list. Ukrainian guides were found for Dust II, Inferno and Anubis. The other maps use Russian-language guides only. Nobody surveyed players, and some guides show positions only in pictures, so a name may be off by one spot.

## Essential, difficulty and executes

- **Essential** joins the core grenades of the executes with the most thrown pro smokes and molotovs of each area. Counts come from Smokes.fyi. It is an editorial choice.
- **Difficulty** follows a fixed rule about movement: 116 easy, 195 medium and 48 hard. It does not measure how precise the aim must be.
- **Executes** (15): the core of each follows a linked guide and uses lineups from this library. Optional grenades were added for this site. No execute was copied from a pro round or tested in the game. Three have gaps, which their pages describe: both Anubis executes and the Inferno B execute.

## Usability check

Done on 22 December 2026 by walking through player tasks in Chrome at 1440, 1280, 390 and 360 pixels wide. **No real players took part.** The tasks were: find a lineup, open it, use the map, find a callout, answer the quiz and follow an execute.

| Found | Changed |
| --- | --- |
| On a phone, filters pushed the first lineup far down | Phones show the grenade type and video source. The rest opens with one button |
| On a small map, Dark could not be tapped because Balcony covered it | The closest dot wins, and a second tap takes the one behind it |
| Execute pins sat on top of each other | The map moves in on the throws |
| A map note covered part of the radar on a phone | The note sits below the map |
| The next quiz question could be below the screen | The page moves to the button |
| Selecting the active video source switched it off | It stays on |
| An open lineup could only be closed with the back button (found by a user) | An empty spot on the map or Esc closes it, and another grenade on the map opens at once |

An automated accessibility check (axe-core, WCAG 2.2 AA rules) found a heading order problem and a table that could not be scrolled by keyboard. Both were fixed, and the repeated check found no problems on the seven screens checked.

## App tests

247 automated tests passed in Chrome, plus separate checks of opening and closing lineups on a computer and a phone-sized screen. They cover:

- each type, side, area, difficulty and source filter, and Essential, on every map, compared with the data
- search by position and by community name
- favorites, learned marks, progress, and all three after a reload
- direct links to all 359 lineups, shared filters, unknown maps and unknown lineups
- all 15 executes, and full quiz rounds of both kinds on every map
- the larger video, and callouts that share one spot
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
