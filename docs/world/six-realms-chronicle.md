# The Six Realms of the Shattered Crown — Master World, 3D Ports, & Bridging Chronicle

> **Design Pillar:** One continuous, original high-fantasy world uniting six grand narrative arcs inspired by the structural lineage of *Gothic 1*, *Gothic 2*, *Gothic 3*, *Risen 1*, *Risen 2*, and *Risen 3*, navigated through **Gothic 3–style transparent systemic UI** (`0–100%` faction & continent standing, Learning Points `LP` for direct Attribute training & 12 Mastery Perks, and a unified **42-quest** chronicle with regional & status filters), traversed via **live scheduled Sea-Galleon and Sky-Barge routes that physically dock at 3D piers and sky-masts**, and presented with **Witcher 3 Remastered–calibrated 3D horizons, sun-shafts, regional music, zoomable regional sub-maps, and 18 letterbox cinematics**.

---

## 1. The Connecting Spine: Six Continents, 36 Regional Quests, & 6 Bridging Quests

Across the Known Sea, six continents share a single fractured cosmology: **The Shattered Crown and the Soul-Tide**. Every crisis on one shore is the direct consequence of what happened on the shore before it:

1. **Act I — The Ward-Basin (`ward-basin`) · *Valley of the Fractured Dome* (`6` Quests, Envoy: Foreman Darek):**
   A sunken ore-valley sealed beneath a crackling runic storm-dome. Three rival camps—the **Iron Keep Wardens**, **Mire-Reed Brotherhood**, and **Free Shaft Miners**—contest ore tithes, fen stills, crawler-plate cuirasses, and four cracked resonance stones until the Vault-Sleeper's false altar shatters beneath the deepest gallery.
2. **Act II — Khorin Reach (`khorin-reach`) · *Harbor of the Wyrm-Sign* (`6` Quests, Envoy: Harbormaster Halden):**
   When the Ward-Basin's dome breaks, its buried Ash-Wyrms wake above Khorin Reach. Between the **Harbor Paladins**, **Highland Free-Mercenaries**, and **Circle of the Hearth-Flame**, the Traveler frees missing quay-hands, completes the Hearth-Flame cloister trial, scouts the smoke-choked pass, reforges the Hearth-Eye Amulet, and clears the strait for the caravel ***HMS Bellwether***.
3. **Act III — The Mainland: Bellwether Vale (`mainland`) · *The Three Crowns War* (`6` Quests, Envoy: Chronicler Seraphine — Active 3D Hub):**
   Landing at Westbank & Rillford, the Traveler enters a continent split between **Westbank & Alder Accord**, **Rimeward Orc & Frost Clans**, and **Saltward Water-Court**—holding the crossing, reopening Millhaven's flour barges, proving mettle in the highland ring, relighting the Great Frost-Furnace, judging Qas-Well's cisterns, and extinguishing the sky-gods' war mandate.
4. **Act IV — Caldera Isle (`caldera-isle`) · *Silence of the Gods* (`6` Quests, Envoy: Prior Casten):**
   When the Mainland sky-gods fall quiet, ancient Earth-Colossi thrust volcanic Caldera Isle upward through storm walls. Navigating the **Amber Monastery**, **Marsh Freeholders**, and **Caldera Harbor Guild**, the Traveler breaks harbor curfew, recovers sunken temple bowls, passes the crystal-flame exam, gathers five amber seal-discs, tempers basalt panoply, and binds the Fire-Colossus.
5. **Act V — The Pale Archipelagos (`pale-archipelago`) · *The Dark Waters* (`6` Quests, Envoy: Captain Maren Red-Sail):**
   Freeing the ocean lanes awakens the Abyssal Sea-Colossus across southern coral coves. Siding with **Salt-Cove Free Captains**, **Crown Sugar-Garrison**, or **Reef Tide-Weavers**, the Traveler unites corsair crews, ranges Fort Cane's culverins, purifies coral totems, salvages a drowned flagship's astrolabe, weaves four Tidal Relics, and breaks the Leviathan.
6. **Act VI — The Rift Isles (`rift-isles`) · *The Soul-Tide Convergence* (`6` Quests, Envoy: Warden-Captain Ilian):**
   At the world's twilight edge, sundered echoes tear open violet Shadow-Rifts. Uniting **Rift-Hunters of the Bastion**, **Crystal Guardians**, and **Sky-Corsairs of the Veil**, the Traveler kindles silver-glass fog beacons, locks floating sky-spire anchors, escorts dirigible convoys, collapses twilight clefts, holds the Soul-Tide vigil, and convenes **The Six-Realm Concord**.

---

## 2. Physical 3D Harbor Wharf, Sky-Barge Mooring Mast, Envoys, & Horizons

Unlike menu-only fast travel, every transit line and continent manifests physically inside the 3D world (`v0.0.1190/src/world-vessels.js`):

- **3D Sea-Wharf Landing (`x = -1.65, z = 11.35`):** Timber trestle pier, mooring bollards, coiled hawser, and signal lantern on the southern river estuary. When a Sea-Galleon docks at the active continent, its **3D three-masted Caravel** physically sails up the channel, moors alongside the pier, lowers a **3D timber boarding gangplank**, and accepts direct 3D click / `F` boarding.
- **3D Sky-Barge Mooring Mast (`x = -5.85, z = -11.15`):** `3.8 m` timber-and-brass lattice mooring tower on the northern ridge. When a Wind Sky-Barge docks at the active continent, the **3D Dirigible Sky-Barge** descends from its high-altitude sky circuit, locks beside the upper deck, extends a **3D rope-railed catwalk**, and boards directly via 3D click / `F`.
- **3D Shore Envoy Outpost & Six-Lantern Concord Ring (`x = -3.75, z = 11.25`):** Rigged, animated **3D Continent Envoy** wearing regional faction colors beside **6 swappable 3D architectural monuments** (Ward-Basin runic obelisk & ore-cart; Khorin stone brazier & paladin shield; Mainland Accord banner & astrolabe; Caldera volcano shrine & amber lectern; Pale Archipelago bronze cannon & coral totem; Rift Isles floating astral crystal & silver beacon) and **6 stone Concord pillars** whose flames kindle in 3D as each continent unites.
- **3D Multi-Ridge Aerial Horizons (`WorldHorizon`):** Lightweight 1-draw-call `82 m` distant mountain/sea ring transforming the skyline per continent (fractured storm-dome ribs, coastal lighthouse, snow peaks, smoking volcano cone, open coral atolls, or glowing violet astral rift).

---

## 3. Gothic 3 Systems UI: Attributes, Learning Points (`LP`), & 12 Mastery Perks

Accessible via **`C`** (Character Sheet) or **`N`** (World Atlas):

- **6 Core Attributes (`1 LP` Direct Training):** *Might & Melee*, *Hunting & Seamanship*, *Ancient Knowledge (Lore)*, *Smithing & Craft*, *Cunning & Thievery*, and *Persuasion & Command*—trainable directly with `LP` (`+1` per `1 LP`, up to `+6` trained) and adding live modifiers directly to **`d20` skill checks** on regional and bridging quest choices.
- **Learning Points (`LP`) & 12 Regional Mastery Perks:** Completing quests awards `+2 LP` (`+3 LP` for bridging quests, `+1 LP` per newly discovered continent) to train Core Attributes or learn two iconic Masteries per continent once regional standing thresholds (`15–45%`) are met.
