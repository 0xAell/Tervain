# Tervain: Quest Compendium & Playable Dialogue Scripts

> **Status:** PROPOSED full-campaign quest compendium expanding [quests-and-consequences.md](quests-and-consequences.md), [narrative.md](../world/narrative.md), and the live Reed Crossing slice in `v0.0.1190/src/resident-writing.js` and `v0.0.1190/client/Core/`. All skill checks follow fifth-edition SRD 5.1 math (`1d20 + ability/proficiency modifier vs. DC` or opposed check), honoring Tervain's implemented mechanics: **Charm Person** (WIS save, remembered afterward), **Claim Verification** (lies get checked after ~27 in-game minutes), **Witnessed Assault**, non-lethal **Subdue**, and **Caretaker Fallbacks** if a decision-maker dies.

---

## Quick Reference: 5e Difficulty Classes & Consequence Rules

| Difficulty | DC | When Used in Tervain |
| --- | :---: | --- |
| **Easy** | 10 | Noticing wet silt, reading a weathered trail mark, calming a nervous farmhand |
| **Moderate** | 12 | Standard Reed Crossing checks (Torren Persuasion, Mara Insight), spotting a fresh saw-cut |
| **Hard** | 14 | Pressing an embarrassed official to confess, negotiating a risky truce, reading old Accord script |
| **Steep** | 16 | Talking a veteran commander out of an execution, cracking a Saltward legal loophole without proof |
| **Exceptional** | 18 | Uniting bitter enemies without leverage (drops to **DC 13** when you hold concrete physical evidence!) |

> **Design Rule (Evidence Beats Lucky Dice):** Holding verified physical evidence (`journal.observed`) grants **Advantage** or lowers a dialogue DC by **3–5 points**. Conversely, trying to lie without evidence triggers an opposed `Deception vs. Insight` check — and if you succeed, the NPC verifies your claim later (`VerifyClaimAt`) and remembers that you lied.

---

## PROLOGUE · Salt on the Strand

### P1 — *Salt and Timber*
- **Region:** The Grey Strand → Lantern Point → The Deepwood → The Overlook
- **Trigger:** New Game ([A27](../decisions.md) silent amnesiac strand arrival).
- **Human Stakes:** You have no name, wet wool clinging to your ribs, salt crusting your mouth, and no weapon ([A31](../decisions.md)). Survival comes first; curiosity second.
- **Steps & Exploration Beats:**
  1. **Search the Shattered Skiff** (`tervain_shattered_skiff`): Pull the **Rusted Arming Sword** from beneath the broken floorboards.
     - *Investigation DC 11 (or close inspection):* Burned into the inside of the bow-rib is an oval Templar Waykeeper stamp — a water-jar split cleanly in half by a chisel mark. Nobody breaks their own seal by accident.
  2. **Follow the Moss-Notched Trail:** Pass through the Deepwood beneath silver fir and coastal birch. Three dry-stone trail markers and a roofless roadside shrine lead inland.
  3. **Meet Rowan Vale** at his hunter's lean-to beside the track: Pick up the spare hunting bow, skinning knife, and arrows; optionally bring back fresh woodland game for your first coin and warm trail stew.
  4. **Climb to the Overlook:** Meet caravan master **Joss Merrin** swearing cheerfully at a cracked wagon wheel overlooking Bellwether Vale.

### P2 — *One Strip of Iron*
- **Quest Giver:** **Joss Merrin** (Waystation Trader, The Overlook)
- **Hook:** Joss's near wheel shed its iron tire on the cobbles above the beach. His wagon can't roll down into Rillford until it's banded, and he refuses to abandon his cargo of northern wool and southern glass.
- **Resolutions:**
  - **Salvage (Standard):** Bring 1 strip of `iron_scrap` from the strand wreck or old track and drop it in his tool chest; collect **4 coin** from the tin (`wagon.receipt`).
  - **Craftsman's Fix (`Strength (Athletics) DC 12` or `Mason's/Smith's Tools DC 11`):** Help Joss heat-shrink and pin the rim himself. Earns **6 coin**, a warm **Shore Apple**, and Joss's lasting friendship (`+1 Trust` when you later meet him in Saltward!).
  - **Shortchange Him (Thievery):** Take the 4 coin without leaving iron (`Sleight of Hand vs. Joss's Passive Perception 13`). Joss discovers the empty chest before sundown; his prices jump 25% and he warns Mara Venn you have quick fingers.

#### Playable Dialogue Scene — *First Voice on the Road (Joss Merrin)*
> **Joss Merrin** *(wiping axle grease onto trousers that have already given up the fight)*:
> "The overlook above Rillford, friend. You came up from the strand on foot? Nobody comes up from the strand. Sit a moment before you fall over — I hate dragging strangers out of my ditch before noon."
>
> **Player Options:**
> 1. *"My boat broke on the reefs. I can't remember my own name."*
>    - **Joss:** *(blinks, then pours half a tin mug of tepid barley tea and holds it out)* "Well. That's a rougher Tuesday than a cracked wheel rim. Drink that. Don't worry about the name — half the people in Alder Basin are currently trying to forget theirs anyway. You look like you've got two working shoulders, which makes you overqualified for half the council."
> 2. **[Insight DC 12]** *Notice he's eyeing the salt-pitted sword on your hip — and the splintered oar-ring in your pack.*
>    - *(Success):* **Joss** *(lowers his voice, humor fading for a beat)*: "That blade's got Hegemony fuller-grooves, friend, and the rope tied round your boot is northern flax. Somebody put you in a good boat in bad weather. Keep your head down until you know whether the people looking for you are friends or debt-collectors."
>    - *(Failure):* **Joss:** "Nice pig-sticker. Bit rusty. Better than a sharp stick, worse than a fast horse."
> 3. *"Need a hand with the wheel?"*
>    - **Joss:** "One strip of sound iron. Old track or strand wreck, either will do. Drop it in the chest, take four coin from the tin — *four*, mind, I've counted the copper twice and my mother raised no fools."

