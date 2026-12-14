# Tervain: Bestiary & Enemy Character Bible (D&D 5e)

> **Status:** PROPOSED bestiary covering **all 9 hostile enemy, beast, and boss families** in [`v0.0.1190/assets/models/CAST.md`](../../v0.0.1190/assets/models/CAST.md), [`v0.0.1190/assets/models/README.md`](../../v0.0.1190/assets/models/README.md), and `data/game/enemies.json`. Every stat block strictly follows fifth-edition SRD 5.1 math (`1 hex = 5 ft`), explicitly preserves live `v0.0.1190/client/Core/DndEncounter.cs` numbers where implemented, and treats every enemy — even beasts, brigands, and ancient dead — as a believable inhabitant of Tervain with ecology, morale, parley/mercy options, and human soul.

---

## Tactical & Narrative Rules for Tervain Enemies

1. **Morale Exists.** Humanoids are not suicide drones. A Marcher Levy dropped below 25% HP — or watching his corporal get subdued cleanly — will drop his halberd and raise his hands. A hungry Road Brigand will surrender if you spare his friend.
2. **Non-Lethal Subdue Matters.** Using `v0.3`'s **Subdue** melee action leaves humanoids unconscious and stable (`1d4` hours recovery) instead of dead. Spared levies, brigands, and zealots reappear later in jails, taverns, or epilogues — and remember your restraint.
3. **Every Encounter Offers a Non-Violent Read.** Beasts defend territory or dens; Spore-Brutes defend cavern colonies from flame; Oath-bound Barrow dead obey specific ancient sentences. Reading the world rewards observation as richly as steel.

---

## 1. The Barrow Sentinel — *Sir Aldric Fen & The Oath-Bound Watch*

- **Model ID:** `tervain_barrow_sentinel` (`v0.3` slot: `guard`) · **Type:** Medium Undead · **Alignment:** Lawful Neutral
- **Appearance:** 2.14–2.33 m gaunt iron-clad guardian in a dented crested greathelm with pale cyan light misting behind the visor slit, kite shield scarred by a century of floodwood, and a pitted runed broadsword. Water drips slowly from the greaves even in dry sun.

### D&D 5e Stat Block A — Reed Crossing Watchman (CR 1/4 · Prof +2 · Live `v0.3` Exact)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Rusted Mail & Cracked Shield)* | **9** *(2d8 · `v0.3` live exact)* | **30 ft** *(6 hexes)* | **+1** | **10** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **13 (+1)** | **12 (+1)** | **10 (+0)** | **8 (-1)** | **10 (+0)** | **8 (-1)** |

- **Skills:** Athletics **+2** *(`v0.3` live; +3 strict Prof)*, Acrobatics **+1**
- **Damage Immunities:** Poison · **Condition Immunities:** Exhaustion, Poisoned · **Senses:** Darkvision 60 ft
- **Actions:** **Pitted Broadsword:** *Melee Weapon Attack:* **+3 to hit**, reach 5 ft (1 hex), **1d6 + 1** (avg 4) slashing (`v0.3` live exact).

### D&D 5e Stat Block B — Full Barrow Knight Sentinel (CR 2 · Prof +2 · Rimeward Cairns & Ruins)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **17** *(Weathered Barrow Plate + Kite Shield)* | **45** *(7d8 + 14)* | **30 ft** *(6 hexes)* | **+1** | **11** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **16 (+3)** | **12 (+1)** | **14 (+2)** | **10 (+0)** | **12 (+1)** | **10 (+0)** |

- **Damage Resistances:** Cold, Piercing from nonmagical attacks · **Damage Immunities:** Poison · **Condition Immunities:** Exhaustion, Poisoned
- **Actions:** **Multiattack:** Two Runed Broadsword strikes. **Runed Broadsword:** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft, **1d8 + 3** (avg 7) slashing. **Reaction — Oath-Brace:** Adds **+2** to AC against one melee attack it can see.

