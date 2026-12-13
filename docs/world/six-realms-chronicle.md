# The Six Realms of the Shattered Crown — Master World & Bridging Chronicle

> **Design Pillar:** One continuous, original high-fantasy world uniting six grand narrative arcs inspired by the structural lineage of *Gothic 1*, *Gothic 2*, *Gothic 3*, *Risen 1*, *Risen 2*, and *Risen 3*, navigated through **Gothic 3–style transparent systemic UI** (`0–100%` faction & continent standing, unified quest ledger), traversed via **live scheduled Sea-Galleon and Sky-Barge routes**, and presented with **Witcher 3–calibrated regional atmospheres and letterbox cinematics**.

---

## 1. The Connecting Spine: How Six Continents Form One Saga

Across the Known Sea, six continents share a single fractured cosmology: **The Shattered Crown and the Soul-Tide**. Every crisis on one shore is the direct consequence of what happened on the shore before it:

1. **Act I — The Ward-Basin (`ward-basin`) · *The Fractured Dome*:**
   A sunken ore-valley sealed beneath a crackling runic storm-dome built to hold convicts and iron-bound debtors. Three rival camps—the **Iron Keep Wardens**, **Mire-Reed Brotherhood**, and **Free Shaft Miners**—fight over ore tithes until a wayfarer breaks the false dome by shattering the Vault-Sleeper's altar beneath the deepest gallery.
2. **Act II — Khorin Reach (`khorin-reach`) · *Harbor of the Wyrm-Sign*:**
   When the Ward-Basin's dome shatters, its buried Ash-Wyrms wake and push south toward the walled port of Khorin Reach. Between the **Harbor Paladins**, **Highland Free-Mercenaries**, and **Circle of the Hearth-Flame**, the Traveler confronts the Wyrm-Lords, learns the Mainland's gods have turned to open war, and refits the caravel ***HMS Bellwether*** to sail south.
3. **Act III — The Mainland: Bellwether Vale (`mainland`) · *The Three Crowns War* (Active 3D Hub):**
   Landing at Westbank & Rillford, the Traveler enters a continent split between **Westbank Free-Rebels & Alder Basin**, **Rimeward Orc War-Clans**, and **Saltward Water-Court & Nomads**. Winning standing across settlements, repairing the crossing, and silencing the warring sky-gods ends the divine mandate—but leaves the ocean floor unguarded.
4. **Act IV — Caldera Isle (`caldera-isle`) · *Silence of the Gods*:**
   The moment the Mainland's sky-gods fall quiet, ancient Earth-Colossi stir beneath the sea and thrust the volcanic fortress of Caldera Isle upward through storm walls. Choosing among the **Monastery of the Amber Order**, **Marsh Freeholders**, and **Harbor Guild**, the Traveler descends into the magma vault to bind the Fire-Colossus.
5. **Act V — The Pale Archipelagos (`pale-archipelago`) · *The Dark Waters*:**
   Freeing the ocean lanes awakens the Abyssal Sea-Colossus across the sunlit southern islands. Siding with **Salt-Cove Free Captains**, **Crown Sugar-Garrison**, or **Reef Tide-Weavers**, the Traveler gathers four Tidal Relics and black-powder broadsides to break the Leviathan's blockade and open the outer trade winds.
6. **Act VI — The Rift Isles (`rift-isles`) · *The Soul-Tide Convergence*:**
   At the world's twilight edge, the sundered energies of the Dome, the silenced Gods, and the fallen Colossi tear open violet Shadow-Rifts that drain the souls of the living. Uniting **Rift-Hunters of the Bastion**, **Crystal Guardians**, and **Sky-Corsairs**, the Traveler calls the **Six-Realm Concord**—assembling ships and sky-barges from every continent to seal the Soul-Tide forever.

---

## 2. Live Scheduled Sea-Galleon & Sky-Barge Transit Network

Modeled on continuous real-time world-clock transit (ships and airships that sail and fly whether the player watches or boards):