---

## ACT I · A Broken Course (Bellwether Vale, Hollowroot & Alderford)

### MQ-1.1 — *The Reed Crossing* (Expanded from Live `v0.3` Slice)
- **Where:** Rillford West Bank, Ferry Landing, Flooded Footbridge, Eastern Abutment & Belfry.
- **Principals:** **Torren** (Ferryman), **Mara Venn** (Reeve of Rillford), **Barrow Sentinel** (*Sir Aldric Fen*).
- **Human Stakes:** Spring floodwaters swept out the center deck of Rillford's footbridge. Three grain carts — and the miller's boy — are stranded upriver. Across the repaired span stands a seven-foot iron-clad **Barrow Sentinel** repeating a century-old flood oath: *"At flood, bar the eastern span. Admit no cart until the bell."*
- **Core Loop (Matches `v0.3`):**
  1. Speak with **Mara Venn** and **Torren**; gather stormfall timber and river rushes; braid lash-rope at Torren's workbench; rebuild the bridge deck.
  2. **Optional Preparation Checks:**
     - **Torren (`Persuasion DC 12`):** Warns you how to fight the Sentinel — *"Give the sentinel a wide berth. If you have to leave the reach of its blade, disengage first. There is no shame in keeping your feet."*
     - **Mara (`Insight DC 12`):** Notices her thumb resting on the smallest name in her ledger — the miller's boy is waiting to cross once the bell rings.
  3. **Cross the Bridge & Face the Barrow Sentinel — Three Resolutions:**
     - **Steel & Spell (Standard `v0.3` 5e Hex Combat):** Defeat the Sentinel (`HP 9, AC 13`) using melee, Disengage/Dodge, `Sacred Flame`, or `Guiding Bolt`, then pull the belfry rope.
     - **Subdue / Break Its Footing:** Knock it prone or subdue it, then sprint past to ring the bell — the instant the bronze note clears the water, the Sentinel drops to one knee, lowers its pitted broadsword, and exhales blue mist as its watch ends.
     - **[Religion or History DC 14] *Answer the Old Flood Watchword*** *(Requires reading the weathered flood-post beside Torren's cottage or Sister Edda's tablet)*: Speak the Year 38 Waykeeper's release formula (*"The waters fall, Sir Aldric; the bell is rung, the carts are sworn"*). The Sentinel pauses, tilts its cyan visor toward the belfry, and steps one hex aside so you can ring the bell without drawing blood — leaving behind **Sir Aldric's Bent Ring** (+1 to a single Death Save once per long rest, and a haunting journal entry).