### Soul, Backstory & Playable Texture
- **Who He Was (The Tragedy of Sir Aldric Fen):** The sentinel standing on Rillford's eastern abutment is **not a monster**. In Year 38 of the Accord, when an ice-jam flood threatened to wash three wagonloads of children off the old crossing, Templar bridge-warden **Sir Aldric Fen** stepped onto the creaking timber with a lantern and swore an Accord-witnessed watch: *"At flood, bar the eastern span. Admit no cart until the bell."* The bridge collapsed beneath him while the wagons safely backed off. When **Arch-Keeper Corvin Dal** cracked the Binding Ledger five years ago, the misfiring oath-wards hauled Aldric's rusted bones straight back out of his riverside cairn to finish a watch that ended a hundred and thirty-six years ago.
- **Hex Tactics:** Holds chokepoint hexes (bridge decks, stone doorways) rather than chasing blindly across meadows. Punishes careless withdrawal with opportunity attacks — exactly why Torren warns you to **Disengage** first.
- **Parley / Release Path:** Ringing the flood bell ends its combat stance immediately; speaking the Year 38 release watchword (`Religion` or `History DC 14`, after reading the flood-post or shrine tablet) lets Sir Aldric kneel peacefully without blood.
- **Spoken Barks:**
  - *Initiative (`v0.3` canon):* `"Hold there. No cart crosses until the bell."`
  - *Taking Radiant Damage:* `"Steel breaks... the span holds..."`
  - *Bell Ringing / Release:* `"All clear...? Tell the carters... watch the east post..."` *(visor dims cleanly)*
- **Loot:** Rusted Broadsword scrap, **Sir Aldric's Bent Ring** (if released peacefully: `+1` to one Death Save per long rest), ancient Accord Watch-Token.

---

## 2. Thornback Boar — *The Spine-Crested Brush-Bull*

- **Model ID:** `tervain_thornback_boar` (`data/game/enemies.json`: `thornback`) · **Type:** Large Beast · **Alignment:** Unaligned
- **Appearance:** 2.1 m snout-to-rump, low muscular grey-umber hide scarred from brambles, curved yellow-ivory tusks, and seven jagged dark keratin spine-thorns rising along its ridge like crooked iron pickets.

### D&D 5e Stat Block (CR 1 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Spine-Plated Hide)* | **34** *(4d10 + 12)* | **40 ft** *(8 hexes)* | **+0** | **10** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **17 (+3)** | **11 (+0)** | **16 (+3)** | **2 (-4)** | **11 (+0)** | **5 (-3)** |

- **Traits:**
  - **Charge:** If the boar moves at least 20 ft (4 hexes) straight toward a target and hits it with Tusks on the same turn, the target takes an extra **2d6** slashing damage and must succeed on a **DC 13 Strength save** or be knocked Prone.
  - **Relentless (Recharges after Short or Long Rest):** If reduced to 0 HP by 10 damage or less, it drops to **1 HP** instead.
  - **Thorny Ridge:** A creature that grapples the boar or hits it with an unarmed strike takes **1d4** piercing damage.
- **Actions:** **Ivory Tusks:** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft (1 hex), **2d6 + 3** (avg 10) slashing damage.

### Ecology, Non-Violent Option & Texture
- **Why It's Blocking Bellwether's Cut:** Thornbacks aren't mindless killers — the big bull pinning **Ila Rusk** on the quarry ledge was driven out of Deepwood by Mire-Stalker packs, and its sow is nursing four striped piglets in a mossy hollow fifty yards down the scree.
- **Hex Tactics:** Always paws the gravel and drops its head one beat before charging (telegraphed wind-up!). Stepping behind a boulder or tree-trunk hex breaks its straight 4-hex charge line.
- **Non-Violent Bypass:** Pull the rusty quarry maintenance gate lever (`Athletics DC 10`) so Ila walks around untouched, OR toss salted meat / shore apples downwind (`Animal Handling DC 13`) to lure the bull back toward its sow's hollow.
- **Harvest & Loot:** Tough Thornback Hide (trades to Rowan Vale for 2× arrow bundles!), 2× Prime Boar Meat, Carved Ivory Tusk (worth 8 coin or craft handle).

---

## 3. Marcher Coalition Levy Spearman *(+ Shield Deserter Variant)*

- **Model ID:** `tervain_enemy_marcher_levy` (`data/game/enemies.json`: `deserter`) · **Type:** Medium Humanoid (Human) · **Alignment:** Lawful Neutral
- **Appearance:** 1.85 m (2.44 m with halberd raised), conical iron kettle helm, rain-dark plum wool brigandine showing muddy road-splatter, strapped buckler, and a long ash-shafted iron halberd. Usually nineteen to thirty-five years old, squinting against rain.

