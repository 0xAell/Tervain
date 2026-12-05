# Tervain glass

Interface parts for the dialogue and turn-based combat of Tervain 0.3: clear glass panels over the live 3D view, with checks rolled on a d20, a turn order, an action economy and the frames and numbers a fight needs. Plain ES modules and one stylesheet, with no dependencies and no build step.

![A fight on the Rillford road: the turn order and the shield deserter at the top, the party on the left, the combat log, and the hotbar with a tooltip for a heavy swing](../docs/glass-combat.webp)

![A conversation with Mara Venn, paused on a Persuasion check: the d20 has landed on 13, plus 5, against a difficulty of 14](../docs/glass-dialogue.webp)

## The gallery

`gallery.html` puts every part on a screenshot of the Vale, with a fight, a conversation and a sheet of the smaller parts. From `v0.3`, run `npm run dev` and open `/ui/gallery.html`, or serve `v0.3` with any static server; `?mode=combat`, `?mode=dialogue` or `?mode=parts` opens one directly. The button at the top right switches the glass, motion and contrast settings and shows the frame time. The gallery is not part of the game's build.

In the fight, hover an action to see its cost and the chance to hit, pick a target in the turn order, click the ground to walk, and end the turn to watch the others act. The conversation uses Mara Venn's lines from `data/game/strings.en.json`, with a Persuasion check added to show the dice.

## Use

Link `glass.css` and import from `index.js`. Each part is a class or function that builds its own elements; put `el` where it belongs.

```js
import { Dialogue, DiceRoll, TurnOrder, ActionBar, createEconomy, spend } from './ui/index.js';

// A node of data/game/dialogue.json, its keys resolved to text. Resolves with the reply picked.
const dialogue = new Dialogue();
const reply = await dialogue.say({
  speaker: { name: 'Mara Venn', title: 'Reeve of Rillford', initials: 'MV' },
  text: 'What do you need to know?',
  choices: [
    { text: 'Would you stand for a witnessed rotation?', intent: 'persuade', check: { skill: 'Persuasion', dc: 14 } },
    { text: 'That side diversion, was that Rillford?', intent: 'ask', locked: true, reason: 'Find the diversion first.' },
    { text: 'Goodbye.', intent: 'leave' },
  ],
});

// A check: resolves with { rolls, kept, total, success, outcome } once the player has seen it.
const result = await new DiceRoll({ title: 'Persuasion', dc: 14, mods: [{ label: 'Charisma', value: 3 }] }).open();

// Combat: the hotbar pays costs from an economy you own.
let economy = createEconomy({ move: 9 });
const bar = new ActionBar({
  actions: [{ id: 'strike', name: 'Strike', icon: 'sword', cost: 'action', key: '1' }],
  economy,
  onUse: (action) => bar.update((economy = spend(economy, action.cost))),
  onEndTurn: () => {},
});
document.body.append(bar.el);
bar.bindKeys();
```

| Module | What it has |
| --- | --- |
| `glass.css` | The palette as tokens (from `art/vale.json`, which 0.3 injects), the glass material and the styles of every part. |
| `core.js` | `h()` to build elements; `spring()`, `animate()`, `flip()` and `leave()` for motion; `enableSheen()` and `enableLightFollow()` for the glass; `watchFrames()`; `announce()` for screen readers. |
| `controls.js` | `button()`, `segmented()`, `toggle()`, one shared `Tooltip`, and `Toasts` ("Mara Venn approves."). |
| `dialogue.js` | `Dialogue`, and `choiceView()` with `INTENTS`, which read the intents of `dialogue.json` (ask, persuade, accuse, offer, agree, commit, train, leave). |
| `dice.js` | `DiceRoll`, and the rules: `resolveCheck()` with advantage, natural 20 and natural 1; `chance()`, the exact odds; `rollDice('2d6+3')`; `mulberry32()` for seeded runs. |
| `combat.js` | `TurnOrder`, `ActionBar` with its `EconomyView`, `HealthBar`, `UnitFrame`, `TargetFrame`, `FloatLayer` and `CombatLog`; the rules `orderTurns()`, `spend()`, `refresh()` and `hpView()`. |
| `icons.js` | 27 line icons drawn for the kit, from a sword to a skull. |

The rules are pure and take an injectable random source, so a seeded fight replays exactly. `tests/glass.test.mjs` covers them and runs with the rest of `npm test`.

## The material

`.g-glass` is a surface: a tinted backdrop blur, a hairline rim that catches light along the top and bottom edges, and a soft shadow. `.g-sheen` adds a light that follows the pointer. `--clear`, `--dense` and `--light` change the tint; `.g-well` is a recessed area inside a surface and `.g-pill` rounds it fully. Colours, radii, durations and the spring curves are custom properties at the top of `glass.css`.

## Keeping it fast

The interface sits over a canvas that redraws every frame, so every blurred surface is drawn again each frame.

- **One blur per surface.** A panel blurs what is behind it; what sits inside it is tinted, never blurred again.
- **Fade the surface itself.** An ancestor with opacity below 1 cuts a glass surface off from the scene while it fades, so entrances animate the glass element, not a wrapper.
- **Transform and opacity only.** Health bars scale, the turn order moves by FLIP, and nothing animates layout or the blur.
- **Little work when idle.** The pointer sheen writes one style per frame, to the surface under the pointer. Floating numbers reuse their nodes. The only loops at rest are the picked target's ring and the nudge on Continue, both transforms the compositor runs.
- **Lite glass.** `data-glass="lite"` on `<html>` swaps every blur for a denser tint. `watchFrames()` sets it when the median frame is slower than a budget, unless the player has chosen.

## Settings and access

| On `<html>` | Effect | Also set by |
| --- | --- | --- |
| `data-glass="lite"` | No blur, denser panels | `prefers-reduced-transparency`, and `watchFrames()` |
| `data-motion="reduced"` | Fades only: no movement, no spinning dice | `prefers-reduced-motion` |
| `data-contrast="more"` | Opaque panels with a solid outline and brighter secondary text | `prefers-contrast: more` |

A value set on `<html>` wins over the system setting, so a game menu can offer each one.

- **Keyboard.** Number keys pick replies and use actions; arrow keys move between them; Space or Enter shows a line at once; Enter rolls a check, continues and ends the turn. Focus is always visible.
- **Screen readers.** Each line is announced with its speaker, a check's result is announced, health and movement are meters with values, toasts sit in a status region and the log is a log.
- **Touch.** Key caps are hidden on touch screens and tooltips do not open from a tap. Buttons are 36 px high and actions 52 px square (44 px on a phone in the gallery).

## Not yet in the game

Nothing in `src/` uses the kit, and the game's `index.html` and `style.css` are unchanged. Wiring it in means resolving `dialogue.json` nodes and their `when` conditions into `say()`, and feeding the C# combat state into the turn order and hotbar.