### MQ-1.2 — *The Dry Bell* (Bellwether Vale Water Dispute)
- **Where:** Rillford Village, Communal Mill, Bellwether Spring Shrine, The Sluice, Quarry, The Cut, Shrine Archive.
- **Principals:** **Mara Venn** (`rillford_reeve`), **Sister Edda Sorn** (`spring_steward`), **Darin Kest** (`quarry_foreman`), **Ila Rusk** (`maintenance_worker`).
- **Supporting Voices:** **Oren Halvek**, **Sel Anrit**, **Tolan Harrow**, **Bess Corran**, **Pell Dunmore**, **Hesper Lowe**.
- **Authoritative Material Truth:** No single villain caused the shortage. A late-thaw flood cracked the sluice support and silted the spring intake; Mara cut an unwitnessed village side-channel; Darin extended his quarry cut past an expired permit; Sister Edda deferred the pre-thaw inspection because she *"trusted old stone"*; and Oren Halvek's estate repair reserve is completely empty.
- **Key 5e Investigation & Social Checks:**
  - **Inspecting the Sluice & Seep (`Investigation DC 11` or `Nature DC 11`):** Distinguish fresh pale fractures from old weathered stone, proving forcing the gate will jam it.
  - **Stranded at the Cut (Supporting Encounter 1):** Rescue **Ila Rusk** from a territorial **Thornback Boar** blocking the quarry ledge via:
    - *Combat* against the Thornback (`CR 1`),
    - *Mechanics/Exploration* pulling the stiff maintenance-gate lever (`Athletics DC 10`) behind the lower stack so Ila walks around untouched, OR
    - *Animal Handling DC 13* tossing salted trail-jerky or shore apples downwind to lure the boar back toward its sow's wallow.
  - **The Kept Record (Supporting Encounter 2):** Recover the old **Rotation Ledger** from the locked shrine archive via:
    - *Sister Edda's permission* (after verifying the silted spring intake),
    - *Borrowing Tolan Harrow's key* (`Persuasion DC 12` — *"Bring it back, and do not let the Sister find you had it"*), OR
    - *Forcing the rear shutter* (`Thieves' Tools DC 12` or `Athletics DC 13`; `Stealth DC 13` to avoid Edda catching you and sealing the room).
  - **Confronting the Four Secrets:**
    - *Mara (`Insight DC 12` or presenting side-channel evidence):* Admits opening the unwitnessed side gate.
    - *Edda (`Investigation` of inspection log gap):* Drops her formal composure and admits neglect; offers the **Votive Reed** for the calming spring rite.
    - *Darin (`Persuasion DC 13`, or Advantage with Ila's rescue):* Admits the expired cut; warns you NOT to humiliate him in front of Pell and the crew (if you do, mediation requires `Persuasion DC 14` after showing him the cracked sluice).
    - *Oren Halvek (`Insight DC 13` or `Intimidation DC 12`):* Admits the estate repair reserve is empty — *"If you must, say the estate is reviewing its commitments."*
- **Three Final Allocations (Plus Jammed-Gate Recovery):**
  1. **Prioritize Rillford** *(Emergency Allocation — lapses without review):* Mill wheel turns, Hesper bakes extra loaves and quietly slips bread to unemployed quarry hands; Darin's crew goes unpaid and Oren files a black mark with Alderford's Marcher commander.
  2. **Prioritize the Quarry** *(Emergency Allocation):* Stone delivery leaves on time (later funding Alderford's bridge repair under Marcher banners!); Rillford queues at the well, and Mara vows to haul the ledger to the regional review.
  3. **Witnessed Rotation** *(Recognized under the Accord — requires Mara, Edda & Darin's consent, or caretaker stand-ins):* Mill by day, quarry by night. Nobody gets everything; Pell Dunmore walks around with *"eyes like a bag of sand"*; yet the valley stays whole, earning the **Witness's Cord** (+1 Persuasion on Accord matters across Alder Basin).

---

### Six Human Side Quests of Bellwether Vale & The Deepwood

#### SQ-1 — *Three Knocks on the Hull* (Torren · Grief & Quiet Warmth)
- **Hook:** After the Reed Crossing opens, Torren sits by his skiff staring at the downstream willow bend where he found his drowned brother **Halvar's** boat two springs ago. When the water dropped after the sluice broke, something bronze caught the sun in the tangled roots — Halvar's old ferryman's oar-ring, etched with three tally notches.
- **Complication:** A pair of skittish **Deepwood Mire-Stalkers** have denned on the willow gravel-bar, and the current drags hard (`Athletics DC 12` wading check, or borrow Torren's boat-hook for Advantage).
- **Resolution:** Drive off or bait the Mire-Stalkers (tossing raw venison from Rowan's camp works without killing them!), recover **Halvar's Oar-Ring**, and bring it back at dusk.
- **Playable Dialogue Excerpt (Torren at Dusk):**
  > **Torren** *(turning the wet bronze ring between thumbs cracked from rope-burn)*:
  > "He lost this the autumn before the flood. Swore a pike bit it straight off his belt. Half the tavern believed him because he told it with such a straight face." *(a brief, cracked laugh that stops halfway)* "I found his hat in the reeds that spring, you know. Never found him. Just the boat, still tied to half a post."
  > *(He sets the ring carefully on the bow thwart, then knocks three times — soft, dry taps — and looks up at you with red-rimmed eyes.)*
  > "Still owe you that cider, traveler. Sit down before the trout eat all the midges and leave us nothing to watch."
- **Reward:** `+2 Trust` with Torren, **Halvar's Rope-Hook** (grants Advantage on one `Athletics` climb/wade/grapple check per short rest), and free ferry/skiff passage along the lower Alder river.

#### SQ-2 — *Eight Mouths Before Dawn* (Hesper Lowe & Bess Corran · Comedy & Mercy)
- **Hook:** Before dawn, two sacks of Rillford's last milled rye vanish from outside Hesper Lowe's bakery. Bess Corran swears she saw three crimson-masked men hauling them south toward the Ford — *"and dropping half a trail of white flour behind them like clumsy geese."*
- **Investigation (`Survival DC 10`):** Follow the absurdly obvious trail of spilled flour to a hollow oak above the Ford where three **Toll-Jumpers** led by **Vex "Red-Rag" Kalloway** are furiously arguing over a blackened lump of burnt dough sizzling on a flat river stone.
- **Playable Dialogue Excerpt (Eavesdropping on the Brigands):**
  > **Brigand #1 (Milo):** "I told you it needs yeast, Vex!"
  > **Vex Kalloway:** "It's *rye*, Milo, not a wedding cake! You just slap it on hot schist and wait!"
  > **Brigand #2 (Tamsin, poking it with a dirk):** "It just dented my knife, boss. We could sling this at a Marcher levy and knock him off his horse."
  > **Vex:** *(spots you standing on the ridge)* "Oh, splendid. A critic. Step down slow, friend — we're armed, desperate, and currently losing a fight with breakfast."
- **Resolutions:**
  - **Fight or Subdue:** Standard skirmish against 3 `Road Brigands` (CR 1/2 each — or subdue Vex to make the other two drop their cleavers immediately).
  - **[Persuasion DC 12] or [Insight DC 12 + Cooking/Bread Offer]:** Learn Milo and Tamsin were laid-off ferry toll-hands whose families haven't eaten hot bread in a week. Convince Vex to haul the unspoiled sack back to Hesper's step in exchange for **Hesper's day-old crusts** and a temporary wood-chopping tally with Bess.
  - **Consequence:** If spared and redirected, Vex and Tamsin later show up at **Hollowroot Camp** (or leave you an unsigned warning note before a bridge ambush in Alderford: *"Don't cross at dusk. — The Bad Bakers"*).

#### SQ-3 — *The Empty Tin* (Oren Halvek · The Quiet Heartbreak)
- **Hook:** After Oren admits the Marcher repair reserve is empty, **Pell Dunmore** mentions in passing that his younger brother **Caleb** (whose leg was crushed in last autumn's quarry slip) has somehow been getting expensive Templar willow-salve delivered every week even though the estate cut injury stipends in winter.
- **Investigation:** Check Sister Edda's apothecary ledger (`Investigation DC 12`, or ask Edda gently) — the weekly silver payments come in an unmarked tin wrapped in **plum-dyed doublet trim**. One cuff of Oren Halvek's coat is awkwardly hemmed two inches shorter than the other.
- **Confronting Oren (Quietly, Alone in the Quarry Office):**
  > **Oren Halvek** *(stiffening as you set the plum cloth strip beside his empty inkpot)*:
  > "Put that away. Please." *(He straightens his spectacles twice, though they aren't crooked.)* "House Vane owes twenty-eight days of injury pay to the Dunmore boy. Lord Vane wrote back telling me the boy shouldn't have stood under a wet shelf. If I report the default to Marshal Thorne, the Marshal takes our quarry charter and puts forty levies in this valley by Tuesday."
  > *(His shoulders drop an inch — the first time his posture looks human.)*
  > "So the reserve is empty, and my coat is short a cuff, and everybody in Rillford thinks I'm a bloodless clerk. Do not tell Darin. If Darin thinks I pity his crew, he'll spit in my tea."
- **Choices:** Keep Oren's secret (earns **Oren's Private Seal**, letting you bypass one Marcher road checkpoint in Alderford bloodlessly!), quietly add 10 coin to the apothecary tin yourself, OR expose House Vane's default to Mara and Sel Anrit (costs Oren his post, accelerates Marcher oversight, but wins the Hearth League legal leverage against House Vane in Act II).

#### SQ-4 — *What the Water Kept* (Under-Spring Grotto · Wonder & Witness Seal #1)
- **Hook:** While clearing flood silt behind the Bellwether Spring Shrine, Sister Edda hears a strange rhythmic chime echoing *up* through the limestone seep-well — and notices two tiny alabaster footprints glowing faintly on the wet steps before vanishing.
- **Descent:** Climb down the ancient stone well-stair (or row a mossy **Lantern Skiff** through the flooded quarry karst-tunnel) into the **Bellwether Under-Spring Grotto** — glowing cyan umbrella mushrooms, lavender spireshrooms, honeycap shelves, and a mirror-black pool.
- **Encounters:**
  1. **Pebble & Drift (Twin Spring Spirits):** Mischievous, wordless luminous spirits who steal a brass button (or your compass) and lead you deeper via ringing water-drops. Returning a clean smooth river stone or whistling three notes (`Performance DC 10` or `Nature DC 11`) makes them delighted guides who show you safe mushroom stepping-stones!
  2. **The Fruiting Ring (2× Myconid Spore-Brutes):** Guarding a glowing cyan cap-grove. **Combat** is tough at Level 2 (`CR 2` each), **OR** heed Drift's tugging at your sleeve (`Nature DC 12`): extinguish open torches, carry only a shaded **Blossom Lantern**, and walk the stone verge slowly. The Spore-Brutes rumble softly and let you pass untouched.
  3. **Opal-Back & The Moss Golem:** At the **Mirror Pool**, the colossal gentle **Wellspring Axolotl** (*Opal-Back*) nudges a sunken bronze cylinder toward the pier — **The Bell-Key of the Catchment (Witness Seal #1)**. Lifting it wakes the ancient **Catchment Moss Golem** (`CR 4` mini-boss — weakened to `CR 2` if you ring a brass tuning chime from the Saltward measuring kit or invoke Sister Edda's calming rite!).
     - *Peaceful Calibration (`Religion` or `Arcana DC 14`, or Advantage with Sister Edda's Rite + Saltward Kit):* Answer the Golem's rune-pulse with the Year 0 catchment cadence. Its cyan runes settle to warm amber; it kneels into the moss and surrenders the **Bell-Key** without a single blow.
     - *Combat:* Multi-hex boss battle across shallow water and stone plinths.

#### SQ-5 — *Ink in the Rain* (Sel Anrit · Fanaticism vs. Witness)
- **Hook:** Sel Anrit's camp by the Ford has been ransacked — not by bandits, but by two **Ash Witness Absolutists** (led by **Brother Cinder / Veren Holt**) who stole Sel's field journals because Sel wrote that *"Bellwether's repair proves neglect can still be mended."* Veren calls that heresy and plans to burn the quarry's timber trestle tonight to *"hurry the honest ash."*
- **Climax at the Quarry Trestle:** Intercept Veren Holt (`Ash Witness Zealot`, CR 1) and two cultists before the ember censer touches the pitch-soaked timbers.
  - **[Insight DC 13] → [Persuasion DC 14]:** Notice the burned wooden doll tucked inside Veren's soot belt — he lost his daughter in the Year 169 Millhaven granary fire when no authority opened the cisterns. Remind him that burning Rillford's bridge makes him the same cold hand he hates. He drops the censer weeping, hands back Sel's journals, and walks out of the valley alone.
  - **Combat:** Defeat or subdue the zealots and douse the timber beams (`Athletics` or `Water` action within 3 rounds).
- **Reward:** Sel Anrit becomes a genuine ally who travels to **Millhaven** and **Vespergate**, feeding you verified archive copies that drop endgame diplomacy DCs by 3.

#### SQ-6 — *Rowan's Quiet Stag* (Rowan Vale · Wild Beauty)
- **Hook:** Rowan notices Mire-Stalkers pushing unusually close to the Rillford road and tracks blood drops to a mossy hollow where an enormous **Red Deer Stag** has its antlers tangled in rusted Marcher snare-wire while three **Deepwood Mire-Stalkers** circle it.
- **Resolution:** Drive off or kill the pack (`3× Mire-Stalker`, CR 1 each), then approach the terrified stag (`Animal Handling DC 13` or `Medicine DC 12`) to cut the wire clean without getting gored.
- **Aftermath:** The stag pauses at the timberline, dips its crown once, and vanishes into the birch mist. Rowan grins into his collar — *"Not every hunt ends with a skinning knife, friend"* — and gifts you **Rowan's Weather-Proof Hood** (+1 Stealth & Survival in woodland).

---

### MQ-1.3 — *Under the Alder Roots* (Hollowroot Camp)
- **Where:** Hollowroot Camp, hidden beneath a giant fallen alder shelf east of Bellwether Vale.
- **Gothic 3 Beat:** The hidden forest rebel camp (warm, ramshackle, smells of boiled onions and wet pine smoke).
- **Key NPC:** **Captain Maren Holt** (former Alderford bridge-carpenter turned Hearth League resistance leader).
- **The Scene (Warmth + Tension):** Two young rebels have just hijacked a Marcher wagon — only to pry open the crates and find *winter roof-shingles and salt-pork meant for Alderford's hospice*, not weapons. Maren is chewing them out with dry, exasperated affection when you walk into the clearing.
- **Player Choice:**
  - Help Maren quietly return the hospice crates through Alderford's back sewer-gate (`Stealth` or `Persuasion`), earning Hearth League trust without starving civilians;
  - Tell Maren to keep the pork for her freezing camp (improves Hollowroot's combat strength in the Alderford uprising, angers Alderford's Templar hospice); OR
  - Report Hollowroot's location to **Captain Garrick Dun** in Alderford for Marcher silver and instant Mandate standing (triggers a brutal dawn raid on Hollowroot — Maren survives only if you warn her first or subdue her personally).

### MQ-1.4 — *The Toll on Alderford Bridge* (First Full 75% Settlement Turning Point)
- **Where:** Alderford — a bustling walled river-town on the East Alder, currently garrisoned by 18 **Marcher Levies** under **Captain Garrick Dun**.
- **The Wanted Placard:** Nailed to Alderford's toll-post is Marshal Veylan Thorne's sealed warrant offering 200 silver for **"Former Arch-Keeper Corvin Dal, wanted for theft of Crown-Accord Seals and destruction of the Vespergate Binding Ledger — last traced toward Rimeward Heights."** Beneath it is a woodcut of the *exact* split-jar Waykeeper mark burned into your shattered skiff on the Grey Strand.
- **Building Local Standing (0% → 75%) — Pick Any Combination of Local Jobs:**
  1. *Clear the East-Road Brigands* (+25% Standing — can fight, bribe, or talk down Vex Kalloway's cousins).
  2. *Audit the Tollhouse Grain Scales* (+25% Standing — `Investigation DC 12` reveals a rigged lead counterweight skimming one bushel in ten; expose it to Dun OR leak it to the League).
  3. *Tend the Hospice Fever* (+25% Standing — bring glow-moss poultices from the Under-Spring or pass `Medicine DC 13` for the Templar hospice sisters).
  4. *Deliver Bellwether's Stone / Grain News* (+15% Standing — directly reacts to your *Dry Bell* allocation!).
- **At 75% Standing — Audience with Captain Garrick Dun & The Three-Way Turning Point:**
  - **Option A — Liberation (Hearth League Uprising):** Signal Captain Maren Holt by ringing Alderford's wharf bell at dusk. Lead Hollowroot fighters in a multi-hex courtyard battle across the bridge (`Marcher Levies` surrender if Dun is subdued or drops below 25% HP!). Alderford flies the Hearth League banner; taxes drop; Marshal Thorne sends bounty riders after you.
  - **Option B — Consolidation (Marcher Mandate):** Deliver proof of Hollowroot's smuggler cell to Dun, clear the rebel safehouse beneath the tannery, and reinforce the bridge watchtower. Roads around Alderford become completely safe from bandits; levies pay double bounty for monsters; Hearth League towns turn wary of your name.
  - **Option C — Witnessed Charter (Hard Diplomacy):** Requires uncovering *both* the rigged tollhouse scale AND Marshal Thorne's secret dispatch ordering Dun to hold the bridge with half-rations. Confront Dun in the watchtower (`Persuasion DC 14`, Advantage with evidence) alongside the town's Templar Waykeeper and elder smith: convince Dun to accept an **Audited Bridge Charter** — his men keep the bridge safe from bandits and keep their winter pay, while the town council takes back the grain scales and civil courts. Nobody cheers loudly, everybody sleeps in their own bed, and Dun quietly buys you a bitter ale: *"You just cost me a promotion and saved twelve farmboys from dying on my bridge. Drink up before I change my mind."*

---

## ACT II · Three Waters, One Debt (Open World · Non-Linear)

After Alderford, **three great roads open simultaneously**. Players can walk straight north into the snow to find Corvin Dal, push east across Alder Basin to free or secure towns, or head south into the Saltward dunes first. Every region's quests track consequences across borders.

### MQ-2.0 — *The Man Who Broke the Ledger* (Compass Quest — Finding Corvin Dal)
- **Where:** Leads across clues in Alderford / Rillford Archive / Qas-Well up the freezing switchbacks of Rimeward Heights to **The Frost-Glass Spire**.
- **Playable Dialogue Scene — *Tea at the Edge of the Glacier (Arch-Keeper Corvin Dal)*:**
  > *(The door of the stone observatory swings open before you knock. An older man in a patched wool cardigan over faded Templar teal stands holding a wooden ladle. Behind him, a white mountain goat is calmly chewing the corner of a hundred-year-old land treaty.)*
  >
  > **Corvin Dal:** "Shut the door, shut the door, you're letting the glacier in — *Bramble, drop the Charter of Year 82, I swear to the wells I will turn you into winter stew* —" *(He freezes mid-step, ladle hovering, staring at the pale crescent scar behind your left ear. All the banter leaves his face at once.)*
  >
  > **Corvin Dal** *(very quietly)*: "You lived. ...Oh. Thank the still water. I watched the reefs off Lantern Point for three days after the squall. All that washed up was a busted rib and my own coat."
  >
  > **Player Options:**
  > 1. *"Who was I to you? And why is your mark burned onto my skiff?"*
  >    - **Corvin Dal** *(sets the kettle down; his hands shake slightly)*: "Sit. There's pine-needle tea and stale oatcake, which is slightly better than starving. Five years ago I broke a lock in Vespergate that should never have been forged. You were the only soul in three regions stubborn enough to tell me I was half-wrong — and still get in the boat with me to carry the warning south."
  > 2. **[Insight DC 13]** *Notice how fast he looked away when he said "the only soul."*
  >    - *(Success):* **Corvin Dal** *(exhales long through his nose)*: "Alright. You didn't want to get in the boat. You wanted me to go back to Vespergate and answer to the Assembly like an honest man. I talked you onto that skiff because I was afraid to sail alone. And the reef took your name for my cowardice. ...You've got every right to punch me, if you'd like. Kettle won't boil for three minutes anyway."
  > 3. *"Your 'broken lock' woke dead knights on Rillford's bridge and handed Marshal Thorne an excuse to occupy half the Basin."*
  >    - **Corvin Dal:** "I know. Every morning I count the letters from Sel Anrit and my stomach turns to wet ash. That's why I didn't ask you to agree with me. There are five Witness Seals out there — four scattered, one right here on my shelf. Collect them, listen to Thorne, listen to the Clans, listen to Nadir in the south. Then decide whether to rebuild the collar, break it into five pieces... or throw the whole bloody thing back into the Catchment where it belongs."

---

### Region Arc A — Alder Basin (*Millhaven & Bramblekeep*)

#### MQ-A1 — *The Grain Barges of Millhaven*
- **Settlement Turning Point (0–75% Standing):** Millhaven's river barges are impounded by Marcher customs under an emergency levy while winter grain rots in damp holds. Beneath the cooperage, an **Ash Witness Shelter Circle** is hiding twelve refugee families from burned border farms.
- **Key Investigation:** Expose customs factor **Gideon Prall**, who has been privately selling "requisitioned" grain across the Saltward border at triple markup while blaming Marshal Thorne's orders (`Investigation DC 13` on the wharf manifest).
- **Outcomes:** **Liberation** (burn the customs chain, run the barges south to starving villages), **Consolidation** (hang or arrest Prall publicly, restoring honest Marcher rationing under Thorne's direct commendation), or **Witnessed Charter** (put the barge guild and hospice sisters jointly over the river locks — requires `Persuasion DC 15` or Sel Anrit's ledger).

#### MQ-A2 — *Bramblekeep & The Ledger-Brand* (Witness Seal #2)
- **Where:** Bramblekeep, the twin-towered Templar-Marcher abbey guarding the Iron Road north to Rimeward.
- **Stakes:** Inside Bramblekeep's reliquary sits **Witness Seal #2 — The Ledger-Brand of Vespergate**, guarded by **Custodian-Prior Halden** and a crack company of Marcher Levies. Meanwhile, a young Renewer novice is smuggling food to Clan iron-smiths stranded outside the closed gate.
- **Acquiring Seal #2 (Four Valid Approaches):**
  1. **Earn It Under the Mandate:** Win 75% standing in Bramblekeep and pledge to bring the Seal directly to Marshal Thorne in Vespergate; Prior Halden entrusts it to you with solemn ceremony.
  2. **The Abbey Heist (`Stealth DC 15` + `Thieves' Tools DC 14`):** Slip in through the flooded wine-cellar culvert connected to a shallow Under-Spring fissure, bypassing the bells.
  3. **Theological Debate (`Religion DC 15` + `Persuasion DC 14`, Advantage if Sister Edda writes you a letter of witness):** Prove from Year 0 archive copies that Custodians have no right to lock a Seal away from a sitting regional waterkeeper.
  4. **Storm Bramblekeep:** Trigger the northern Hearth-and-Clan assault to break the Iron Road blockade by force.

---

### Region Arc B — Rimeward Heights (*Three Clans & The Frost-Plumb*)

#### MQ-R1 — *Kin of the High Stone* (Greycairn Hold & Witness Seal #3)
- **Hook:** Walking into **Greycairn Hold**, **Ila Rusk** (if rescued at Bellwether's Cut!) runs straight out of the longhouse, whacks your shoulder hard enough to bruise, and introduces you to her formidable aunt, **Speaker Astrid Greycairn**: *"Auntie, this is the lunatic who pulled a thornback off my heels without getting bitten!"* (If Ila died or wasn't rescued, Astrid greets you coldly at spearpoint until you earn your seat by deeds.)
- **The Crisis:** Since Corvin Dal cracked the Binding Ledger, the ancient cairn-field above Greycairn has woken — **Barrow Archers** and two full-strength **Barrow Knight Sentinels** (`CR 2`) patrol the frozen melt-stream, blocking Clan Greycairn's spring pasture.
- **Climax — *The Ancestor's Cairn*:** Descend into the frost-rimed barrow alongside Astrid's honor-guard (or solo). Recover **Witness Seal #3 — The Frost-Plumb of Ancestor's Cairn** by defeating the Barrow Host **OR** performing the clan funerary release chant Astrid teaches you (`Performance` or `Religion DC 14` while holding the unbroken hearth-ember) so the dead knights salute and crumble peacefully to frost.

#### MQ-R2 — *Fire Under the Snow* (The Great Smelt of Kragholt)
- **Gothic 3 Set-Piece Homage:** The legendary mountain furnace of **Clan Hearthstone** has gone cold — its lower wind-gallery collapsed onto an Under-Spring steam-pocket, trapping three young smiths inside with a waking **Moss Golem** and cutting off the iron that pays for Rimeward's winter grain.
- **Resolution:** Rescue the trapped apprentices (climbing/bracing collapsed beams with `Athletics DC 13` or Saltward jacks), defeat or ritually calm the subterranean guardian, and light the Great Smelt's pine-charcoal heart. The entire cliffside glows gold against the snow; Clan Hearthstone forges you a masterwork **Rime-Tempered Blade or Staff** (+1 magic weapon, forged with your choice of emblem) and pledges their voice to your chosen Assembly path.

#### MQ-R3 — *Standoff at Windrow Pass*
- **Hook:** Halfway across the freezing suspension bridge of **Windrow Pass**, stubborn pass-wardens of **Clan Windrow** have impounded a Saltward spice-and-glass caravan in a rising blizzard because the caravan's transit charter bears an *Alder Basin* Marcher stamp the clans refuse to recognize. Two desert mules are freezing to death while the caravan master and pass-warden yell insults at each other across twenty feet of sleet.
- **Comedy + Heart:** Both leaders are freezing their noses off solely because neither will admit the blizzard is winning. Pass `Persuasion DC 13` (or `Survival DC 12` to build a shared windbreak fire right in the middle of the bridge and pass around hot spiced cider) to broker the **Warm-Hearth Pass Toll** — earning simultaneous standing in **both** Rimeward Heights and Saltward Expanse!

---

### Region Arc C — Saltward Expanse (*Well-Law & The Sunken Cisterns*)

#### MQ-S1 — *Three Cups at Redstep*
- **Hook:** Stepping off the red escarpment into **Redstep Crossing**, the first familiar voice you hear over the clatter of glass-crates is **Joss Merrin** losing a dice game to a one-eyed oasis customs clerk.
- **Human Beats:** Joss introduces you to Saltward's golden rule (*"Accept the first three cups of water, refuse the fourth unless you want to buy the well"*) and asks your help proving a northern timber shipment isn't contraband Marcher levy-wood (`Deception DC 13`, `Persuasion DC 12`, or honest customs duty of 15 coin).

#### MQ-S2 — *The Water-Clock of Qas-Well* (75% Oasis Settlement Turning Point)
- **Where:** **Qas-Well**, sun-drenched terraced oasis presided over by **Channel-Judge Nadir ibn-Qas**.
- **The Dispute:** Someone has tampered with the brass water-clock governing the public outer cisterns, starving the grazing troughs of nomadic **Cistern-Runners** while private glass-kiln reservoirs brim over. The Channelwright Guild blames desert saboteurs; the Cistern-Runners blame Guild greed.
- **Investigation (`Investigation DC 14` or `Channelwright` hero Advantage):** Climb down into the shaded bronze clock-chamber and discover the sabotage wasn't cut with a nomad's dagger — it was filed cleanly with a **Guild caliper-file**, paid for by a merchant syndicate trying to force nomadic herders to sell their ancient watering easements ahead of a Marcher military loan.
- **Three-Way Settlement Turning Point (at 75% Standing):**
  - **Side with the Syndicate & Marcher Envoys:** Suppress the Cistern-Runners' canyon camp; Saltward loans silver to Marshal Thorne's Mandate.
  - **Side with the Cistern-Runners:** Smash the private sluice-locks and declare the outer cisterns open commons; Qas-Well joins the Free Hearths coalition (at the cost of shattering two glass-kiln contracts).
  - **Present the Caliper-File to Judge Nadir (`Persuasion DC 14`):** Nadir smiles like a desert fox, fines the syndicate triple their loan value in open court, writes nomadic drinking-water rights back into bronze, and grants you **Salt Concord Safe-Conduct** plus the map to Old Marah!

#### MQ-S3 — *Beneath the Red Sand* (The Sunken Cisterns of Old Marah · Witness Seal #4)
- **Where:** The colossal wind-scoured ruins of **Old Marah**, half-buried in red desert sand three hours west of Qas-Well.
- **Discovery:** Descending forty sandstone steps into cool blue subterranean shadows reveals an astonishing truth: **the oldest surviving text of the Year 0 Accord is carved here in sandstone**, untouched by Vespergate's later edits — proving that *both* emergency levies AND permanent religious land-monopolies were explicitly forbidden by the founders!
- **Guardian & Rival:** Inside the drowned cistern-vault waits an **Ash Witness Absolutist expedition** trying to chisel the stone text away so nobody can use it to patch the realm, alongside ancient **Barrow Ruin Archers** perched on the broken aqueduct arches.
- **Reward:** Recover **Witness Seal #4 — The Brass Astrolabe-Level** and a rubbing of the **Unaltered Sandstone Accord** (the single strongest diplomatic evidence item in Act III!).

---

### MQ-2.5 — *The Fifth Seal — The Living Vial*
- **Where:** Return to **The Frost-Glass Spire** (or meet Corvin Dal at the secret shrine stair below Vespergate) once you hold at least three of the four scattered Seals.
- **The Conversation:** Corvin Dal sets **Witness Seal #5 — The Living Vial** (a palm-sized glass-and-silver vessel glowing softly with pale cyan Catchment water) on the pine table between your tea mugs.
  - **If You Choose *The Still Water* (Unbinding):** Corvin smiles with weary relief, straps on his old patched travel pack, hands his three goats' feed key to a neighboring Greycairn shepherd boy, and walks down the mountain beside you as your companion for Act III.
  - **If You Choose *The Open Ledger* (Free Hearths):** Corvin argues fiercely (*"You think five councils won't cheat each other by Year 200?"*). Pass `Persuasion DC 15` (or DC 11 with the Sandstone Accord rubbing or Bellwether's Witnessed Rotation!) to convince him that flawed living neighbors deserve the chance to try. He presses the Vial into your palm: *"Then keep your eyes open, friend. I'm too tired to break it a second time."*
  - **If You Choose *The Iron Charter* (Marcher Mandate):** Corvin refuses to hand the Fifth Seal back to Vespergate's vault. You can **talk him down** (`Persuasion DC 17`, drops to `DC 13` if you earned *Audited Charter* promises from Thorne and Sister Edda!), **steal the Vial** while he tends the goats (`Sleight of Hand DC 16`), or **fight him** on the icy parapet (if you use **Subdue**, he survives to appear heartbroken in the epilogue; if he dies, his kettle whistles dry on an empty stove).

---

## ACT III · The Gathering of Witnesses (Three Endings)

### MQ-3A — *The Iron Charter* (Order & Mandate Ending)
- **Climax:** Marshal Veylan Thorne rallies the Hegemony banner on **Vespergate's Great Bridge** as a desperate coalition of Hollowroot insurgents and Ash Zealots storms the river-gates. Fight alongside Marcher Levies and Custodian Wardens across the multi-hex stone bridge, then climb to the High Archive to seat the Five Witness Seals into the repaired Binding Ledger.
- **Crucial Sub-Choice (The Soul of This Path):**
  - *Unchecked Mandate:* Thorne locks the Seals under permanent Marshal decree. Safe roads, full granaries, bitter silence in the villages.
  - *The Audited Charter (Requires Unaltered Sandstone Accord + Waykeeper backing + `Persuasion DC 15`):* Force Thorne, in front of his own captains and Sister Edda, to bind the Mandate to **annual public review by elected village reeves**. Thorne stares at you for five quiet seconds, signs his name in black ink, and mutters: *"You're going to make my life miserable, traveler. Good. Somebody has to."*

### MQ-3B — *The Open Ledger* (Free Hearths Ending)
- **Climax:** Sound the signal horn from the river barges below Vespergate. **Captain Maren Holt**, **Speaker Astrid Greycairn's** northern axe-bearers, **Reeve Mara Venn** (carrying Rillford's ledger!), and **Cistern-Runner scouts** storm the three bridges in a sweeping multi-stage battle — where high standing and `Persuasion DC 14` can convince exhausted Marcher levy companies to ground their halberds and step aside rather than die for Lord Vane's debts.
- **Resolution:** Confront **Marshal Veylan Thorne** in the Archive Courtyard (duel to kill, **Subdue** to stand public trial, or convince him to surrender his sword once his bridge falls). Convene the **Free Assembly of Witnesses** and split the Five Seals across Rillford/Alder Basin, Greycairn/Rimeward, Qas-Well/Saltward, the Renewed Templar Order, and the Common Wells.

### MQ-3C — *The Still Water* (Corvin Dal's Unbinding Ending)
- **Climax:** Bypass the siege above by slipping down into the **Drowned Catchment Heart** beneath Vespergate with **Arch-Keeper Corvin Dal** (and optionally **Sister Edda Sorn**), crossing the vast bioluminescent underground lake by lantern skiff while **Pebble & Drift** and **Opal-Back** swim alongside your bow.
- **Final Confrontation:** At the ancient hexagonal **Wellspring Altar**, BOTH an intercepting Marcher strike-squad AND fanatical Hearth/Ash zealots corner you, waking the colossal **High Catchment Moss Golem** (`CR 5`). Hold the altar for 4 rounds (fighting, subduing, or calling out to Opal-Back to raise a water-wall) while the Five Witness Seals are lowered one by one into the living spring.
- **The Unbinding Moment:** No explosion. Just a single low bronze hum — like Rillford's bell heard underwater — and a ripple of pale cyan light travelling outward beneath the entire continent. On every road and cairn across Alder Basin, Rimeward, and Saltward, ancient Barrow Sentinels lower their swords and fold quietly into dust.
- **Final Choice:** At dawn on the northern ridge above Vespergate, Corvin Dal shoulders his worn pack and looks toward the uncharted high pass beyond Rimeward.
  - *"Come with me — nobody knows what's over the saddle, and I still haven't learned to cook."* → **Walk into the Unknown Together** (classic Gothic 3 bittersweet horizon departure).
  - *"No. Someone down at the Reed Crossing saved me a cup of cider."* → **Return to Bellwether Vale** (walk back down the sunlit road into a world that finally has to figure itself out — honestly, messily, together).

---

## Reactive Epilogue Matrix (Sample Character Threads)

Just as every town and person remembered your choices along the road, the voiced illustrated epilogue weaves together your actual state flags:

| Character | Best Earned Outcome | Bittersweet / Costly Outcome | If Absent / Killed |
| --- | --- | --- | --- |
| **Torren** | Still knocks three times on his skiff; teaches the miller's boy to read floodwater and keeps a second cup by the landing lamp. | Under harsh Mandate tolls, quietly ferries unpaid quarry families across at midnight for zero copper. | The skiff remains tied to the willow post; somebody chalks sound boards on the bridge every spring, though no one admits who. |
| **Mara Venn** | Elected Basin Speaker at the Free Assembly (or Lead Auditor under the Audited Charter); still carves one extra notch in her supper table. | Under unchecked Mandate, removed from office — yet villagers still bring their disputes to her kitchen door after dark. | Hesper Lowe keeps Rillford's ledger in flour-smudged ink; Mara's brass clasp hangs beside the village bell. |
| **Sister Edda Sorn** | Never misses another sluice inspection; leads the Waykeepers in opening the shrine archives to ordinary craftspeople. | Under *Still Water*, kneels by a quieter spring without grand rites — and discovers she likes listening without trying to command it. | Warden Tolan Harrow tends the wet courtyard stones alone, sweeping birch leaves every morning at five. |
| **Darin Kest & Pell Dunmore** | Under Witnessed Rotation, Pell complains about night shifts for three straight years — and buys his injured brother a dry cottage with steady wages. | Under Rillford-only priority, Darin moves his crew north to Clan Hearthstone's quarries, never forgiving Bellwether's bell. | Pell Dunmore wears Darin's flat cap crookedly and signs the quarry tally with fierce, careful letters. |
| **Ila Rusk** | Marries a Hearthstone smith, builds the first frost-proof sluice in Alder Basin, and names her first stubborn donkey after you. | Under closed borders, never returns south — but sends Mara Venn a hand-drawn brace diagram every spring anyway. | A small stacked cairn sits on the ledge above Bellwether's Cut, topped with a clean steel mason's mallet. |
| **Joss Merrin** | Opens a three-region caravan house running wool south and glass north — still owes you four coin on a running joke neither of you settles. | Under Syndicate monopoly, retires to Redstep's tavern and cheats customs clerks at dice out of pure principle. | His feathered hat hangs behind the bar at Redstep Crossing; travelers drop copper into it for stranded carters. |
| **Oren Halvek** | Quietly promoted to chief auditor under the Audited Charter — finally buys himself a coat with two matching cuffs. | Exposed and dismissed; opens a tiny debt-writing desk in Millhaven where he charges rich merchants double and poor widows nothing. | Caleb Dunmore walks without a limp by Year 176 and never learns whose shortened sleeve paid for his willow-salve. |
| **Pebble, Drift & Opal-Back** | Still trade stolen shiny buttons for smooth river stones in the Under-Spring; travelers leave blossom lanterns on the pier for luck. | Under unchecked quarry expansion, retreat into deeper unmapped karst pools — only the faintest chime rises through the shrine well on rainy nights. | *(Immortal water presences — cannot be killed, only alienated into silence.)* |