### D&D 5e Stat Block A — Marcher Levy Spearman (CR 1/2 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **15** *(Plum Brigandine / Scale Mail + DEX)* · **16** *(Spear & Buckler)* | **16** *(3d8 + 3)* | **30 ft** *(6 hexes)* | **+1** | **12** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **14 (+2)** | **12 (+1)** | **13 (+1)** | **10 (+0)** | **11 (+0)** | **10 (+0)** |

- **Skills:** Athletics **+4**, Perception **+2**
- **Actions:**
  - **Iron Halberd:** *Melee Weapon Attack:* **+4 to hit**, reach **10 ft (2 hexes)**, **1d10 + 2** (avg 7) slashing damage.
  - **Short Spear (with Buckler):** *Melee or Thrown Attack:* **+4 to hit**, reach 5 ft (or 20/60 ft), **1d6 + 2** (avg 5) piercing.
- **Reaction — Formation Brace:** Makes a melee opportunity attack with its halberd when a hostile creature enters its 2-hex reach.

### D&D 5e Stat Block B — Shield Deserter (`deserter` · CR 1 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **17** *(Scale Mail + Heavy Kite Shield)* | **32** *(5d8 + 10)* | **30 ft** *(6 hexes)* | **+1** | **12** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **16 (+3)** | **12 (+1)** | **14 (+2)** | **10 (+0)** | **11 (+0)** | **10 (+0)** |

- **Skills:** Athletics **+5**, Perception **+2**
- **Actions:** **Multiattack:** Makes one Arming Sword attack and one Shield Shove. **Arming Sword:** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft, **1d8 + 3** (avg 7) slashing. **Shield Shove:** Target within 5 ft must succeed on a **DC 13 Strength save** or be knocked Prone.

### Humanized Exemplar — *Corporal Hannes Bell*
- **Backstory:** Drafted off his father's turnip plot outside Millhaven when House Vane levied *"one able son per twenty acres."* Hannes hates standing on wet bridges inspecting grandmothers' cabbage baskets; he only signed on for a second winter because the Mandate actually pays silver every Friday and sent his mother two sacks of oats when the creek froze. If you eavesdrop on him and Private Toma before combat, they are debating whether wet boots dry faster stuffed with dry oats or curled birch-bark (*"Oats swell up, Toma! You'll end up wearing porridge!"*).
- **Morale & Parley:** Surrenders immediately if reduced below 5 HP or if his sergeant is subdued. At road checkpoints, **Oren Halvek's Private Seal**, a **Persuasion DC 13** check (offering hot bread or invoking Waykeeper safe-conduct), or **Deception DC 12** gets you past without spilling a drop of farmboy blood.
- **Combat Barks:**
  - *Spotting Trouble:* `"Hold the span! Keep your line, Toma — don't step in the mud!"`
  - *Wounded / Subdued:* `"Yield! I yield! Take the bloody halberd, I've got hay to cut in June!"`
  - *If You Subdue Him Cleanly:* `"Flat of the blade... thank you, friend. I won't swing back."`
- **Loot:** Serviceable Halberd or Spear, 3–6 Basin copper, Half-Eaten Oatcake, folded letter from home (if looted from a slain levy, a quietly devastating reminder that every soldier had a mother waiting).

---

## 4. Alder Basin Road Brigand *(Toll-Jumper & Cut-Road Archer)*

- **Model ID:** `tervain_enemy_road_brigand` (`data/game/enemies.json`: `bandit` & `skirmisher`) · **Type:** Medium Humanoid (Human) · **Alignment:** Chaotic Neutral
- **Appearance:** 1.84 m, crimson cloth kerchief knotted below the nose (mostly to keep off wind and hide faces from former neighbors), patched wool cloak, spiked leather bracers, dual-wielding a butcher's road-cleaver and narrow dirk — or crouching in brush with a shortbow (`Cut-Road Archer`).

### D&D 5e Stat Block — Road Brigand / Toll-Jumper (CR 1/2 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **14** *(Spiked Studded Leather)* | **16** *(3d8 + 3)* | **30 ft** *(6 hexes)* | **+2** | **10** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **15 (+2)** | **12 (+1)** | **10 (+0)** | **11 (+0)** | **12 (+1)** |