| Vessel ID | Vessel & Class | Route Loop (Clockwise) | Cycle Period | Visual Presence |
| :--- | :--- | :--- | ---: | :--- |
| `hms-bellwether` | ***HMS Bellwether*** (Sea-Galleon) | Mainland Westbank ↔ Khorin Reach ↔ Ward-Basin Coast | `84 s` | Live 3D Caravel gliding along the southern Vale mouth |
| `saltwind-caravel` | ***Saltwind Caravel*** (Sea-Galleon) | Mainland Westbank ↔ Caldera Harbor ↔ Pale Archipelagos | `96 s` | Live coastal sail + World Atlas brass sea-lane |
| `corsair-brig` | ***Black-Tide Brigantine*** (Sea-Galleon) | Pale Archipelagos ↔ Rift Isles Fog-Pier ↔ Khorin Reach | `78 s` | World Atlas outer sea-lane |
| `cloudspire-barge` | ***Cloudspire*** (Wind Sky-Barge) | Mainland Rimeward Tower ↔ Caldera Peak ↔ Rift Astral Spire | `72 s` | Live 3D Dirigible Sky-Barge cruising overhead in Bellwether Vale |
| `gilded-zephyr` | ***Gilded Zephyr*** (Wind Sky-Barge) | Mainland Saltward Mast ↔ Khorin Citadel ↔ Ward-Basin Rim | `80 s` | Live 3D Dirigible Sky-Barge + World Atlas cerulean sky-corridor |

Each vessel cycles deterministically through **`Boarding`** (open gangplank & countdown) → **`Departing`** → **`In Transit`** (live position interpolated along curved Bezier lanes) → **`Arriving`** → **`Boarding`** at the next continent.

---

## 3. The Six Cross-Continent Bridging Quests

| ID | Bridging Quest | Linked Continents | Narrative & Gameplay Payoff |
| :--- | :--- | :--- | :--- |
| `bridge-dome-shard` | **The Dome Shard Ledger** | Ward-Basin → Khorin Reach | Carry a cracked storm-dome crystal from the Free Shafts to Khorin's Hearth-Flame smiths to forge Wyrm-warded steel. |
| `bridge-bellwether-keel` | **Refit the Caravel *Bellwether*** | Khorin Reach → Mainland | Clear harbor customs, recruit a helmsman, and sail south to Westbank's broken crossing. |
| `bridge-silent-echo` | **The Silent Bell Echo** | Mainland → Caldera Isle | Deliver Rillford's silenced bell-note to Caldera's Amber Monastery to trace why the sea-floor Colossi woke. |
| `bridge-volcanic-lance` | **Obsidian for the Salt-Tide** | Caldera Isle → Pale Archipelagos | Smuggle quenched Caldera basalt across the southern shipping lanes to tip the Free Captains' Tidal Harpoon. |
| `bridge-astral-compass` | **Charting the Soul-Tide** | Pale Archipelagos → Rift Isles | Combine the Reef Tide-Weavers' sextant with *Cloudspire*'s upper-wind charts to pierce the Rift Isles' twilight fog. |
| `bridge-six-realms-concord` | **The Six-Realm Concord** | All 6 Continents | Summon allied vessels and faction envoys from every continent to seal the Astral Rift and trigger the Grand Finale cinematic. |

---

## 4. Regional Atmosphere & Biome Profiles (Witcher 3 Remastered Calibrated)

Every continent shifts the live 3D sky dome, anisotropic Mie solar scatter, fog depth tint, river water palette, wind gust intensity, and drifting atmospheric particulates:

- **Ward-Basin:** Storm-slate zenith, cool mossy ash mist, subdued sun glint, falling ash & blue dome-sparks.
- **Khorin Reach:** Crisp North-Sea slate-cerulean sky, silver harbor mist, brisk coastal wind gusts, drifting sea-spray motes.
- **Mainland (Bellwether Vale):** Warm golden-green valley baseline, peach-gold late-afternoon scatter, sunlit pollen & dusk fireflies (plus Rimeward frost and Saltward sand).
- **Caldera Isle:** High-contrast volcanic amber-ochre horizon, charcoal-plum zenith, warm copper rim light, rising incandescent embers.
- **Pale Archipelagos:** Luminous tropical azure sky, warm sandy haze, vivid turquoise shallows, shimmering golden sun-glints.
- **Rift Isles:** Deep indigo-amethyst twilight dome, spectral teal water reflections, hushed wind, hovering violet soul-tide motes.
