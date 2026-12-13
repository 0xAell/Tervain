# Hollowmere asset research and intake cross-check — 2026-07-28

> **Note on the commit hashes below.** This repository is a squashed publication snapshot, so the
> short SHAs cited here refer to commits in the private development history and are **not resolvable
> in this repository**. They are retained as an audit trail of when each asset lane landed. The
> verifiable provenance for every shipped asset is the per-file SHA-256 ledger in
> [`CREDITS.md`](../CREDITS.md), which you can check with `shasum -a 256 -c`.

Scope: independent, read-only verification of the model lane landed by Claude as `a44ae1c` and the
audio lane landed as `f14714f`, both recorded by `d9805fe`. Codex did not copy a second set while
that work was in progress; this branch inherits the exact files and preserves their runtime
implementations unchanged.

## Decision

Use KayKit for the current character and graveyard model pass. Claude promoted a curated subset of
the CC0 audio in `f14714f`; its shipping hashes match the quarantined sources, and procedural synth
fallbacks remain. Keep the unused candidates quarantined. Before adding more audio, replace eager
decoding of both long beds with streaming or state-lazy loading and complete an owner ear-check.

All web pages below were checked on 2026-07-28. CC0 means commercial use and modification are
allowed without attribution; keeping provenance is still required for auditability.

## Model sources

| Role | Official listing/source | Frozen source commit | License verdict |
|---|---|---|---|
| Reaver/Vessel characters | [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) · [source repo](https://github.com/KayKit-Game-Assets/kaykit-character-pack-adventures-1.0) | `672074b73ba276876a19e8816ecdc5241817ab47` | CC0 1.0; official page permits commercial use and modification, no attribution required |
| Husk/Warden/Barrow characters | [Godot listing](https://godotengine.org/asset-library/asset/2566) · [source repo](https://github.com/KayKit-Game-Assets/kaykit-character-pack-skeletons-1.0) | `15b62b9bad122f72926c10fb14d622c73819fa54` | CC0 1.0 |
| Pillars and rubble | [KayKit asset list](https://godotengine.org/asset-library/asset?user=KayKit+Game+Assets) · [source repo](https://github.com/KayKit-Game-Assets/kaykit-dungeon-remastered-1.0) | `b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07` | CC0 1.0 |
| Graveyard dressing | [KayKit asset list](https://godotengine.org/asset-library/asset?user=KayKit+Game+Assets) · [source repo](https://github.com/KayKit-Game-Assets/kaykit-halloween-bits-1.0) | `6dc69bf6b2fa766a985754f35ec6a0324090e6c6` | CC0 1.0 |

The private intake archive retains each pack's `provenance.json` and matching `LICENSE.txt`; those
machine-local quarantine paths are intentionally not part of this public snapshot. The landed
payload measured about 21 MB for characters and 484 KB for environment dressing. Five runtime
character GLBs were independently hashed:

| Imported runtime file | SHA-256 |
|---|---|
| `char/Knight.glb` | `60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168` |
| `char/Mage.glb` | `cf898585da33fab50c724d31605fb931eb2912e6d2280092141e98ca81ad507d` |
| `char/Skeleton_Minion.glb` | `6ffc003f895bed0b074791e0e490846210a2e2f8fc7da300aba53cc185f95968` |
| `char/Skeleton_Mage.glb` | `e05b0f5cfa395271c9f75fd07c0a0613c56f401ece4ab644e080001a79971075` |
| `char/Skeleton_Warrior.glb` | `178b6fda810b814c250d8a2010c24dfd9b458b9006dd323353e620b7ff118bbe` |

`CODEX_ASSET_SHA256_2026-07-28.txt` records every landed character, environment, and shipping audio
file, not only the five runtime GLBs.

## Audio intake

The private audio intake archive retains a `provenance.json` with creator, source page, direct
download, license, date, SHA-256, duration, encoding, and byte size for every file. Source-page
HTML snapshots are stored beside it and are intentionally not part of this public snapshot. Total
downloaded payload was about 16.83 MB.

Commit `f14714f` promotes two ambient beds and nine SFX (about 15 MB) into `public/audio/`, with
source rows in `public/audio/PROVENANCE.md`. The promoted files match the inbox hashes. The browser
loads and decodes all eleven assets after the first audio gesture; the two stereo beds alone expand
to roughly 278 MB of decoded PCM at their published durations/sample rates. This is the largest
new runtime risk: use media-element streaming or load/decode only the active bed, and avoid fetching
the muted path until unmute.

Selected CC0 sources:

- Ambient: [bassimat 860781](https://freesound.org/people/bassimat/sounds/860781/),
  [bassimat 854836](https://freesound.org/people/bassimat/sounds/854836/),
  [burning-mir 155139](https://freesound.org/people/burning-mir/sounds/155139/), and
  [Loaben](https://opengameart.org/content/loaben).
- Skeleton movement: [Bones rattle](https://opengameart.org/content/bones-rattle).
- Melee: [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes).
- Magic: [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) and
  [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx).
- Alternative clean pack: [Kenney RPG Audio](https://kenney.nl/assets/rpg-audio); Kenney's
  [support page](https://kenney.nl/support) states that asset-page downloads are public-domain/CC0
  and usable commercially.

Rejected during license triage: OGA-BY, CC-BY, and CC-BY-SA candidates such as DavidW's Sword
Swing, Magic Missiles, Ice & Electricity Magic, A Lotta Bones, and
Punches/hits/swords/squishes. Their licenses were valid but did not meet the no-attribution CC0
constraint for this intake.

## Integration gates

Before the next asset expansion:

1. Load only the selected player model on the critical path; warm enemy models after first paint.
2. Parse every GLB in CI and assert the exact locomotion, attack, hurt, and death clip contract.
3. Keep a visible loading/failure state and preserve the procedural fallback.
4. Stream the two long beds or decode only the demanded state; stop/suspend silent bed schedulers.
5. Complete an owner ear-check and test mute/pause/resume, tab backgrounding, and autoplay recovery.
6. Keep the in-repo audio provenance and hash snapshot synchronized after every edit/transcode.
7. Measure cold bytes, decoded-audio memory, draw calls, animation CPU, texture memory, and real-GPU frame pacing on
   macOS and Windows before accepting the asset pass.