- **Skills:** Deception **+3**, Sleight of Hand **+4**, Stealth **+4**
- **Actions (Toll-Jumper):** **Multiattack:** One Cleaver strike + one Off-Hand Dirk strike. **Road Cleaver:** *Melee Weapon Attack:* **+4 to hit**, **1d6 + 2** (avg 5) slashing. **Dirk (Off-Hand):** *Melee Weapon Attack:* **+4 to hit**, **1d4** (avg 2) piercing.
- **Variant — Cut-Road Archer (`skirmisher`, CR 1/2):** Replaces dual melee with **Shortbow** (**+4 to hit**, range 80/320 ft / 16/64 hexes, **1d6 + 2** piercing) and **Bonus Action — Slip Away** (Disengage or Hide in brush/trees).

### Humanized Exemplar — *Vex "Red-Rag" Kalloway*
- **Backstory:** Three years ago Vex worked the south ferry toll-booth until the flood washed the booth into the reeds and his landlord kept his deposit anyway. Rather than starve politely, Vex gathered two laid-off carters (**Milo** and **Tamsin**) and started "collecting unofficial highway repairs" along the Ford track. They are genuinely dreadful criminals — they stole two sacks of Hesper Lowe's rye flour in `SQ-2` and ruined a quarter of it trying to bake flatbread on bare schist without yeast.
- **Hex Tactics:** Brigands try to flank a lone traveler (putting a Toll-Jumper in melee while a Cut-Road Archer fires from brush cover 8–10 hexes back). They scatter immediately if their leader drops or takes a critical hit.
- **Parley / Humorous De-Escalation:** Offer coin (5–8 silver), food, or pass `Intimidation DC 12` / `Persuasion DC 12` (*"Drop the cleaver before you lose a thumb and I'll tell Bess Corran you're looking for honest chopping work"*).
- **Combat Barks:**
  - *Ambush:* `"Empty the pack, friend! Nice and slow — I hate washing blood out of borrowed boots!"`
  - *Missing a Swing:* `"Curse this damp hilt — Milo, stop looking at your shoes and flank!"`
  - *Surrendering:* `"Alright, alright! Uncle! Don't hit the face, my sister won't recognize me!"`
- **Loot:** 4–9 loose coins, Bent Brass Buckle, Burnt Rye Damper-Lump *(flavor item — restores 1 HP and insults your teeth)*, Serviceable Dirk or 6 Arrows.

---

## 5. Ash Witness Zealot — *Absolutist Flame-Bearer*

- **Model ID:** `tervain_enemy_ash_zealot` · **Type:** Medium Humanoid (Human) · **Alignment:** Chaotic Neutral
- **Appearance:** 2.04 m with pointed soot-grey hood, burnished brass half-mask hiding the lower jaw, ash-smudged heavy coat, swinging a long iron pole-censer spitting orange birch-coals and sharp woodsmoke.

### D&D 5e Stat Block (CR 1 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Soot-Hardened Coat & Brass Half-Mask)* | **26** *(4d8 + 8)* | **30 ft** *(6 hexes)* | **+1** | **12** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **12 (+1)** | **14 (+2)** | **11 (+0)** | **15 (+2)** | **14 (+2)** |

- **Skills:** Intimidation **+4**, Persuasion **+4**, Religion **+2**
- **Traits:** **Zealous Resolve** (Advantage on saving throws against being Charmed or Frightened).
- **Spellcasting (WIS +2 · Spell Attack +4 · Save DC 12):** *Cantrips:* `Produce Flame`, `Thaumaturgy` · *1st-Level (2 slots):* `Burning Hands`, `Command`.
- **Actions:**
  - **Iron Ember Pole-Censer:** *Melee Weapon Attack:* **+3 to hit**, reach **10 ft (2 hexes)**, **1d6 + 1** bludgeoning + **1d6** fire damage.
  - **Cinder Sweep (Recharge 5–6):** Flings blazing coals in a 15-ft (3-hex) cone. Each creature makes a **DC 12 Dexterity save**, taking **2d6** (avg 7) fire damage on a failure (half on success); affected hexes smolder as hazardous ground (`1d4` fire if entered) until the Zealot's next turn.

