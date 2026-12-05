# Tervain: Canon NPCs, Companions & Regional Leaders — D&D 5e Character Bible

> **Status:** PROPOSED character bible developing **all 13 named Bellwether / Reed Crossing residents** (from `v0.3/src/resident-writing.js` and `data/game/residents.json`), **2 Under-Spring Grotto companions** (`v0.3/assets/models/README.md`), and **5 Gothic 3-arc regional leaders** as complete fifth-edition SRD 5.1 characters. Where live `v0.3` runtime statistics exist (`Torren` and `Mara Venn` in `v0.3/client/Core/DndEncounter.cs` and `ResidentSocial.cs`), both live parity values and full SRD 5.1 derivations are documented transparently.

---

## PART I · Bellwether Vale & The Reed Crossing (The 13 Named Residents)

---

### 1. Torren — *Ferryman of the Reed Crossing*

- **IDs:** `ferryman` (Site 5 in `v0.3`) · **Faction:** Independent / Rillford Neighbor · **Alignment:** Neutral Good
- **Appearance:** 1.76 m, salt-and-river weathered at forty-three, thick oiled canvas coat smelling faintly of pine tar and wet hemp, woolen watch-cap pulled low over wind-red ears, coiled lash-rope on his hip, and a small carved beechwood **ferry tally token** tucked in his breast pocket.

#### D&D 5e Stat Block (CR 1/4 · Proficiency Bonus +2 · `v0.3` Live Parity)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **12** *(Heavy Oilskin / Padded)* | **14** *(2d8 + 4 · `v0.3` live exact)* | **30 ft** *(6 hexes; Swim 15 ft)* | **+1** | **11** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **14 (+2)** | **12 (+1)** | **14 (+2)** | **10 (+0)** | **12 (+1)** | **11 (+0)** |

- **Skills:** Athletics **+4**, Insight **+3** *(+2 in `v0.3` social check)*, Nature **+2**, Survival **+3**
- **Actions:** **Ash Boat-Hook (Quarterstaff/Spear):** *Melee Weapon Attack:* **+4 to hit**, reach 5 ft, **1d6 + 2** (avg 5) bludgeoning/piercing (`v0.3` exact).
- **Social Parameters (`ResidentSocial.cs`):** Base Persuasion DC **12** · Wisdom Save **+1** · Pickpocket Item: *Ferry Tally Token* (DC 11 passive, DC 16 if wary).

#### Biography, Soul & Voice
- **Backstory:** Torren learned every eddy of the Reed Crossing from his older brother **Halvar**, back when the ferry took a full day's wages to pole across spring melt. After the timber footbridge went up, most people thought the skiff was firewood — until the flood of two springs past took Halvar downstream and left the boat tangled in a willow, still tied to half a post. Torren fitted new ash ribs himself. Before every push-off, he still knocks three times on the bow thwart, just as Halvar used to.
- **Personality Traits:** *(1)* Checks the color of river silt the way clerks check weather vanes. *(2)* Keeps his hands busy braiding twine whenever a conversation gets close to his chest.
- **Ideal:** *Nobody Pays Twice.* Keep clean tallies, chalk the rotten bridge boards before someone's pony breaks a leg, and do your share of the pulling.
- **Bond:** The repaired skiff and the beechwood tally token (*"Those are people, even when they look like scratches"*).
- **Flaw:** Distrusts easy charmers and sweet talk — if you lie to him using Mara's name or cast `Charm Person`, he backs away from the rail and takes a long time to forgive.
- **Funny Quirk:** Firmly convinced one fat fork-tailed river trout under the east abutment is mocking him personally (*"He waits until I drop my lunch crust, then slaps his tail so it hits my boot"*).
- **Quiet Grief:** Still sets two pewter cups out when he pours dusk cider by the landing before remembering to put one back on the shelf.
- **Daily Schedule:** Dawn–Noon at the ferry landing checking the moored skiff; afternoon between the workbench and west bridge abutment; dusk sitting by the landing lamp with a pocketknife and pears.
- **What He Says About His Neighbors:**
  - *Mara Venn:* "Only reeve in three valleys who counts her own house last. Somebody ought to lock her ledger in a drawer at sundown so she sleeps."
  - *Barrow Sentinel:* "Dead man still doing a wet night's watch. I can't hate him for it, even if he's holding up three grain carts."
- **Voice Direction:** Unhurried, warm river-baritone, gentle dry cadence; pauses naturally before emotional lines so the river water fills the silence.
- **Playable Scene (Returning His Stolen Tally Token or Sharing Dusk Cider):**
  > **Torren** *(splitting a late-season pear cleanly with his pocketknife and handing you the bigger half)*:
  > "My brother used to insist the river was loudest after sunset. Took me ten years to realize he just didn't want to go indoors and mend boots." *(Wait two beats for the ferry rope to creak.)* "You've got steady hands, traveler. If you ever get tired of fixing other people's bridges, there's always an extra oar under my bench."

---

### 2. Mara Venn — *Elected Reeve of Rillford*

- **IDs:** `rillford_reeve` / `tervain_npc_mara_venn` (Site 6 in `v0.3`) · **Faction:** Hearth League · **Alignment:** Lawful Good
- **Appearance:** 1.78 m, late thirties, dark chestnut hair pinned back with a plain horn comb that keeps losing a strand by noon. Heavy russet wool overcoat with a tarnished brass chain of office, ink-smudged thumb, ash walking staff, and a leather-bound village grain ledger fastened with a bright **brass clasp**.

#### D&D 5e Stat Block (CR 1/2 · Proficiency Bonus +2 · `v0.3` Live Parity)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Heavy Russet Coat / Leather)* | **16** *(3d8 + 3 · `v0.3` live exact)* | **30 ft** *(6 hexes)* | **+2** | **14** *(13 in `v0.3`)* |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **14 (+2)** | **12 (+1)** | **13 (+1)** | **14 (+2)** | **15 (+2)** |

- **Skills:** Acrobatics **+4** *(`v0.3` exact)*, History **+3**, Insight **+4** *(+3 in `v0.3`)*, Perception **+4** *(+3 in `v0.3`)*, Persuasion **+4**
- **Actions:** **Ash Reeve's Staff (Finesse-Balanced Quarterstaff):** *Melee Weapon Attack:* **+4 to hit**, reach 5 ft, **1d6 + 2** (avg 5) bludgeoning (`v0.3` exact).
- **Social Parameters (`ResidentSocial.cs`):** Base Persuasion DC **13** · Wisdom Save **+2** · Pickpocket Item: *Brass Ledger Clasp*.

