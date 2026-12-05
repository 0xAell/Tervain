# Audio Provenance

All files below are CC0 1.0 Universal (Public Domain) — no attribution legally required.
Retrieved 2026-07-28. Verified CC0 on the source page at retrieval time. Full detail
(sha256, retrieval notes) in `~/GameAssets/inbox/hollowmere-audio/provenance.json`.

Only files actually wired into the game are copied here — see that inbox for the full
sourced set (2 extra ambient options were left unused to stay under budget).

## ambient/

| File | Title | Author | Source | License |
|---|---|---|---|---|
| `ambient/explore-loop.mp3` (110s excerpt @20s, re-encoded 128k — CC0 permits modification) | Low Frequency Vibrating Drone with Heart Pressure Rumbles and Booms | bassimat | https://freesound.org/people/bassimat/sounds/860781/ | CC0 1.0 |
| `ambient/boss-loop.mp3` (90s excerpt @90s, re-encoded 128k — CC0 permits modification) | Tension Rising Cinematic Drone by Mantice | bassimat | https://freesound.org/people/bassimat/sounds/854836/ | CC0 1.0 |

Both are non-seamless long-form recordings (not authored as tight loop points), so they are
played with a runtime crossfade-wrap loop (see `src/render/audio.ts`) rather than native
`AudioBufferSourceNode.loop`.

## sfx/

| File | Title | Author | Source | License |
|---|---|---|---|---|
| `sword-swing-1.ogg` | Sword attack/swing (sword.1.ogg) | StarNinjas | https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes | CC0 |
| `sword-swing-2.ogg` | Sword attack/swing (sword.5.ogg) | StarNinjas | https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes | CC0 |
| `sword-impact-1.ogg` | Sword clash/impact (sword_clash.1.ogg) | StarNinjas | https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes | CC0 |
| `sword-impact-2.ogg` | Sword clash/impact (sword_clash.4.ogg) | StarNinjas | https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes | CC0 |
| `magic-cast-1.ogg` | Spell cast sound (spell_01.ogg, "80 CC0 RPG SFX") | rubberduck | https://opengameart.org/content/80-cc0-rpg-sfx | CC0 |
| `magic-cast-2.ogg` | Spell cast sound (spell_02.ogg, same pack) | rubberduck | https://opengameart.org/content/80-cc0-rpg-sfx | CC0 |
| `magic-cast-heavy.ogg` | Magical sound (magical_1.ogg, "Magic Spell SFX") | JaggedStone | https://opengameart.org/content/magic-spell-sfx | CC0 |
| `bone-rattle-1.ogg` | Bones rattle (0.ogg from a 9-file skeleton walk/rattle pack) | congusbongus | https://opengameart.org/content/bones-rattle | CC0 |
| `bone-rattle-2.ogg` | Bones rattle (5.ogg, same pack) | congusbongus | https://opengameart.org/content/bones-rattle | CC0 |

All license grants: Creative Commons 0 (CC0 1.0 Universal / Public Domain) —
https://creativecommons.org/publicdomain/zero/1.0/
