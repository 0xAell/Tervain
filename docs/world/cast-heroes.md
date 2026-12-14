# Tervain: Playable Heroes — D&D 5e Character Bible

> **Status:** PROPOSED playable character bible aligned with fifth-edition SRD 5.1 rules (`v0.0.1190/licenses/SRD-5.1.md`), the live Reed Crossing encounter engine (`v0.0.1190/client/Core/DndEncounter.cs` and `ResidentSocial.cs`), and all five playable hero 3D models in [`v0.0.1190/assets/models/CAST.md`](../../v0.0.1190/assets/models/CAST.md) and [`v0.0.1190/assets/models/README.md`](../../v0.0.1190/assets/models/README.md).

All five playable origins share the **Grey Strand arrival** ([A27](../decisions.md)): you wake bruised and salt-choked beside the shattered skiff (`tervain_shattered_skiff`) carrying Arch-Keeper Corvin Dal's split-jar survey stamp. **The Traveler** is Tervain's blank-slate protagonist (preserving full amnesiac freedom); the four **Origin Archetypes** give players who want a distinct regional past, voice, and class fantasy a fully realized D&D character whose recovered memories deepen their conversations with Corvin Dal, Mara Venn, Sister Edda, Ila Rusk, and Judge Nadir without ever forcing a single ending.

---

## 1. The Traveler — *The Unnamed Survivor*

- **3D Model ID:** `tervain_wanderer_hero` (`v0.3` slot: `traveler`)
- **Role & Archetype:** Canonical Amnesiac Protagonist · Wayfarer (SRD 5.1 Martial-Cleric Hybrid — **exact match to `v0.0.1190/client/Core/DndEncounter.cs`**)
- **Appearance:** 1.88 m, wind-chapped skin, dark weathered hooded cloak over a salt-stained ring-shirt, sturdy travel pack, scarred hands with both calluses from oar-handles and faint ink-stains on the right middle finger. A pale crescent scar sits behind the left ear from the reef impact.

### D&D 5e Character Sheet (Level 1 · Live `v0.3` Parity)