#### Biography, Soul & Voice
- **Backstory:** Mara grew up watching her mother ration winter oats by carving one tally notch into the table for every bowl — plus *one extra notch* in the leanest years because *"someone would knock, and someone always did."* When Rillford's old reeve retired after the Year 169 drought, the village elected Mara unanimously because she knew every roof leak, every unpaid flour debt, and every child's cough by name. Her secret shame: when the household channel ran dry this spring, she cut an unwitnessed side-diversion above the fields and promised households *"days, not weeks"* of relief — a promise the river cannot keep.
- **Personality Traits:** *(1)* Counts supplies automatically while talking, tapping her knuckles lightly against her ledger cover. *(2)* Refuses to let strangers guess only her side — explicitly tells you to hear Darin and Sister Edda before judging.
- **Ideal:** *Count Every Hand.* Unrecorded labor disappears from history; write the baker, the widow, and the night-watchman into the same ledger as the lord.
- **Bond:** The three stranded grain carts — and especially the **miller's boy** waiting upriver for the bell.
- **Flaw:** Will bend an Accord rule quietly when she thinks nobody's watching if it keeps her neighbors fed, then carry the guilt like a stone in her throat.
- **Funny Quirk:** Terrible at hiding irritation behind official notices — her noticeboard note about the baker (*"Leave a turn for the baker; she has eight mouths to feed before she sells a loaf"*) is famous across the valley for its dry scolding tone.
- **Quiet Grief:** Keeps her late mother's notched wooden spoon wrapped inside the front cover of the grain ledger; pulls it out when the village square finally empties after dark.
- **Daily Schedule:** 06:00–08:00 desk work inside Reeve House; 08:00–12:00 village noticeboard; 12:00–17:00 inspecting the dry mill channel; 17:00–20:00 village square; dusk supper near the ferry cottage if invited.
- **Voice Direction:** Clear, warm alto with a practical northern-basin crispness; brisk when managing crises, unexpectedly tender when she sets the ledger down.
- **Playable Scene (Confronting Her About the Unwitnessed Side-Gate):**
  > **Player:** *"That fresh cut above the east fields — that's Rillford's doing, isn't it, Mara?"*
  > **Mara Venn** *(doesn't look away; shuts her ledger with one flat clap)*:
  > "Yes. Three mornings after the flood, Bess told me the mill-race was dry to the mud and Hesper's youngest was drinking boiled rain-barrel water. I took a spade up there myself and cut a narrow slip without calling Edda or Darin." *(She rubs the ink-stain on her thumb.)* "I told myself a hand's breadth wouldn't hurt the quarry. That's the exact lie every bad reeve tells herself ten minutes before the valley splits in half. Write it down if you're taking testimony. I won't hide behind a flood."

---

### 3. Sister Edda Sorn — *Templar Waterkeeper of Bellwether Spring*

- **IDs:** `spring_steward` / `tervain_npc_sister_edda` · **Faction:** Templars (Hegemony, Waykeeper-Custodian border) · **Alignment:** Lawful Neutral (leaning Good)
- **Appearance:** 1.81 m, late fifties, silver-threaded braid coiled neatly under a cream linen wimple, plum-and-ivory sanctuary robes worn thin at the knees from kneeling beside wet spring basins. Carries a glowing cyan glass spring-vial censer.

#### D&D 5e Stat Block (CR 1 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **12** *(Layered Sanctuary Robes + DEX)* | **22** *(4d8 + 4)* | **30 ft** *(6 hexes)* | **+1** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **10 (+0)** | **12 (+1)** | **12 (+1)** | **14 (+2)** | **16 (+3)** | **13 (+1)** |

- **Saving Throws:** Wisdom **+5**, Charisma **+3**
- **Skills:** History **+4**, Insight **+5**, Medicine **+5**, Nature **+4**, Religion **+4**
- **Spellcasting (Level 3 Cleric · WIS +3 · Spell Attack +5 · Save DC 13):**
  - *Cantrips:* `Sacred Flame`, `Guidance`, `Spare the Dying`
  - *1st-Level (4 slots):* `Bless`, `Create or Destroy Water`, `Cure Wounds`, `Sanctuary`
  - *2nd-Level (2 slots):* `Calm Emotions`, `Lesser Restoration`
- **Actions:** **Brass Censer-Staff:** *Melee Weapon Attack:* **+2 to hit**, reach 5 ft, **1d6** bludgeoning.
- **Unique Service:** Teaches the **Calming Spring Rite** (provides the valley's sole **Votive Reed**, calming sluice surge for ~45 minutes).

#### Biography, Soul & Voice
- **Backstory:** Edda has tended the Bellwether catchment for twenty-six years — long enough to remember when the old stone steps were white and Tolan Harrow was an angry seventeen-year-old boy stealing apples from the shrine orchard. She was once a colleague of **Arch-Keeper Corvin Dal** back in Vespergate; she stayed loyal to the Order when he bolted, believing institutions must be repaired from inside rather than smashed. Yet last winter, when snow choked the upper track and her knees ached fiercely, she **skipped the pre-thaw sluice inspection** and told herself *"old stone holds."* Now her restraint feels dangerously close to neglect.
- **Personality Traits:** *(1)* Skims fallen alder leaves off the shrine pool mid-sentence without breaking eye contact. *(2)* Speaks with calm institutional dignity until caught in an honest mistake — then owns it without flinching.
- **Ideal:** *Listen Before You Cut.* A living catchment outlasts every contract written on calfskin.
- **Bond:** The Bellwether spring and the fragile wetland shallows where river-minnows lay their eggs.
- **Flaw:** Reflexively defends the Templar Order's authority first, admitting institutional error only when presented with undeniable ink or stone.
- **Funny Quirk:** Secretly slips warm honey-cakes to Tolan Harrow when she thinks he doesn't notice she knows he's still scared of wasps.
- **Quiet Grief:** Still keeps an unsent letter addressed to Corvin Dal tucked behind the Year 94 hydrology scroll — *"You broke the shelf, Corvin, and left the rest of us sweeping glass."*
- **Daily Schedule:** 05:00–08:00 dawn vigil at shrine altar; 08:00–16:00 clearing wetland edge; 16:00–21:00 shrine steps; 21:00–05:00 narrow stone cell beside shrine hall.
- **Voice Direction:** Measured, resonant contralto; crisp consonants, zero preachiness — sounds like a master botanist who happens to wear vestments.
- **Playable Scene (Showing Her the Missing Week in the Inspection Log):**
  > **Sister Edda** *(long pause while water drips three times from the shrine lip)*:
  > "...Yes. I deferred it. I told Mara the snow-track was iced over; the uglier truth is my knees hurt and I trusted old stone." *(She meets your eyes squarely.)* "The Order preaches restraint, traveler. It took a stranger with wet boots to remind me how quietly restraint rots into laziness. Tell Warden Harrow I said the archive door is open to you."

---

### 4. Darin Kest — *Quarry Foreman*

- **IDs:** `quarry_foreman` / `tervain_npc_darin_kest` · **Faction:** Marcher Contract (Worker-Loyal) · **Alignment:** Neutral
- **Appearance:** 1.92 m, broad-chested, limestone dust permanently ground into the creases of his knuckles and eyebrows. Canvas work shirt, riveted leather quarry apron, battered flat wool cap, and a balanced iron quarry pick resting over one shoulder.

#### D&D 5e Stat Block (CR 1/2 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Riveted Quarry Apron / Chain Shirt equiv.)* | **26** *(4d8 + 8)* | **30 ft** *(6 hexes)* | **+0** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **16 (+3)** | **10 (+0)** | **15 (+2)** | **11 (+0)** | **12 (+1)** | **12 (+1)** |

- **Skills:** Athletics **+5**, Intimidation **+3**, Investigation **+2**, Perception **+3**
- **Actions:** **Iron Quarry Pick (War Pick):** *Melee Weapon Attack:* **+5 to hit**, reach 5 ft, **1d8 + 3** (avg 7) piercing. **Shoulder Check (Bonus Action after melee hit):** Target must succeed on a **DC 13 Strength save** or be pushed 1 hex (5 ft).

#### Biography, Soul & Voice
- **Backstory:** Darin is nobody's noble lackey — he's a third-generation stonecutter who signed House Vane's Marcher contract because it keeps eight men (including Pell Dunmore and two boys with winter babies) paid in hard silver. When winter frost cracked his cutting line, he kept a short extension working two weeks after his permit expired so he wouldn't have to lay off half the yard before thaw. Water started weeping through the new seam; his crew reported it; nobody from the estate came. Now the mill is blaming him, Oren Halvek is waving a delivery calendar in his face, and his own pride makes him roar louder whenever he feels cornered.
- **Personality Traits:** *(1)* Talks with his chin thrust out, as if every conversation were happening over the noise of stone-chisels. *(2)* Never eats his midday loaf until he checks that every apprentice on the yard has water.
- **Ideal:** *A Crew Eats First.* Fancy charters don't put shoes on stonecutters' children when the sledges stop moving.
- **Bond:** His eight quarry hands — and an unspoken respect for **Ila Rusk**, the only stoneworker who can out-cuss him over a hairline fault.
- **Flaw:** Easily stung by public humiliation — call him a cheat in front of his crew and he shuts every door until you apologize face-to-face.
- **Funny Quirk:** Terrible at poker-faced bluffing; whenever he's hiding bad news, he folds and refolds the exact same stained tally-sheet until it turns into a paper triangle.
- **Quiet Grief:** Still wakes up sweating from the autumn rock-slip that broke Pell's younger brother Caleb's leg — checks every timber prop twice himself ever since.
- **Daily Schedule:** 06:00–18:00 quarry yard; 18:00–21:00 arguing figures outside the quarry office; 21:00–06:00 crew bunks.
- **Voice Direction:** Gruff, booming, grounded working-class bass — bark is twice as fierce as his bite once he realizes you aren't looking down your nose at him.
- **Playable Scene (Accepting the Witnessed Rotation After Reading the Old Ledger):**
  > **Darin Kest** *(squints at the century-old ink, then lets out a short bark of a laugh)*:
  > "Nights for the hammers, days for the mill. Look at that — my grandfather probably cursed this exact schedule forty years ago." *(He spits into the gravel and extends a chalk-white palm.)* "My boys will grumble until their jaws ache about working by lantern-light. Tell Mara if she puts her name on the board in plain sight where everybody can read it, I'll sign right underneath. ...And tell your shiny-coat steward if he docks our lamp-oil, I'll drop a dressed lintel on his favorite desk."

---

### 5. Ila Rusk — *Rimeward Clan Stoneworker*

- **IDs:** `maintenance_worker` / `tervain_npc_ila_rusk` · **Faction:** Rimeward Clans (Clan Greycairn) · **Alignment:** Chaotic Good
- **Appearance:** 1.81 m, quick-moving, twenty-eight, thick wheat-blonde braid tucked inside a warm ochre wool scarf, fur-trimmed slate-grey Rimeward coat dusted with pale lime, leather tool-satchel, and a heavy steel mason's mallet.

#### D&D 5e Stat Block (CR 1/2 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **14** *(Fur-Trimmed Slate Coat / Studded Leather)* | **19** *(3d8 + 6)* | **30 ft** *(6 hexes)* | **+2** | **11** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **14 (+2)** | **14 (+2)** | **14 (+2)** | **13 (+1)** | **13 (+1)** | **12 (+1)** |

- **Skills:** Athletics **+4**, Investigation **+3**, Nature **+3**, Survival **+3** · **Tools:** Mason's Tools **+5**
- **Actions:** **Steel Mason's Mallet (Light Hammer/Mace):** *Melee Weapon Attack:* **+4 to hit**, reach 5 ft, **1d6 + 2** (avg 5) bludgeoning (double damage vs. stone/brittle objects).

#### Biography, Soul & Voice
- **Backstory:** Niece of formidable **Speaker Astrid Greycairn**, Ila walked south out of the Rimeward passes two seasons ago partly to earn coin for her clan's winter grain and mostly to prove to her noisy uncles that she could read wet masonry better than any lowland master. When she spotted fresh stress fractures beside Bellwether's sluice, nobody listened because she had snow-clan mud on her boots — and then an angry bull **Thornback Boar** pinned her on the Cut ledge from dawn onward. She is your living bridge from Act I straight into the heart of Rimeward Heights in Act II.
- **Personality Traits:** *(1)* Reads cracked rock like gossip — can tell a flood-shift from a pick-crack at ten paces. *(2)* Laughs brightest right after almost getting killed, purely to keep her knees from shaking.
- **Ideal:** *Don't Hunt a Villain When the Beam Is Rotten.* Look for who will keep the pieces standing next spring.
- **Bond:** Clan Greycairn — especially Aunt Astrid, even though they argue every Cairn-Kindling over whether lowland cider counts as a real drink.
- **Flaw:** Expects lowland officials to brush off a northern accent, so she delivers accurate warnings with twice as much sarcasm as strictly helpful.
- **Funny Quirk:** When you free her from the Cut, she stands staring solemnly at her own boots: *"Give me a moment — my legs have forgotten how to be legs."*
- **Quiet Grief:** Missed her younger brother's coming-of-age hearth-feast last winter because the passes froze early; keeps his carved pine whistle strung beneath her ochre scarf.
- **Daily Schedule:** Stranded on Cut ledge until rescued; afterward sits resting at Rillford's inn bench before travelling home to **Greycairn Hold** in Act II.
- **Voice Direction:** Bright, wry, crisp northern burr, warm grin audible even when exasperated.
- **Playable Scene (At Rillford Inn, Asked "Who Did This?"):**
  > **Ila Rusk** *(cradling a mug of hot broth with both hands)*:
  > "Nobody. That's the part that ought to scare you, traveler. A late flood on a sluice nobody inspected, a village side-gate nobody witnessed, a quarry cut nobody renewed. Every one of them small enough to sleep through — put all three together and the whole mill goes quiet. Lowlanders love hunting a hooded traitor in the bushes. Up north, we just fix the joint before the roof drops on our soup."

---

### 6. Joss Merrin — *Waystation Trader & Caravan Master*

- **IDs:** `caravan_master` / `tervain_npc_joss_merrin` · **Faction:** Hearth League / Independent Three-Region Trader · **Alignment:** Neutral Good
- **Appearance:** 1.93 m, comfortably broad, weathered laugh lines, wide-brimmed wool hat sporting a slightly bent jay feather, overflowing trade pack clinking with Saltward brassware and Rimeward wool bolts, and a warm brass trade-lantern.

#### D&D 5e Stat Block (CR 1/2 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Road-Worn Leather Coat)* | **16** *(3d8 + 3)* | **30 ft** *(6 hexes)* | **+2** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **14 (+2)** | **13 (+1)** | **13 (+1)** | **13 (+1)** | **15 (+2)** |

- **Skills:** Deception **+4**, Insight **+3**, Perception **+3**, Persuasion **+4**, Survival **+3**
- **Actions:** **Weighted Trade-Lantern Club:** *Melee Weapon Attack:* **+3 to hit**, **1d6 + 1** bludgeoning. **Wagon Crossbow (Light Crossbow):** *Ranged Weapon Attack:* **+4 to hit**, range 80/320 ft, **1d8 + 2** piercing.

#### Biography, Soul & Voice
- **Backstory:** Joss has driven two mules and one creaky wagon between Rimeward snows and Saltward salt pans for twenty-two years — which means he knows the price of oats in six towns, the names of four corrupt bridge-collectors, and exactly which tavern pies will give you dreams about your ex-wife. He's the first friendly soul you meet at the Overlook above Rillford, and he pops up again in **Alderford** and **Redstep Crossing** in Saltward, carrying news of whatever you did in Bellwether Vale.
- **Personality Traits:** *(1)* Quotes fair prices with mock outrage whenever anyone tries to haggle badly. *(2)* Keeps a tin of four emergency copper coins nailed inside his wagon seat for broke travelers willing to pull honest weight.
- **Ideal:** *Keep the Wheels Turning.* Trade only works when both people walk away planning to meet again next summer.
- **Bond:** His two stubborn caravan mules, **Turnip** and **Tax-Collector** (*"One pulls hard, the other bites anybody wearing a clean doublet"*).
- **Flaw:** Cannot walk past a dice table in Redstep Crossing without losing at least six silver and swearing the cup is weighted.
- **Funny Quirk:** Insists nobody in history has ever walked up from the Grey Strand on foot, and tells every tavern between Rillford and Qas-Well a slightly taller version of how you wandered out of the pines wearing seaweed.
- **Quiet Grief:** Lost his wife **Mera** to a bad winter fever on the Salt Causeway seven years ago; still hangs her brass trade-lantern on the left wagon-hook so the seat never looks wholly empty at dusk.
- **Voice Direction:** Warm, jovial, lightly theatrical merchant tenor; quick comedic timing that suddenly drops into quiet, shrewd kindness when things get real.

---

### 7. Oren Halvek — *Marcher Estate Steward*

- **IDs:** `estate_steward` / `tervain_npc_oren_halvek` · **Faction:** Marcher Houses (House Vane) · **Alignment:** Lawful Neutral (Secretly Good)
- **Appearance:** 1.97 m, rail-thin, carefully brushed greying hair under a plumed cap, gold-braided plum doublet (whose left cuff is secretly hemmed two inches shorter than the right!), carrying a spotless brass staff of office and a locked account ledger.

#### D&D 5e Stat Block (CR 1/4 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **11** *(Quilted Plum Doublet / Padded)* | **9** *(2d8)* | **30 ft** *(6 hexes)* | **+0** | **12** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **9 (-1)** | **11 (+0)** | **10 (+0)** | **15 (+2)** | **14 (+2)** | **13 (+1)** |

- **Skills:** Deception **+3**, History **+4**, Insight **+4**, Investigation **+4**, Persuasion **+3**
- **Actions:** **Brass Staff of Office:** *Melee Weapon Attack:* **+1 to hit**, **1d6 - 1** (min 1) bludgeoning. *(Non-combatant by nature: immediately raises both hands and yields if threatened or struck.)*

#### Biography, Soul & Voice
- **Backstory:** At first glance, Oren looks like the exact clipped, condescending noble bureaucrat you love to hate — declaring *"the contract stands"* and *"the repair reserve is sufficient"* while staring down his nose at muddy stonecutters. Look closer (`SQ-3: The Empty Tin`), and the whole truth breaks your heart: **House Vane gutted the repair reserve during the winter levy**, refused to pay injury wages to Pell Dunmore's crushed-leg brother Caleb, and threatened to hand Bellwether's quarry over to Marshal Thorne's armed levies if Oren misses one stone shipment. Oren has been quietly pawning his own silver buttons and snipping plum cloth from his own cuff to pay Sister Edda for Caleb's willow-salve — terrified that if Darin finds out, the proud foreman will refuse the charity.
- **Personality Traits:** *(1)* Straightens his collar and ledger corners whenever he's about to tell an exhausting official lie. *(2)* Never raises his voice; lowers it half an octave instead.
- **Ideal:** *Hold the Paper Line So the Wolves Stay Out.* A dull clerk's tidy report can keep forty armed soldiers out of a peaceful valley for one more season.
- **Bond:** A quiet, unacknowledged promise to Caleb Dunmore's mother that her boy will walk straight again.
- **Flaw:** Too proud and too terrified of Marshal Thorne to simply tell Mara and Darin the truth until backed into a corner.
- **Funny Quirk:** Keeps a secret tin of burnt ginger snaps locked inside the "Emergency Levies" strongbox because it's the only place quarry mice can't chew into.
- **Quiet Grief:** Spent twenty years believing good accounting could make a selfish lord behave decently — and just realized at fifty-one that he wasted his youth polishing a cracked pot.
- **Voice Direction:** Crisp, dry, slightly nasal clerkly precision — cracks subtly into tired, genuine humanity when he drops the estate mask.

---

### 8. Sel Anrit — *Ash Witness Recorder*

- **IDs:** `ash_recorder` / `tervain_npc_sel_anrit` · **Faction:** Ash Witnesses (Recorder tendency) · **Alignment:** True Neutral
- **Appearance:** 1.82 m, narrow-shouldered, ink-blackened fingertips, layered charcoal cloak damp at the hem from sitting beside river fords, round amber spectacles perched crookedly over watchful dark eyes, carrying a thick waterproof archive codex and iron-shod witness rod.

#### D&D 5e Stat Block (CR 1/4 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **12** *(Layered Charcoal Travel Cloak)* | **13** *(3d8)* | **30 ft** *(6 hexes)* | **+1** | **14** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **10 (+0)** | **13 (+1)** | **11 (+0)** | **16 (+3)** | **14 (+2)** | **11 (+0)** |

- **Skills:** History **+5**, Insight **+4**, Investigation **+5**, Perception **+4**, Stealth **+3**
- **Actions:** **Iron-Shod Witness Rod (Quarterstaff):** *Melee Weapon Attack:* **+2 to hit**, **1d6** bludgeoning.

#### Biography, Soul & Voice
- **Backstory:** Former junior archivist at Vespergate who copied casualty tallies during the Year 169 drought until she noticed that every "isolated accident" — a broken culvert, a burned granary road, a collapsed timber bridge — happened in the exact same villages whose complaints had been filed in a locked cellar drawer. She walked out of Vespergate and joined the **Ash Witnesses** as a **Recorder**, convinced that the Accord's institutions are quietly rotting from the roots up. She isn't a fanatic — when violent Absolutists steal her notebooks to justify torching Rillford's bridge (`SQ-5`), she's horrified and asks for your help.
- **Personality Traits:** *(1)* Dries wet ink pages over a camp tin while asking devastatingly blunt questions without looking up. *(2)* Keeps every contradicted testimony on facing pages so nobody can claim *"we didn't know."*
- **Ideal:** *Remember Honestly.* Even if a valley falls, someone should write down who tried to save it and who walked away.
- **Bond:** Her waterproof leather field-codex — seven years of ordinary people's ignored warnings.
- **Flaw:** Confuses spotting a real pattern of decay with proof that repair is hopeless; genuinely startled when kindness works.
- **Funny Quirk:** Terrible at remembering to eat; Hesper Lowe routinely ambushes her at the Ford camp and shoves a warm barley bun straight into her coat pocket while she's mid-sentence.
- **Quiet Grief:** Still carries the scorched wax seal of her home hamlet north of Millhaven — three lines in an estate ledger listed it simply as *"abandoned, timber salvaged."*
- **Voice Direction:** Soft, clipped, intensely lucid; sounds like a weary investigative journalist who secretly wishes someone would prove her predictions wrong.

---

### 9. Tolan Harrow — *Templar Shrine Warden & Combat Trainer*

- **IDs:** `shrine_warden` · **Faction:** Templars (Hegemony — Practical Warden) · **Alignment:** Lawful Good
- **Appearance:** 1.88 m, broad-shouldered veteran in his late forties, dark weathered Templar coat over a scarred chain shirt, oak heater shield leaning within arm's reach, grey stubble, iron archive ring jingling softly on his belt.

#### D&D 5e Stat Block (CR 1 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **16** *(Chain Shirt + Oak Shield)* | **32** *(5d8 + 10)* | **30 ft** *(6 hexes)* | **+1** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **16 (+3)** | **12 (+1)** | **15 (+2)** | **10 (+0)** | **13 (+1)** | **11 (+0)** |

- **Skills:** Athletics **+5**, Insight **+3**, Intimidation **+2**, Perception **+3**
- **Actions:** **Multiattack:** Makes two arming-sword attacks. **Templar Arming Sword:** *Melee Weapon Attack:* **+5 to hit**, **1d8 + 3** (avg 7) slashing.
- **Reaction — Steady Guard:** When hit by a melee attack he can see, Tolan braces his feet and reduces the damage by `1d6 + 2`. *(Trains the player in **Steady Guard** for 10 coin — or free if you've already survived a dangerous fight!)*

#### Biography, Soul & Voice
- **Backstory:** Grew up a scrappy farm-kid right outside Rillford — Sister Edda caught him stealing orchard apples thirty years ago, made him sweep the shrine courtyard for a month, and accidentally gave him a vocation. Tolan isn't a theologian; he leaves the scrolls to Edda and focuses on sweeping birch roots, keeping the archive lock oiled, and teaching clumsy travelers not to flinch when a boar charges. If Edda trusts you slowly, Tolan trusts *conduct* — he'll even quietly slip you his archive key on your word if he sees you genuinely trying to save the sluice.
- **Personality Traits:** *(1)* Judges fighters by their footwork before their boasts. *(2)* Sweeps wet stone with the exact same methodical rhythm he uses to drill sword-guards.
- **Ideal:** *Stand Still When It Hurts.* Good guard-work isn't about looking heroic; it's about staying upright long enough to pull your neighbor out of the mud.
- **Bond:** Sister Edda (the closest thing to a mother he ever had) and the quiet courtyard of Bellwether Shrine.
- **Flaw:** Loyal enough to bend Edda's archive rules behind her back to protect her from her own pride.
- **Funny Quirk:** Unflinching in front of a charging Thornback Boar — visibly jumps three feet sideways if a yellowjacket lands on his sleeve.
- **Quiet Grief:** If Sister Edda dies, Tolan steps quietly onto the noticeboard steps as shrine caretaker: *"It will not carry the weight hers did. But I'll keep the threshold swept."*
- **Voice Direction:** Steady, grounded, laconic sergeant's warmth; talks like a good carpentry teacher.

---

### 10. Bess Corran — *Rillford Communal Mill Hand*

- **IDs:** `mill_hand` · **Faction:** Hearth League · **Alignment:** Neutral Good
- **Appearance:** Stocky, strong-forearmed woman in her early thirties, chestnut hair perpetually powdered with old oat-dust, canvas apron patched at the knees, watching the silent overshot wheel like a sailor waiting on dead wind.

#### D&D 5e Stat Block (CR 1/8 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **10** *(Canvas Apron)* | **11** *(2d8 + 2)* | **30 ft** *(6 hexes)* | **+0** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **14 (+2)** | **11 (+0)** | **13 (+1)** | **10 (+0)** | **12 (+1)** | **11 (+0)** |

- **Skills:** Athletics **+4**, Perception **+3**
- **Actions:** **Mill-Pry Bar (Club):** *Melee Weapon Attack:* **+4 to hit**, **1d6 + 2** bludgeoning.

#### Soul, Story & Voice
- **Backstory & Soul:** Bess can shoulder a hundred-pound grain sack up a narrow mill ladder without spilling a teaspoon, and she hates silence — when the mill wheel turns, the floorboards hum under her boots and she knows Rillford is eating. When the channel goes dry, she still stands by the mill door every morning at seven *"so the reeve sees somebody is minding it."* She's the aunt of **the miller's boy** stranded across the flooded Reed Crossing — which is why she practically crushes your ribs in a flour-cloud hug when the flood bell rings.
- **Personality / Ideal / Bond / Flaw:** Blunt, fiercely reliable (*Ideal:* Honest weight on the millstone; *Bond:* Her nephew and Rillford's communal wheel; *Flaw:* Holds a three-week grudge against anybody who tracks quarry grit onto her swept mill-sill).
- **Funny & Sad:** Threatens to throw lazy drivers into the tail-race (*"Walk faster or I'll grind your boots!"*), yet if Rillford wins priority and Darin's quarry crew goes unpaid, she quietly splits her own afternoon grain-sweepings with Pell Dunmore behind the shed.

---

### 11. Pell Dunmore — *Quarry Hand & Caretaker Witness*

- **IDs:** `quarry_hand` · **Faction:** Marcher Contract Crew · **Alignment:** Neutral Good
- **Appearance:** Wiry twenty-five-year-old covered in pale limestone dust from cap-brim to boot-laces, knotted forearms, tired hazel eyes, carrying a wooden water-flask that's been half-empty since Tuesday.

#### D&D 5e Stat Block (CR 1/8 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **11** *(Leather Quarry Vest)* | **13** *(2d8 + 4)* | **30 ft** *(6 hexes)* | **+0** | **10** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **15 (+2)** | **11 (+0)** | **14 (+2)** | **10 (+0)** | **11 (+0)** | **10 (+0)** |

- **Skills:** Athletics **+4**, Survival **+2**
- **Actions:** **Splitting Hammer:** *Melee Weapon Attack:* **+4 to hit**, **1d6 + 2** bludgeoning.

#### Soul, Story & Voice
- **Backstory & Soul:** Pell came to Bellwether's quarry with his younger brother **Caleb** to earn enough silver to buy back their parents' flooded creek-acre. Last autumn a wet limestone shelf gave way and shattered Caleb's shin; Pell stayed on Darin's crew solely to keep paying for Caleb's board and willow-salve. Under the **Witnessed Rotation**, Pell draws the brutal 19:00–06:00 night shift — *"Night crew. My eyes are a bag of sand. But they pay us, and the board says it is fair, so I say nothing."*
- **Personality / Ideal / Bond / Flaw:** Quietly enduring, deadpan gallows humor (*Ideal:* Pay your brother's keep with your own back; *Bond:* Caleb Dunmore; *Flaw:* Bottled resentment — if the quarry shuts down, he'll swallow his pride and walk to Rillford's well with his hat in his hand rather than let Caleb starve).
- **Funny & Sad:** Teaches you his night-shift trick for staying awake (*"Chew dried pine-resin and sing songs your mother hated"*); if Foreman Kest dies, Pell quietly steps forward to sign the quarry's witness mark in shaky block letters.

---

### 12. Hesper Lowe — *Rillford Village Baker & Caretaker Reeve*

- **IDs:** `village_baker` · **Faction:** Hearth League · **Alignment:** Neutral Good
- **Appearance:** Warm, sturdy woman in her late forties with flour permanently dusting her collarbones, rolled sleeves revealing old oven-burn scars along both forearms, bright sharp eyes that miss nothing on the village square.

#### D&D 5e Stat Block (CR 1/8 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **10** *(Flour-Dusted Wool & Apron)* | **13** *(2d8 + 4)* | **30 ft** *(6 hexes)* | **+0** | **12** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **11 (+0)** | **14 (+2)** | **11 (+0)** | **14 (+2)** | **14 (+2)** |

- **Skills:** Insight **+4**, Medicine **+4**, Persuasion **+4**
- **Actions:** **Oak Oven-Peel (Quarterstaff):** *Melee Weapon Attack:* **+3 to hit**, **1d6 + 1** bludgeoning.

#### Soul, Story & Voice
- **Backstory & Soul:** Hesper wakes at five every morning to fire her stone oven, feeding her own bustling household of eight (four kids, two orphaned nieces, her half-deaf father-in-law, and a stray ginger cat named **Cinder-Loaf**) before the first copper crosses her sill. She is Rillford's unofficial conscience: even when the village wins water priority over the quarry, she tells you flatly, *"The quarry crew can come to my door and ask; I will not turn them away."*
- **Personality / Ideal / Bond / Flaw:** Fiercely hospitable, zero patience for pompous speeches (*Ideal:* Nobody sleeps hungry in a village with a warm oven; *Bond:* Her eight mouths — and every neighbor on the lane; *Flaw:* Feeds people so aggressively during crises that shy travelers leave carrying three loaves they don't know how to pack).
- **Funny & Sad:** When Vex Kalloway's bungling highwaymen steal her rye flour and ruin half of it trying to bake on a river rock (`SQ-2`), Hesper is more offended by their baking technique than the theft (*"No starter? On bare schist? Animals!"*). If Mara dies, Hesper wipes flour off her palms and quietly takes over the noticeboard.

---

### 13. Rowan Vale — *Deepwood Hunter & Provisioner*

- **IDs:** `trail_hunter` · **Faction:** Hearth League (Woodland Provisioner) · **Alignment:** Neutral Good
- **Appearance:** 1.86 m, quiet woodland tracker in his mid-thirties, moss-dark cloak hemmed with pine needles, carved yew bow leaning beside his drying hides, calm watchful eyes.

#### D&D 5e Stat Block (CR 1/2 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **14** *(Weathered Forest Leather)* | **22** *(4d8 + 4)* | **30 ft** *(6 hexes)* | **+3** | **14** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **12 (+1)** | **16 (+3)** | **13 (+1)** | **11 (+0)** | **15 (+2)** | **10 (+0)** |

- **Skills:** Nature **+2**, Perception **+4**, Stealth **+5**, Survival **+4**
- **Actions:** **Hunting Longbow:** *Ranged Weapon Attack:* **+5 to hit**, range 150/600 ft, **1d8 + 3** (avg 7) piercing. **Skinning Knife (Dagger):** *Melee Weapon Attack:* **+5 to hit**, **1d4 + 3** piercing.

#### Soul, Story & Voice
- **Backstory & Soul:** Rowan keeps a roadside lean-to between the Grey Strand and Rillford, curing venison parcels for the village's winter pots and leaving a spare bow, knife, and arrows out for travelers willing to hunt clean. He refuses to shoot inside a hundred paces of the road, spares does with fawns, and greets newcomers with dry, sparing respect as they earn his hunter ranks (*Novice → Tracker → Hunter → Master Hunter*).
- **Personality / Ideal / Bond / Flaw:** Quiet, unsentimental warmth (*Ideal:* Clean shot, clean harvest, waste nothing; *Bond:* The Deepwood's balance and Rillford's winter stew-pots; *Flaw:* Prefers pine silence to village council meetings — has not set foot inside Rillford's tavern in four years, even though Mara invites him every solstice).
- **Funny & Sad:** Teases clumsy newcomers whose first arrow sticks six feet high in a birch trunk (*"Fine work — that birch has been threatening travelers for years"*). Privately still mourns the hunting hound he buried under the coastal firs two winters back.

---

## PART II · Under-Spring Grotto Companions (`v0.3` Grotto Pack)

---

### 14. Pebble & Drift — *The Twin Spring Spirits*

- **Model ID:** `tervain_spring_spirit_pair` · **Faction:** Living Presences of the Catchment · **Alignment:** Chaotic Good
- **Appearance:** Two knee-high, luminous alabaster-white teardrop spirits — **Pebble** (curious, perpetually sitting cross-legged inspecting shiny objects) and **Drift** (bold, standing and waving both stubby arms to flag travelers down safe mushroom stepping-stones). Smell faintly of cool rain on warm limestone.

#### D&D 5e Stat Block (CR 1/2 each · Tiny Fey · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **13** *(Dexterity)* | **14** *(4d4 + 4)* | **20 ft** *(Fly 30 ft hover, Swim 40 ft)* | **+3** | **14** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **4 (-3)** | **16 (+3)** | **12 (+1)** | **11 (+0)** | **15 (+2)** | **14 (+2)** |

- **Skills:** Perception **+4**, Sleight of Hand **+5**, Stealth **+5**
- **Traits:** **Chime-Speech** (no spoken words — communicates via crisp bell-like water droplets, head tilts, and pantomime); **Luminous Glow** (sheds 15 ft cyan dim light; can wink out completely when hiding from loud people); **Water-Slip** (cannot be grappled while touching water).
- **Actions:** **Splash-Baffle:** *Ranged Spell Attack:* **+4 to hit**, range 20 ft, splashes harmless luminous spring-water onto an enemy's eyes (`DC 12 DEX save` or blinded until the end of their next turn — purely playful/defensive).

#### Soul, Story & Voice
- **Backstory & Soul:** Pebble and Drift are older than Rillford's stone steps — small, playful catchment presences born where generations of villagers knelt to wash hands, drop wish-pebbles, and thank the spring after dry summers. They have **zero** concept of property law and **enormous** opinions about shiny brass buttons, whistles, and open torches (which they hate because flame scorches the cavern gills).
- **Funny & Sad:**
  - *Funny:* If you fall asleep near the Under-Spring pier, Pebble will carefully replace your belt buckle with three neatly arranged wet river snails and beam proudly when you wake up.
  - *Sad:* When quarry silt choked the upper catchment, Pebble and Drift sat side-by-side tapping gently against the underside of Bellwether Shrine's basin, wondering why nobody above came down to say hello anymore.

---

### 15. Opal-Back — *The Wellspring Axolotl*

- **Model ID:** `tervain_wellspring_axolotl` · **Faction:** Living Guardian of the Mirror Pool · **Alignment:** Neutral Good
- **Appearance:** 4.5 m long, serene subterranean amphibian guardian glowing softly in cerulean-and-amethyst facets, six branching bioluminescent pink-violet gill fronds fanning gently in the mirror-black pool, warm amber lantern eyes that blink one slow second apart.

#### D&D 5e Stat Block (CR 3 · Large Beast/Celestial Presence · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **14** *(Luminous Scale-Hide)* | **76** *(8d10 + 32)* | **20 ft** *(4 hexes; Swim 40 ft / 8 hexes)* | **+1** | **15** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **16 (+3)** | **12 (+1)** | **18 (+4)** | **10 (+0)** | **16 (+3)** | **14 (+2)** |

- **Skills:** Insight **+5**, Nature **+2**, Perception **+5**
- **Traits:** **Amphibious**; **Wellspring Regeneration** (regains 10 HP at the start of its turn while submerged in clean spring water); **Gentle Giant** (never attacks first — only intervenes to shield Pebble & Drift, extinguish cavern fires, or defend the Mirror Pool during Act III's *Still Water* climax).
- **Actions:**
  - **Tail Sweep:** *Melee Weapon Attack:* **+5 to hit**, reach 10 ft (2 hexes), **2d6 + 3** (avg 10) bludgeoning + **DC 13 STR save** or pushed 2 hexes and knocked prone.
  - **Soothing Ripple (Recharge 5–6):** Fans its luminous gill fronds, sending a concentric cyan ripple across the water — all non-hostile creatures within 15 ft (3 hexes) regain **2d8 + 3** (avg 12) HP and end the Frightened or Poisoned condition.

#### Soul, Story & Voice
- **Backstory & Soul:** Mentioned only in whispers in Year 0 hydrology margins as *"the Listener beneath the Bell,"* Opal-Back remembers the taste of rain from three centuries ago. It is calm, curious, and deeply fond of low humming songs and honeycap mushrooms — nudging your lantern skiff gently with its snout toward sunken Accord stones like an oversized, radiant river-dog.

---

## PART III · The Five Regional Leaders (Gothic 3 Campaign Anchors)

---

### 16. Arch-Keeper Corvin Dal — *The Man Who Broke the Ledger*

- **Role:** Act II Compass Target & *Still Water* Ending Catalyst · **Location:** The Frost-Glass Spire (Rimeward Heights) · **Faction:** Former Templar Senior Waykeeper (Exiled) · **Alignment:** Chaotic Good
- **Appearance:** Early sixties, wind-tangled silver beard, crooked spectacles mended with copper wire, patched wool cardigan pulled over a faded Templar teal tunic, holding either a wooden tea-ladle or a notched ash-and-copper crook. Permanent ink-stains under his nails; smells of pine-needle tea and mountain-goat wool.

#### D&D 5e Stat Block (CR 5 · Proficiency Bonus +3)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **14** *(Catchment-Warded Mantle)* | **65** *(10d8 + 20)* | **30 ft** *(6 hexes)* | **+1** | **14** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **10 (+0)** | **12 (+1)** | **14 (+2)** | **16 (+3)** | **18 (+4)** | **15 (+2)** |

- **Saving Throws:** Intelligence **+6**, Wisdom **+7**, Charisma **+5**
- **Skills:** Arcana **+6**, History **+6**, Insight **+7**, Medicine **+7**, Persuasion **+5**, Religion **+6**
- **Spellcasting (Level 9 Scholar-Cleric · WIS +4 · Spell Attack +7 · Save DC 15):**
  - *Cantrips:* `Sacred Flame` (`2d8`), `Guidance`, `Mending`
  - *1st (4):* `Bless`, `Create or Destroy Water`, `Cure Wounds`, `Sanctuary` · *2nd (3):* `Calm Emotions`, `Hold Person`, `Lesser Restoration` · *3rd (3):* `Dispel Magic`, `Protection from Energy`, `Sleet Storm` · *4th (3):* `Control Water`, `Freedom of Movement` · *5th (1):* `Mass Cure Wounds`
- **Actions:** **Ash-and-Copper Crook:** *Melee Weapon Attack:* **+3 to hit**, **1d6** bludgeoning + **1d8** radiant damage.

#### Biography, Soul & Voice
- **Backstory:** For thirty years Corvin Dal was the finest arbitrator the Hegemony Templars produced — witty, relentless, beloved by village reeves, mildly feared by crooked stewards. Then came the **Drought of Year 169**. Corvin watched Marcher stewards wave sealed Year 0 emergency clauses stamped by his own Custodian superiors to confiscate seed-grain from starving valleys — legally, cleanly, backed by oath-wards no ordinary farmer could break. In one rainy midnight he pried the **Five Witness Seals** out of Vespergate's cellar, split the central Binding Ledger with a masonry chisel, hid four Seals across the continent, and fled north to the Frost-Glass Spire. He hates that his rebellion woke the Barrow dead and handed Marshal Thorne an excuse — and he hates even more that he talked *you* onto his doomed coastal skiff just so he wouldn't have to sail alone.
- **Personality / Ideal / Bond / Flaw:** Sharp, affectionate, self-deprecating; yells at his three goats (*Bramble*, *Charter*, and *Silt*) while brewing terrible tea (*Ideal:* No living generation should wear a dead king's leash; *Bond:* You — the friend whose name the reef stole because he was afraid to sail alone; *Flaw:* Acts alone first and lets everybody else sweep up the broken glass).
- **Voice Direction:** Warm, wry, lived-in scholarly tenor with sudden quiet gravity — sounds like a brilliant favorite professor who's slightly ashamed you saw how messy his cabin is.

---

### 17. Marshal Veylan Thorne — *Commander of the Marcher Emergency Mandate*

- **Role:** Antagonist / Possible Patron (*The Iron Charter* Ending) · **Location:** Vespergate (visits Alderford & Bramblekeep) · **Faction:** Marcher Coalition · **Alignment:** Lawful Neutral
- **Appearance:** 1.91 m, fifty-two, neat iron-grey hair cropped close beneath a scarred brow, impeccably maintained dull-steel Marcher plate draped with one rain-dark plum mantle, leather map-case bolted to his saddle, hands steady as a carpenter's square.

#### D&D 5e Stat Block (CR 5 · Proficiency Bonus +3)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **18** *(Marcher Plate Armor)* | **75** *(10d8 + 30)* | **30 ft** *(6 hexes)* | **+1** | **12** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **18 (+4)** | **12 (+1)** | **16 (+3)** | **14 (+2)** | **14 (+2)** | **15 (+2)** |

- **Saving Throws:** Strength **+7**, Constitution **+6**, Wisdom **+5**
- **Skills:** Athletics **+7**, History **+5**, Insight **+5**, Intimidation **+5**, Persuasion **+5**
- **Actions:** **Multiattack:** Two sword strikes. **Masterwork Marcher Longsword:** *Melee Weapon Attack:* **+7 to hit**, **1d8 + 4** (avg 8) slashing (**1d10 + 4** two-handed). **Tactical Command (Recharge 5–6):** Up to 2 allies within 30 ft move 2 hexes and make one weapon attack as a reaction. **Reaction — Parry:** Adds **+3** to AC against one melee attack he can see.

#### Biography, Soul & Voice
- **Backstory:** Veylan Thorne is dangerous precisely because **he is not cruel, not greedy, and not stupid**. During the Year 169 drought, he watched his own birth-village of Briar-Dip starve to death over three weeks while two neighboring town councils, a Marcher baron, and a Templar Custodian exchanged polite sealed letters arguing over who owned a choked spillway. When the winter floods of Year 174 broke the Basin roads, Thorne marched straight into Vespergate, locked the bickering lords in a room until they signed an Emergency Mandate, rebuilt four bridges in six weeks, and hanged six highwaymen by sunrise. He genuinely believes unguided local liberty is a luxury people only praise until winter hits.
- **Personality / Ideal / Bond / Flaw:** Controlled, lucid, respects competence even in enemies (*Ideal:* A dry road and a full winter granary outweigh ten eloquent speeches; *Bond:* His dead sister's grave at Briar-Dip — he still visits it alone every November; *Flaw:* Cannot tell the difference anymore between securing a crossing and owning the people who cross it).
- **Funny & Sad:**
  - *Funny:* Detests sycophantic noble courtiers; once promoted a blunt corporal to quartermaster purely because the corporal told him his stew tasted like boiled boot-lace.
  - *Sad:* If you subdue him during *The Open Ledger* instead of killing him, he looks up at the Hearth League banners rising over Vespergate and says quietly: *"Keep the east sluice cleared before November, traveler. If it silts up, Millhaven floods. Don't make me right."*
- **Voice Direction:** Calm, measured, dryly formidable baritone — never shouts, never gloats; makes you pause and think *"damn it, he has a point."*

---

### 18. Speaker Astrid Greycairn — *Elder of Clan Greycairn, Rimeward Heights*

- **Role:** Rimeward Headwaters Leader & Ila Rusk's Aunt · **Location:** Greycairn Hold · **Faction:** Rimeward Clans · **Alignment:** Chaotic Good
- **Appearance:** 1.85 m, sixty-four, thick braids white as birch-ash pinned with forged bog-iron clasps, fur-lined slate breastplate over heavy homespun wool, laughing crow's-feet around steel-blue eyes, resting one hand comfortably on a notched Rime-iron battleaxe.

#### D&D 5e Stat Block (CR 4 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **15** *(Fur-Lined Rimeward Breastplate)* | **67** *(9d8 + 27)* | **30 ft** *(6 hexes)* | **+1** | **12** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **18 (+4)** | **12 (+1)** | **16 (+3)** | **12 (+1)** | **15 (+2)** | **16 (+3)** |

- **Saving Throws:** Strength **+6**, Constitution **+5**, Wisdom **+4**
- **Skills:** Athletics **+6**, History **+3**, Insight **+4**, Intimidation **+5**, Persuasion **+5**, Survival **+4**
- **Actions:** **Multiattack:** Two battleaxe strikes. **Rime-Iron Battleaxe:** *Melee Weapon Attack:* **+6 to hit**, **1d8 + 4** (avg 8) slashing (**1d10 + 4** two-handed). **Cairn-Voice (1/short rest):** Allies within 30 ft gain **1d8 + 3** temporary HP and Advantage on saving throws against Frightened for 1 minute.

#### Biography, Soul & Voice
- **Backstory:** Astrid has held Greycairn's assembly hearth through three bad winters, two Marcher boundary disputes, and seven stubborn sons-in-law. She speaks with the roar of a warm chimney-draft, pours hot spiced mutton-broth before she asks your politics, and will happily threaten to throw a Hegemony envoy out into a snowbank if he tracks mud on her threshold without wiping his boots. Beneath the thunderous laughter is a shrewd strategist who knows the Clans cannot eat iron ore if Alder Basin's grain wagons stop climbing the passes.
- **Personality / Ideal / Bond / Flaw:** Loud, generous, sharp-eyed (*Ideal:* Our meltwater feeds your mills — pay us with honest grain and equal voices, never decrees; *Bond:* Her clansfolk and her stubborn niece Ila; *Flaw:* Slow to accept newcomers who haven't survived at least one Rimeward winter).
- **Playable Dialogue Sample (Meeting You After You Saved Ila):**
  > **Speaker Astrid** *(claps both hands on your shoulders and beams like a forge-fire)*:
  > "So! You're the lowland weed who dragged my niece off a quarry shelf! Sit down, shut the draft-door, drink this before it freezes! — Wait, you only brought *one* coat up Windrow Pass? Gods above, how do you Basin folk survive October without dying of sheer politeness?"

---

### 19. Channel-Judge Nadir ibn-Qas — *Senior Arbitrator of the Salt Concord*

- **Role:** Saltward Oasis Federation Leader · **Location:** Qas-Well (Saltward Expanse) · **Faction:** Salt Concord · **Alignment:** Lawful Neutral
- **Appearance:** 1.80 m, fifty-eight, neatly trimmed silver beard, indigo-and-ochre desert silk robes hiding a finely woven mail shirt beneath, brass caliper-dagger tucked inside a crimson sash, calm dark eyes that calculate water-volumes and human motives in the same glance.

#### D&D 5e Stat Block (CR 3 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **14** *(Concealed Mail Shirt + DEX)* | **38** *(7d8 + 7)* | **30 ft** *(6 hexes)* | **+2** | **13** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **10 (+0)** | **14 (+2)** | **12 (+1)** | **17 (+3)** | **16 (+3)** | **16 (+3)** |

- **Saving Throws:** Intelligence **+5**, Wisdom **+5**, Charisma **+5**
- **Skills:** Deception **+5**, History **+5**, Insight **+7** *(Expertise)*, Investigation **+7** *(Expertise)*, Persuasion **+5**
- **Actions:** **Brass Caliper-Dagger:** *Melee or Thrown Weapon Attack:* **+4 to hit**, **1d4 + 2** piercing. **Well-Court Writ (1/turn):** Calls out a structural or tactical opening — one ally within 30 ft gains Advantage on their next attack roll or skill check against a target Nadir can see.

#### Biography, Soul & Voice
- **Backstory:** In the desert, a sloppy judge costs lives by afternoon. Nadir rose from a cistern-mason's apprentice to Senior Arbitrator of **Qas-Well** by mastering every drop of hydraulic engineering and every comma of Salt Concord treaty-law. He offers every visitor — friend, rebel, or Marcher envoy — three cool cups of cardamom-mint water before opening his docket, and he takes dark, exquisite pleasure in catching wealthy merchants cheating the public well-clocks.
- **Personality / Ideal / Bond / Flaw:** Razor-dry wit, unhurried hospitality, mercilessly precise (*Ideal:* Law is an aqueduct — keep its joints tight and everybody drinks; let one rich man crack it and the oasis turns to salt; *Bond:* The tiered cisterns of Qas-Well and the original Year 0 Accord carved in Old Marah; *Flaw:* Treats emotional appeals with cool amusement until you put physical proof on his marble bench).
- **Playable Dialogue Sample (Upon Handing Him the Rigged Caliper-File in `MQ-S2`):**
  > **Judge Nadir** *(turns the brass file once in the sunlight; a tiny, terrifyingly pleased smile touches his beard)*:
  > "Three cups of water for hospitality, traveler. A fourth cup for bringing me a Guild-stamped file with fresh bronze shavings still on the teeth. Oh, Master Karim is going to have a *fascinating* afternoon in open court. Tell me — do you prefer sweet dates or salted while watching a syndicate lose its shirt?"

---

### 20. Captain Maren Holt — *Leader of Hollowroot Camp*

- **Role:** Hearth League Resistance Leader (*The Open Ledger* Anchor) · **Location:** Hollowroot Camp (Alder Basin) · **Faction:** Hearth League · **Alignment:** Chaotic Good
- **Appearance:** 1.75 m, thirty-six, weathered dark braid streaked early with premature white above one temple, patched forest-green brigandine over a carpenter's linen shirt, twin hand-axes (one still stamped with Alderford's bridge-guild mark), shortbow slung across her pack, wry crooked grin.

#### D&D 5e Stat Block (CR 3 · Proficiency Bonus +2)

| AC | HP | Speed | Initiative | Passive Perception |
| :---: | :---: | :---: | :---: | :---: |
| **15** *(Patched Woodland Brigandine / Studded Leather)* | **45** *(7d8 + 14)* | **30 ft** *(6 hexes)* | **+3** | **14** |

| STR | DEX | CON | INT | WIS | CHA |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **15 (+2)** | **16 (+3)** | **14 (+2)** | **13 (+1)** | **14 (+2)** | **14 (+2)** |

- **Saving Throws:** Dexterity **+5**, Wisdom **+4**
- **Skills:** Athletics **+4**, Insight **+4**, Perception **+4**, Persuasion **+4**, Stealth **+5**, Survival **+4**
- **Actions:** **Multiattack:** Makes two weapon attacks. **Bridge-Guild Hatchet (Finesse Shortsword/Handaxe):** *Melee or Thrown Attack:* **+5 to hit**, **1d6 + 3** (avg 6) slashing. **Woodland Shortbow:** *Ranged Weapon Attack:* **+5 to hit**, range 80/320 ft, **1d6 + 3** piercing. **Bonus Action — Timber-Runner:** Dash or Disengage across woodland or bridge terrain.

#### Biography, Soul & Voice
- **Backstory:** Five years ago Maren wasn't a rebel — she was Alderford's chief bridge-carpenter, happily raising a seven-year-old niece and arguing over oak seasoning. When Marshal Thorne's Emergency Mandate suspended Alderford's elected council, jailed her brother for refusing a double timber-levy, and threatened to draft her apprentices onto forced road-gangs, Maren stole twelve axes, broke three locks, and led twenty-four stubborn villagers under the giant fallen alder shelf of **Hollowroot Camp**. She hates speeches about "glorious revolution" almost as much as she hates Marcher toll-gates — she just wants her bridge back, her brother out of Bramblekeep's cells, and her camp fed without stealing from hospices.
- **Personality / Ideal / Bond / Flaw:** Warm, exasperated, relentlessly practical, dry dark humor around campfires (*Ideal:* People who build the bridge get a vote on who collects the toll; *Bond:* Her brother **Davan** in Bramblekeep prison and the twenty-four exhausted folk sleeping under wet canvas in Hollowroot; *Flaw:* Sometimes lets anger at Marcher uniforms blind her to decent soldiers like Captain Garrick Dun).
- **Playable Dialogue Sample (At Hollowroot Camp After Her Youngsters Hijack Hospice Shingles):**
  > **Captain Maren Holt** *(pinching the bridge of her nose beside an open crate of cedar roof-shingles)*:
  > "Boys, I love your enthusiasm, I truly do. Next time you heroically ambush a Marcher supply wagon in the dark, *open the lid before you haul it three miles uphill*. What am I supposed to do with four hundred hospice roof-shingles — throw them at Marshal Thorne until he catches a splinter?" *(She looks up at you and sighs with a grin.)* "Welcome to the grand rebellion of Alder Basin, traveler. Sit down, the onion soup's burnt on the bottom, and don't tell Mara Venn we stole her niece's kettle."