### Humanized Exemplar — *Brother Cinder (Veren Holt)*
- **Backstory:** Five years ago Veren was a cheerful barrel-maker outside Millhaven with a six-year-old daughter named **Linna**. When the Year 169 granary fire broke out, the Marcher steward held the cistern key waiting for a Templar witness while the bucket line ran dry. Veren pulled nothing out of the smoke except a half-charred wooden doll he still tucks inside his soot-belt. Grief twisted Sel Anrit's honest warnings into a terrible conviction: *"Stop patching rotten roofs — let the fire clear the ground so people stop believing lies."*
- **Hex Tactics:** Uses 2-hex reach and *Cinder Sweep* to zone narrow lanes and force melee fighters onto burning hexes; NEVER fights in deep water (submerged hexes quench the censer's extra fire damage!).
- **Parley / Emotional Break (`SQ-5`):** Spot the charred wooden doll (`Insight DC 13`) and confront him gently (`Persuasion DC 14`): *"Burning Rillford's bridge won't give Linna back — it just makes another father carry ash."* He drops to his knees, lets the censer die in the mud, and surrenders without another blow.
- **Combat Barks:**
  - *Opening:* `"Patch the sluice! Mend the bridge! All you're building is taller kindling!"`
  - *Censer Quenched in Water:* `"Cold water never washed a lie clean!"`
- **Loot:** Brass Ember-Censer, Charcoal Witness Tract, Soot-Stained Flint & Steel, **Charred Wooden Doll** *(unique keepsake — return to Veren if subdued to break his hostility permanently)*.

---

## 6. Deepwood Mire-Stalker — *The Thorn-Wolf*

- **Model ID:** `tervain_enemy_mire_stalker` · **Type:** Medium Beast (Quadruped) · **Alignment:** Unaligned
- **Appearance:** 1.15 m at the shoulder, lean slate-grey woodland predator with a jagged dorsal ruff of briar-stiff quills, luminous amber eyes catching dusk light between silver firs, silent splayed paws built for bog-moss and wet clay.

### D&D 5e Stat Block (CR 1 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **14** *(Jagged Slate-Plated Pelt)* | **26** *(4d8 + 8)* | **40 ft** *(8 hexes)* | **+3** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **15 (+2)** | **16 (+3)** | **14 (+2)** | **3 (-4)** | **13 (+1)** | **6 (-2)** |

- **Skills:** Perception **+3**, Stealth **+5**
- **Traits:**
  - **Keen Hearing and Smell:** Advantage on Wisdom (Perception) checks relying on hearing or smell.
  - **Pack Tactics:** Advantage on an attack roll against a creature if at least one allied Mire-Stalker is adjacent to the target.
  - **Bog-Strider:** Ignores difficult terrain caused by mud, reeds, and shallow river water.
- **Actions:** **Ivory Fangs:** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft (1 hex), **2d4 + 3** (avg 8) piercing damage, and if the target is a creature it must succeed on a **DC 12 Strength save** or be knocked Prone.

### Ecology, Hex Tactics & Non-Violent Redirect
- **Ecology:** Mire-Stalkers normally hunt sick deer deep inside the old-growth hollows. Spring flooding drowned their low marsh dens, pushing hungry packs closer to the Reed Crossing willows (`SQ-1`) and Rowan Vale's trail (`SQ-6`).
- **Hex Tactics:** Never charge solo into an armed target's front if another wolf is nearby — they circle through shallows and reed-hexes to trigger **Pack Tactics** and knock isolated travelers Prone.
- **Non-Violent Redirect:** Tossing fresh raw meat (`Animal Handling DC 12`) or lighting a bright pine-resin campfire/torch holds a pack at bay; killing or severely wounding the alpha causes the remaining wolves to bark twice and melt back into the firs.
- **Harvest & Loot:** Slate-Ruff Pelt (Rowan pays 6 coin or 12 arrows!), 2× Sinew Cord (bowstring repair), Wolf Fang.

---

## 7. Under-Spring Myconid Spore-Brute — *Cavern Grove Guardian*

- **Model ID:** `tervain_enemy_spore_brute` · **Type:** Large Plant · **Alignment:** True Neutral
- **Appearance:** 2.43 m hulking subterranean fungal guardian crowned with a wide luminous cyan umbrella cap, thick violet shelf-mushroom pauldrons, damp root-sinew arms, clutching a heavy root club studded with blue catchment crystals.

### D&D 5e Stat Block (CR 2 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Violet Fungal Carapace)* | **59** *(7d10 + 21)* | **25 ft** *(5 hexes)* | **-1** | **11** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **18 (+4)** | **8 (-1)** | **16 (+3)** | **6 (-2)** | **13 (+1)** | **7 (-2)** |

- **Damage Vulnerabilities:** Fire · **Damage Resistances:** Bludgeoning · **Condition Immunities:** Blinded, Charmed, Frightened
- **Senses:** Darkvision 60 ft, Tremorsense 30 ft
- **Traits:**
  - **Bioluminescent Crown:** Sheds 20 ft bright cyan light + 20 ft dim light. Pulses agitated amber-red if open flame enters 20 ft.
  - **Flame-Frenzy:** Although vulnerable to fire, taking fire damage sends the brute into protective rage — it gains Advantage on its next Root Club attack.
- **Actions:**
  - **Crystal-Studded Root Club:** *Melee Weapon Attack:* **+6 to hit**, reach **10 ft (2 hexes)**, **2d8 + 4** (avg 13) bludgeoning damage.
  - **Pacifying Spore Cloud (Recharge 5–6):** Releases a 15-ft (3-hex) radius cloud of glowing lavender spores. Non-plant creatures make a **DC 13 Constitution save** or become **Poisoned** (drowsy, disadvantage on attacks and checks) until the end of their next turn.

### Ecology, Non-Violent Passage & Texture
- **Not a Monster — A Gardener:** Spore-Brutes tend the Under-Spring's giant fungal groves, filtering quarry runoff and heavy silt out of the aquifer so Rillford's drinking water stays clean. They **never attack** quiet visitors who extinguish naked torches, use cool **Blossom Lanterns**, and walk the dry stone verge (`Nature DC 12`, or watching Pebble & Drift mime covering a flame!).
- **Hex Tactics:** Slow (`5 hexes`) but commanding (`2-hex` club reach + 3-hex spore dispersal). Tries to herd intruders *away* from fruiting caps rather than chasing them out onto the landing pier.
- **Loot (If Slain — Or Gently Gifted if Spared!):** Luminous Cyan Cap-Slice (top-tier Templar lung-fever medicine!), 1× Catchment Crystal Shard, Honeycap Spore Pouch.

---

## 8. Barrow Ruin Archer — *The Frost-Cairn Marksman*

- **Model ID:** `tervain_enemy_barrow_archer` · **Type:** Medium Undead · **Alignment:** Lawful Neutral
- **Appearance:** 2.08 m slender, wire-framed guardian clad in tarnished iron rib-cuirass and a hooded cyan skull-visor, drawing a cold-rimed iron warbow whose string hums like ice cracking on a tarn.

### D&D 5e Stat Block (CR 1 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **15** *(Iron Rib-Cuirass / Chain Shirt + DEX)* | **22** *(4d8 + 4)* | **30 ft** *(6 hexes)* | **+3** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **11 (+0)** | **16 (+3)** | **12 (+1)** | **9 (-1)** | **12 (+1)** | **6 (-2)** |

- **Skills:** Perception **+3**, Stealth **+5**
- **Damage Immunities:** Poison · **Condition Immunities:** Exhaustion, Poisoned · **Senses:** Darkvision 60 ft
- **Traits:**
  - **High-Ground Discipline:** Gains **+2** to ranged attack rolls when firing from an elevated hex at least 1 step higher than its target.
  - **Silent Draw:** Preparing an ambush shot behind ruined stonework does not break Stealth until the arrow flies.
- **Actions:**
  - **Runed Iron Warbow:** *Ranged Weapon Attack:* **+5 to hit** *(+7 from high ground)*, range 150/600 ft (30/120 hexes), **1d8 + 3** (avg 7) piercing + **1d4** cold damage.
  - **Ruin Shortsword:** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft, **1d6 + 3** (avg 6) piercing.

### Lore, Hex Tactics & Peaceful Release
- **Who They Were:** Ancient watch-bowmen buried along Rimeward's ancestral passes (`MQ-R1`) and Old Marah's desert cistern arches (`MQ-S3`) during the Feuding Wars before Year 0. Woken by the fractured Binding Ledger, they treat every armed traveler crossing their sightline as an ancient water-raider.
- **Hex Tactics:** Always opens from stone ledges, broken arches, or elevated cairn hexes (`+2` high-ground bonus), backing up 3–4 hexes each turn while Barrow Sentinels lock melee fighters in front. Using **Dodge**, full cover pillars, or **Guiding Bolt** breaks their sniping rhythm.
- **Peaceful Release:** Performing Clan Greycairn's funerary release chant (`Performance` or `Religion DC 14` with a lit hearth-ember) or completing Act III's *Still Water* Unbinding causes every Barrow Archer to unstring its bow and kneel silently to dust.
- **Loot:** 6–10 Rime-Etched Arrows (`+1d4` cold damage on first hit!), Weathered Iron Bow-Tip, Clan Cairn Bead.

---

## 9. Ancient Catchment Moss Golem — *Colossal Stone Guardian (Mini-Boss)*

- **Model ID:** `tervain_enemy_moss_golem` · **Type:** Large Construct · **Alignment:** Unaligned
- **Appearance:** 2.77 m towering watershed ward assembled from interlocking mossy granite boulders bound together by glowing cyan Accord runes and silver-green ferns sprouting from its shoulder seams. When motionless, it looks like a moss-covered weir-pillar beside the Mirror Pool — until the cyan runes pulse awake with a deep stone groan.

### D&D 5e Stat Block — Catchment Moss Golem (CR 4 Mini-Boss · Prof +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **16** *(Interlocking Granite Boulders)* | **95** *(10d10 + 40)* | **25 ft** *(5 hexes)* | **-1** | **11** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **20 (+5)** | **8 (-1)** | **18 (+4)** | **5 (-3)** | **12 (+1)** | **5 (-3)** |

- **Damage Resistances:** Piercing and Slashing from nonmagical attacks · **Damage Immunities:** Poison, Psychic · **Condition Immunities:** Charmed, Exhaustion, Frightened, Paralyzed, Petrified, Poisoned
- **Senses:** Darkvision 60 ft, Tremorsense 60 ft
- **Traits:**
  - **Immutable Form:** Immune to any spell or effect that would alter its form.
  - **Accord Rune-Heart (Tactical Weakness & Peaceful Deactivation):** As an Action within 15 ft (3 hexes), a hero can ring the Saltward brass level or chant Sister Edda's calming cadence (`Religion` or `Arcana DC 14`; Advantage with both!). On a success, the Golem's cyan runes shift to calm amber for 2 rounds — disabling *Flood-Surge Slam* and lowering its AC to **14**. Three total successful calibrations (without dealing melee damage in between) peacefully put the Golem back to slumber!
- **Actions:**
  - **Multiattack:** Makes two Granite Fist slams.
  - **Granite Fist:** *Melee Weapon Attack:* **+7 to hit**, reach **10 ft (2 hexes)**, **2d8 + 5** (avg 14) bludgeoning damage.
  - **Flood-Surge Slam (Recharge 5–6):** Slams both boulders into the catchment floor. Every creature within 15 ft (3 hexes) makes a **DC 15 Strength save**, taking **3d8** (avg 13) bludgeoning damage and being pushed 2 hexes and knocked Prone on a failure (half damage, not pushed or prone on success).

### Act III Variant — *The High Catchment Golem* (CR 5 Boss · Prof +3)
- Guarding the **Drowned Catchment Heart** beneath Vespergate during *The Still Water* (`MQ-3C`): **HP 114** (`12d10 + 48`), **Granite Fist +8 to hit**, **Flood-Surge Slam DC 16**, plus **1 Legendary Action per round** (*Tremor Step:* moves 2 hexes without provoking opportunity attacks, scattering loose cover).

### Lore, Boss Arena Feel & Rewards
- **Why It Exists:** Built in Year 0 by joint Rimeward masons, Saltward engineers, and the first Templar Waterkeepers, each Moss Golem is a living lock seated beside one of the **Five Witness Seals** so no hurried thief can yank an anchor-stone out of the aquifer and drown a downstream town. It feels neither hatred nor malice — only the steady, crushing patience of granite holding back a flood.
- **Boss Dialogue / Sound Design (No Speech — Pure Acoustic Presence):** Low sub-bass stone grinding, followed by three clear harmonic water-chimes mirroring Rillford's flood bell. When peacefully calmed, a tiny cluster of cyan bioluminescent mushrooms blooms overnight across its resting shoulder.
- **Rewards:** Access to **Witness Seal #1 (*The Bell-Key of the Catchment*)**, **Accord Rune-Stone** (can be forged into a `+1` shield or staff by Clan Hearthstone at Kragholt), and lasting gratitude from Opal-Back and the Twin Spring Spirits.