| Field | Value |
| --- | --- |
| **Ancestry / Class / Background** | Human · Wayfarer (Level 1) · *Adrift Survivor (Custom)* |
| **Armor Class** | **15** (Worn Traveler's Chain Shirt: `13 + 2 DEX`) |
| **Hit Points** | **12** (`1d10 + 2 CON`) |
| **Speed** | **30 ft** (`6 hexes` · `1 hex = 5 ft`) |
| **Proficiency Bonus** | **+2** (Levels 1–4) · **+3** (Level 5) |
| **Initiative** | **+2** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **16 (+3)** | **14 (+2)** | **14 (+2)** | **10 (+0)** | **14 (+2)** | **10 (+0)** |

- **Saving Throws:** Strength **+5**, Wisdom **+4**
- **Skills (Proficient):** Athletics **+5**, Perception **+4**, Persuasion **+2**, Survival **+4**
- **Key Unproficient Checks (`v0.3` Social Parity):** Insight **+2**, Sleight of Hand **+2**, Deception **+0**
- **Senses:** Passive Perception **14**
- **Languages:** Alder Common, plus fragments of Accord Waykeeper script (recognized instinctively when inspecting shrines)
- **Combat Actions:**
  - **Salt-Pitted Arming Sword (Longsword):** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft (1 hex), one target. *Hit:* **1d8 + 3** (avg 7) slashing damage (or **1d10 + 3** versatile two-handed; supports **Subdue** non-lethal finishing blow).
  - **Tactical Actions (`v0.3`):** Dash (+6 hexes), Disengage, Dodge, Stand (3 hexes), Grapple (`Athletics +5`), Break Free.
- **Spellcasting (Wisdom · Spell Attack +4 · Spell Save DC 12 · 2× 1st-level slots/long rest):**
  - *Cantrip:* **Sacred Flame** (60 ft / 12 hexes, DEX save DC 12, `1d8` radiant)
  - *1st-Level:* **Guiding Bolt** (120 ft / 24 hexes, +4 ranged spell attack, `4d6` radiant + advantage on next attack), **Cure Wounds** (touch/self, `1d8 + 2` HP), **Charm Person** (30 ft / 6 hexes, WIS save DC 12, 1 hour — target remembers afterward)

#### Level 2–5 Progression Table

| Level | Prof | HP (Fixed Avg) | New Mechanical Milestone |
| :---: | :---: | :---: | --- |
| **1** | +2 | 12 | Base Reed Crossing kit, 2× 1st-level slots, Arming Sword |
| **2** | +2 | 20 | **Steady Guard** *(trained by Tolan Harrow — Reaction: reduce incoming melee hit damage by `1d6 + 2`, 1/short rest)*; 3× 1st-level slots |
| **3** | +2 | 28 | **Wayfarer's Resolve** *(choose Path Focus: Blade-Work `+2` melee damage once/turn, Spring-Sight Advantage on Insight/Nature near water, or Road-Craft proficiency with 2 tools)* |
| **4** | +2 | 36 | Ability Score Improvement (+2 STR or +2 WIS) or Feat; 4× 1st-level, 2× 2nd-level slots (`Lesser Restoration`, `Hold Person`) |
| **5** | +3 | 44 | **Extra Attack** *(2 weapon attacks per Attack action)*; `Sacred Flame` scales to `2d8` radiant |

### Roleplay Profile & Soul

- **Personality Traits:**
  1. I listen twice before I speak once — when you don't know your own history, other people's hands tell you more than their titles.
  2. I have a quiet reflex to fix crooked hinges, coil loose rope, and pull buckets out of mud before anyone asks me to.
- **Ideal:** *Earned Standing.* Nobody owes a stranger trust; you buy it with dry timber, honest testimony, and showing up when the weather turns bad.
- **Bond:** Whoever put me aboard that skiff trusted me with a broken seal and a warning — until I find them, the debt is still open.
- **Flaw:** Because I cannot remember who I disappointed before the strand, I sometimes shoulder other people's quarrels to prove I am not useless.
- **Why Players Love Playing Them (Humor & Grief):**
  - *Funny Beat:* When Joss asks their name on the Overlook, the Traveler can reply deadpan: *"Whatever you shout before a bucket falls."*
  - *Quiet Grief Beat:* Touching a worn pair of boots or a warm hearth-loaf triggers a sudden, nameless ache — the body remembers someone waiting by a door long before the mind recovers a face.
- **Four Optional Recovered-Memory Stances** *(chosen naturally during Act II with Corvin Dal — never forced)*:
  1. *The Argumentative Apprentice* (you told Corvin breaking the Ledger would hurt Rillford first).
  2. *The Hired Oar* (you took his silver to sail a winter squall and stayed because he couldn't tie a bowline to save his life).
  3. *The Displaced Carter* (you lost your own farm in Year 169 and wanted the Accord rewritten in plain ink).
  4. *Let the Sea Keep It* (who you were before the Grey Strand doesn't matter; who you are at Rillford does).

---

## 2. Soren Hald — *The Templar Waykeeper*

- **3D Model ID:** `tervain_hero_waykeeper`
- **Role & Archetype:** Playable Origin · Level 1 Cleric (Waykeeper of the Living Well · SRD 5.1 Life/Nature-flavored)
- **Appearance:** 2.08 m tall, lean, slightly stooped from ducking under village lintels. Sanctuary teal-and-ivory mantle hemmed with dried alder mud, bronze water-vial slung across the chest, carrying a carved ash crook-staff capped with a softly glowing cyan catchment crystal. Kind, permanently tired grey eyes.

### D&D 5e Character Sheet (Level 1)

| Field | Value |
| --- | --- |
| **Ancestry / Class / Background** | Human · Cleric (Waykeeper, Level 1) · *Acolyte (Hegemony Templar Order)* |
| **Armor Class** | **16** (Scale Mail `14 + 0 DEX` + Oak Sanctuary Shield `+2`) · **14** wielding Crook Staff two-handed |
| **Hit Points** | **10** (`1d8 + 2 CON`) |
| **Speed** | **30 ft** (`6 hexes`) |
| **Proficiency Bonus** | **+2** (Levels 1–4) · **+3** (Level 5) |
| **Initiative** | **+0** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **10 (+0)** | **14 (+2)** | **12 (+1)** | **16 (+3)** | **13 (+1)** |

- **Saving Throws:** Wisdom **+5**, Charisma **+3**
- **Skills (Proficient):** Insight **+5**, Medicine **+5**, Persuasion **+3**, Religion **+3**
- **Senses:** Passive Perception **13**
- **Languages:** Alder Common, Old Accord Liturgical, Rimeward Cant
- **Combat Actions:**
  - **Spring-Crystal Crook Staff (Quarterstaff):** *Melee Weapon Attack:* **+3 to hit**, reach 5 ft (1 hex). *Hit:* **1d6 + 1** (avg 4) bludgeoning damage (**1d8 + 1** versatile).
- **Spellcasting (Wisdom · Spell Attack +5 · Spell Save DC 13 · 2× 1st-level slots):**
  - *Cantrips:* **Sacred Flame** (`1d8` radiant, DEX DC 13), **Guidance** (`+1d4` to one ability check), **Spare the Dying**
  - *1st-Level Prepared:* **Bless**, **Cure Wounds** (`1d8 + 3` HP, plus **Disciple of the Well**: `+3` extra HP on healing spells), **Guiding Bolt**, **Create or Destroy Water**, **Sanctuary**
- **Level 2–5 Milestones:** L2 `HP 17` · Channel Divinity (*Calm the Surge / Turn Barrow Undead*, +1 1st-level slot) · L3 `HP 24` · 2nd-level spells (`Calm Emotions`, `Lesser Restoration`, `Spiritual Weapon`) · L4 `HP 31` · ASI (+2 WIS -> 18) · L5 `HP 38` · Prof `+3`, 3rd-level spells (`Spirit Guardians`, `Revivify`, `Dispel Magic`), `Sacred Flame` `2d8`.

### Biography, Soul & Voice

- **Background Story:** Born the fourth son of a ferry-chandler in Millhaven, Soren joined the Templars at sixteen because they taught him to read hydrology charts and didn't mock him for stuttering when nervous. For ten years he walked muddy back-roads as a junior **Waykeeper**, mediating fence-line stream disputes between stubborn farmers and stubborner lords. He studied directly under **Arch-Keeper Corvin Dal** before Year 169 — and was the student who begged Corvin not to steal the Seals. He got onto the coastal skiff anyway because somebody had to pack dry socks and stop his old teacher from sailing straight into a headland.
- **Personality Traits:**
  1. I automatically check the water level in every village well before I introduce myself to the innkeeper.
  2. When two people start shouting, I lower my voice until they have to shut up just to hear me.
- **Ideal:** *Living Restraint.* A law that saves a forest while starving the carpenter who tends it is not holy; it is lazy.
- **Bond:** Sister Edda Sorn wrote my first field recommendation ten years ago — seeing her ashamed over a missed inspection hurts worse than a sword-cut.
- **Flaw:** I apologize for my Order's sins so reflexively that bullies mistake my patience for surrender.
- **Humor & Grief:**
  - *Funny:* Constantly bangs his tall crook-staff on low tavern beams and politely apologizes to the wood (*"Beg pardon, lintel"*).
  - *Sad:* Keeps a dry sprig of river-mint inside his prayer book from a Millhaven child he couldn't reach before the Year 169 fever broke.
- **Voice Direction:** Warm baritone, gentle cadence, slight dry chuckle when caught out.
- **Signature Dialogue Sample (To Sister Edda Sorn, after reading the skipped inspection log):**
  > "Edda, put the formal voice down. You taught me how to read silt when I couldn't tell shale from oatmeal. You deferred one week in a bad winter — you didn't poison the well. Let me help you brace the gate before we start writing penances."

---

## 3. Bramwell "Bram" Oakes — *The Frontier Warden*

- **3D Model ID:** `tervain_hero_warden`
- **Role & Archetype:** Playable Origin · Level 1 Fighter (Marcher Frontier Protector · SRD 5.1 Fighter)
- **Appearance:** 1.97 m, broad-shouldered, weather-lined face with a crooked nose broken twice (once by an ox-yoke, once by a Rimeward cousin over a card game). Wears dented burnished steel half-plate over wool gambeson, open sallet helm hooked to his belt during talk, oak-rimmed heater buckler, and a nicked Marcher arming sword.

### D&D 5e Character Sheet (Level 1)

| Field | Value |
| --- | --- |
| **Ancestry / Class / Background** | Human · Fighter (Level 1) · *Soldier (Former Marcher Road-Warden)* |
| **Armor Class** | **18** (Half-Plate / Scale Mail `14 + 1 DEX` + Heater Shield `+2` + Defense Style `+1`) |
| **Hit Points** | **12** (`1d10 + 2 CON`) |
| **Speed** | **30 ft** (`6 hexes`) |
| **Proficiency Bonus** | **+2** (Levels 1–4) · **+3** (Level 5) |
| **Initiative** | **+1** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **16 (+3)** | **12 (+1)** | **15 (+2)** | **10 (+0)** | **12 (+1)** | **10 (+0)** |

- **Saving Throws:** Strength **+5**, Constitution **+4**
- **Skills (Proficient):** Athletics **+5**, Intimidation **+2**, Perception **+3**, Survival **+3**
- **Senses:** Passive Perception **13**
- **Languages:** Alder Common, Marcher Sign-Cant (military semaphore & camp jargon)
- **Combat Actions:**
  - **Marcher Arming Sword (Longsword):** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft (1 hex). *Hit:* **1d8 + 3** (avg 7) slashing damage (or **1d10 + 3** two-handed).
  - **Heavy Road Javelin (3):** *Melee or Ranged Weapon Attack:* **+5 to hit**, range 30/120 ft (6/24 hexes). *Hit:* **1d6 + 3** (avg 6) piercing damage.
- **Class Features:**
  - **Fighting Style — Defense:** `+1` bonus to AC while wearing armor (included above).
  - **Second Wind:** Bonus action to regain `1d10 + Fighter level` HP (`1/short or long rest`).
- **Level 2–5 Milestones:** L2 `HP 20` · **Action Surge** (`1/short rest`) · L3 `HP 28` · **Champion / Warden Discipline** (Improved Critical 19–20; plus **Shield Interpose** reaction to impose Disadvantage on an attack against an adjacent ally) · L4 `HP 36` · ASI (+1 CON -> 16, +1 STR -> 17, or Tough/Sentinel) · L5 `HP 44` *(49 with CON 16)* · Prof `+3`, **Extra Attack**.

### Biography, Soul & Voice

- **Background Story:** Fifteen years ago, Bram Oakes signed on as a road-warden for House Vane because he liked escorting grain wagons safely past wolves and liked a steady silver wage. He served under **Marshal Veylan Thorne** in the Year 169 relief convoys and genuinely respected the man's nerve — until Thorne's emergency levies turned into seizing seed-corn from villages Bram had sworn to guard. Bram turned in his plum cloak, drank two bad bottles of cider, and took an escort contract guarding a crazy old Waykeeper's coastal boat south because *"at least the old man paid in advance and didn't ask me to kick anybody's door in."*
- **Personality Traits:**
  1. I size up every room's exits, floorboards, and heaviest fireplace poker before I sit down.
  2. I act gruff around youngsters so they don't notice how fast I step between them and trouble.
- **Ideal:** *A Shield Faces Outward.* Armor is for keeping rain and bandits off the people harvesting turnips — the day you turn it on the farmers, you're just a better-dressed robber.
- **Bond:** Half the boys standing watch in Alderford's plum coats trained under me; I will knock them flat with the flat of my blade before I let a rebel pike kill them.
- **Flaw:** I carry guilt like wet wool — instead of admitting I'm afraid of failing somebody again, I pick a fight with the nearest locked door.
- **Humor & Grief:**
  - *Funny:* Secretly terrified of geese (*"A thornback looks you in the eye before it charges. A goose lies."*).
  - *Sad:* Still polishes the tarnished brass clasp of his old warden cloak every night even though he swore he'd never wear plum again.
- **Voice Direction:** Gravelly, unhurried, dry Yorkshire/frontier warmth; laughs mostly through his nose.
- **Signature Dialogue Sample (To an aggressive Marcher Levy at Alderford Bridge):**
  > "Son, your left heel is six inches too far back and your halberd's wet enough to slip. If you swing at me like that, I'll take it off you and hand it to your sergeant. Now drop the point and let's talk about supper."

---

## 4. Nera Fenn — *The Deepwood Forager*

- **3D Model ID:** `tervain_hero_forager`
- **Role & Archetype:** Playable Origin · Level 1 Ranger (Deepwood Bow-Scout & Herbalist · SRD 5.1 Ranger)
- **Appearance:** 1.82 m, wiry and light-footed, thick auburn hair braided tight over one shoulder to stay clear of her bowstring. Wears cured pine-green wool, a wolf-trimmed shoulder pelt, patched leather herb-pouch stained yellow with yarrow sap, fletched back quiver, and a laminated yew recurve bow.

### D&D 5e Character Sheet (Level 1)

| Field | Value |
| --- | --- |
| **Ancestry / Class / Background** | Human · Ranger (Level 1) · *Outlander / Herbalist* |
| **Armor Class** | **14** (Cured Forest Leather `11 + 3 DEX`) |
| **Hit Points** | **11** (`1d10 + 1 CON`) |
| **Speed** | **30 ft** (`6 hexes`) |
| **Proficiency Bonus** | **+2** (Levels 1–4) · **+3** (Level 5) |
| **Initiative** | **+3** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **10 (+0)** | **16 (+3)** | **13 (+1)** | **12 (+1)** | **14 (+2)** | **10 (+0)** |

- **Saving Throws:** Strength **+2**, Dexterity **+5**
- **Skills (Proficient):** Animal Handling **+4**, Nature **+3**, Perception **+4**, Stealth **+5**, Survival **+4**
- **Tools:** Herbalism Kit (`+2`), Woodcarver's Tools (`+2`, field-fletching arrows)
- **Senses:** Passive Perception **14**
- **Languages:** Alder Common, Woodland Trail-Sign (notches & cairns)
- **Combat Actions:**
  - **Yew Recurve Bow (Longbow):** *Ranged Weapon Attack:* **+5 to hit** *(+7 at L2 with Archery)*, range 150/600 ft (30/120 hexes). *Hit:* **1d8 + 3** (avg 7) piercing damage.
  - **Bone-Hafted Skinning Knife (Dagger, Finesse):** *Melee or Thrown Attack:* **+5 to hit**, reach 5 ft or range 20/60 ft. *Hit:* **1d4 + 3** (avg 5) piercing damage.
- **Class Features:**
  - **Favored Enemy (Beasts & Mire-Predators):** Advantage on Survival checks to track and Intelligence checks to recall lore/weaknesses (including Thornbacks & Mire-Stalkers).
  - **Natural Explorer (Forest & Wetland):** Difficult natural terrain does not slow travel; double proficiency bonus (`+4` extra) on Nature/Survival checks in woodland.
- **Level 2–5 Milestones:** L2 `HP 18` · **Archery Fighting Style** (`+2` ranged attacks -> **+7**), Ranger Spellcasting (WIS +2, Attack +4, DC 12, 2× 1st-level slots: `Hunter's Mark`, `Goodberry`, `Cure Wounds`) · L3 `HP 25` · **Hunter Archetype** (*Colossus Slayer*: `+1d8` once/turn against wounded targets) · L4 `HP 32` · ASI (+2 DEX -> 18) · L5 `HP 39` · Prof `+3`, **Extra Attack**, 2nd-level spells (`Pass without Trace`, `Spike Growth`).

### Biography, Soul & Voice

- **Background Story:** Nera grew up three miles outside any tax-collector's map on the foggy fringe between Deepwood and Rimeward, raised by her grandmother — a midwives' herbalist who traded lungwort and dried chanterelles for salt. When spring floods washed out the upper cedar bridges and Marcher patrols began confiscating snares as "unlicensed forest taking," Nera took odd guiding work for anyone who paid fairly and kept quiet in the brush. Corvin Dal hired her to pilot his skiff through the coastal fog banks off Lantern Point because she could smell reef-kelp fifty yards before a lantern showed it — except neither of them smelled a spring gale shifting north in ten minutes flat.
- **Personality Traits:**
  1. I give stray animals, crooked trees, and stubborn horses nicknames before I learn the local mayor's name.
  2. Crowded stone rooms make my shoulders itch; I always sit near a window or a hearth-draft.
- **Ideal:** *Take Only What Grows Back.* A hunter who kills a sow with piglets or a lord who drains a wetland dry is stealing from next winter's table.
- **Bond:** My grandmother taught me that the Under-Spring's glow-moss heals lung-rot better than any city tincture — if the quarry ruins that seep, half the children in the Vale lose their winter medicine.
- **Flaw:** I'd rather vanish into the ferns for three days than endure one hour of polite political lying.
- **Humor & Grief:**
  - *Funny:* Has strong, unsolicited opinions about everyone's campfire wood (*"Green alder? Are we cooking rabbit or signaling Rimeward?"*).
  - *Sad:* Still carries her grandmother's cracked brass herb-mortar in her pack; refuses to replace it even though it leaks thyme dust onto her spare socks.
- **Voice Direction:** Quick, observant, softly amused, lightly raspy from cold mornings.
- **Signature Dialogue Sample (To Rowan Vale at his Deepwood lean-to):**
  > "Your fletching's clean, Rowan, though whoever trimmed that goose-feather did it half-asleep. Lend me two broadheads and I'll bring you back a haunch that didn't get dragged through wet nettles."

---

## 5. Tarik al-Sahl — *The Saltward Channelwright*

- **3D Model ID:** `tervain_hero_channelwright`
- **Role & Archetype:** Playable Origin · Level 1 Guild Engineer (SRD 5.1 Rogue-Arcane Craft Chassis — 100% SRD 5.1 compliant)
- **Appearance:** 1.88 m, dark curly hair flecked early with grey dust, quick brown eyes behind flip-down brass survey goggles pushed up onto his forehead. Wears a sun-faded terracotta Guild work coat with seventeen stitched pockets, a brass bullseye hip-lantern, calipers on a leather cord, and a heavy bronze channel-hammer balanced for tapping masonry joints.

### D&D 5e Character Sheet (Level 1)

| Field | Value |
| --- | --- |
| **Ancestry / Class / Background** | Human · Guild Engineer *(SRD 5.1 Rogue base, Arcane-Craft progression)* · *Guild Artisan (Salt Concord Channelwright)* |
| **Armor Class** | **14** (Reinforced Terracotta Work Coat / Studded Leather `12 + 2 DEX`) |
| **Hit Points** | **10** (`1d8 + 2 CON`) |
| **Speed** | **30 ft** (`6 hexes`) |
| **Proficiency Bonus** | **+2** (Levels 1–4) · **+3** (Level 5) |
| **Initiative** | **+2** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **14 (+2)** | **14 (+2)** | **16 (+3)** | **12 (+1)** | **10 (+0)** |

- **Saving Throws:** Dexterity **+4**, Intelligence **+5**
- **Skills (Proficient):** Arcana **+5**, History **+5**, Insight **+3**, Investigation **+7** *(Expertise)*, Sleight of Hand **+4**
- **Tools:** Tinker's Tools (`+5`), Mason's Tools (`+5`), Thieves' Tools (**+6** *Expertise on mechanical & hydraulic locks*)
- **Senses:** Passive Perception **11** (Passive Investigation **17**)
- **Languages:** Alder Common, Saltward Trade-Script, Old Accord Technical Glyph
- **Combat Actions:**
  - **Bronze Channel Hammer (Mace / Light Hammer):** *Melee Weapon Attack:* **+3 to hit**, reach 5 ft (1 hex). *Hit:* **1d6 + 1** (avg 4) bludgeoning damage; deals **double damage** to brittle stone/wood mechanisms and grants Advantage on bracing checks.
  - **Folding Brass Crossbow (Light Crossbow):** *Ranged Weapon Attack:* **+4 to hit**, range 80/320 ft (16/64 hexes). *Hit:* **1d8 + 2** (avg 6) piercing damage.
- **Class Features:**
  - **Structural Weakpoint (Sneak Attack):** Once per turn, deal an extra **+1d6** damage (scales to `2d6` at L3, `3d6` at L5) with a finesse or ranged attack when you have Advantage or an ally is adjacent to the target (mechanically representing spotting armor joints, load-bearing seams, or footing flaws!).
  - **Saltward Plumb-Eye:** Automatic mastery of the Saltward measuring kit found in Rillford; Advantage on Intelligence checks to evaluate sluices, bridges, traps, and ancient Year 0 masonry.
- **Level 2–5 Milestones:** L2 `HP 17` · **Cunning Action** (Bonus Action Dash, Disengage, or Hide on hex grid) · L3 `HP 24` · **Guild Arcana (Arcane Trickster SRD chassis)** — INT +3, Spell Attack +5, DC 13, 2× 1st-level slots (`Mending`, `Light`, `Mage Hand`; `Grease`, `Identify`, `Feather Fall`), Weakpoint `2d6` · L4 `HP 31` · ASI (+2 INT -> 18) · L5 `HP 38` · Prof `+3`, **Uncanny Dodge** (Reaction: halve incoming attack damage), Weakpoint `3d6`.

### Biography, Soul & Voice

- **Background Story:** Raised in the tiered glass-alleys of **Qas-Well**, Tarik was once the youngest journeyman ever admitted to the Channelwright Fraternity — and the fastest ever suspended after he published a three-page pamphlet demonstrating how outer villages could build a silt-trap without paying Guild licensing fees. **Channel-Judge Nadir ibn-Qas** quietly laughed into his beard, suspended Tarik for *"one year of northern field air,"* and sent him north to verify rumors that a renegade Templar named Corvin Dal had uncovered the Year 0 hydraulic plans. Tarik met Corvin, spent four hilarious evenings arguing about siphon pressure over burnt porridge, and climbed into the coastal skiff carrying a brass copy of the original cistern plates.
- **Personality Traits:**
  1. I tap every stone wall, bridge pier, and wine cask I walk past with my knuckles and mutter *"hollow"* or *"good lime"* under my breath.
  2. I carry three pencils, lose two before lunch, and find them behind my own ear at supper.
- **Ideal:** *Shared Craft Outlives Kings.* Dynasties burn; a well-built culvert keeps feeding children three hundred years after everybody forgot who paid for the mortar.
- **Bond:** My younger sister still hauls water up forty sandstone steps in Qas-Well — everything I build north or south is meant to make that climb shorter for someone like her.
- **Flaw:** I assume every human feud is just a badly calibrated pipe waiting for a smart engineer — until somebody's pride proves harder to bend than cast iron.
- **Humor & Grief:**
  - *Funny:* Utterly baffled by Alder Basin rain (*"Water falls free out of the sky every Tuesday and you people STILL run out of it? How?"*).
  - *Sad:* Missed his father's funeral in Qas-Well while stranded north of the winter passes; still pours the first spoonful of every cup of tea onto dry stone before drinking.
- **Voice Direction:** Crisp, bright, wryly theatrical when explaining a clever mechanism, suddenly hushed and earnest when speaking of home.
- **Signature Dialogue Sample (Inspecting Rillford's cracked sluice beside Darin Kest):**
  > "Foreman, I mean this with genuine affection: whoever braced this abutment used green pine and a prayer, and the prayer gave out in March. Lend me your spare iron wrench — I'll save your trench without knocking your bridge into the fish."
