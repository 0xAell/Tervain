# Source-code license scope

The complete license text is the unmodified [PolyForm Noncommercial License 1.0.0](LICENSE), also available from the [official PolyForm page](https://polyformproject.org/licenses/noncommercial/1.0.0). This document explains which material the Tervain project offers under that text; it does not amend the license.

## What the license covers

The license is offered only for independently owned original software code written specifically for Tervain, where its relevant copyright holder owns the code or is authorized to offer it under these terms. It is not a license for this entire repository, the game as a whole, every file under `src/`, or every file delivered by the website.

In practical file terms, the included software-code paths are `src/**`, `tests/**`, and `tools/**`, plus root application/build code such as `index.html` and `vite.config.ts`, subject to the rights-holder condition above and the explicit exclusions below. A file with its own license, header, or provenance record stays under those separate terms. Non-code files beside covered code are not included.

The grant covers software code only. It does not grant rights in documentation, design or narrative text, art, audio, music, images, fonts, 3D models, video, data, branding, names, emblems, or trademarks.

No contributor copyright assignment is recorded or created here. A contribution remains subject to its author's rights and any terms already attached to it. A contribution is covered by this license only where its rights holder has authorized that offer. A pull request or repository notice does not itself transfer rights.

## Material expressly outside this license

### Hollowmere foundation for Tervain 0.0.1150

The fork under `v0.0.1150/` includes third-party software from Hollowmere under its [Apache 2.0 license](v0.0.1150/LICENSE) and [contributor notice](v0.0.1150/NOTICE). Its models, sound recordings, textures and generated media have separate terms in the [asset register](v0.0.1150/CREDITS.md). The shared Vale code in `src/core/` and `src/isometric/` continues under the Tervain source terms above. Reusing its assets from `public/vale/`, `public/valley/` and `public/assets/audio/` in the `0.0.1150` build preserves their original media terms. The [playable credits](v0.0.1150/tools/foundation-credits.html) identify both sources. Tervain names and narrative remain subject to the exclusions above.

### Gothic 3 references, study, and reconstruction

All Gothic 3-specific code, research, extracted or converted game material, and reconstructed content remain outside this license, including:

- `gothic3/index.html` and `gothic3-local/index.html`;
- `src/gothic3/**`, the reconstruction whose modules and data summaries cite installed-game evidence;
- `src/gothic3local/**`, the original local-install viewer code;
- `tools/gothic3LocalData.ts` and `tests/gothic3local/**`;
- `assets/gothic3/**` and `public/gothic3/**`, including native-source excerpts, extracted/converted assets, evidence, manifests, and reconstructions;
- `tools/gothic3/**`, whose offline preparation scripts retain their separate GPL-3.0-only terms.

The `/gothic3-local/` viewer reads the visitor's own installation in the browser and hosts no game files; its original viewer code is nevertheless excluded from this license. Gothic 3 visual references, measurements, and research records remain references and are not licensed by this code grant.

These exclusions leave all files and their current records in place. This license provides no new permission to copy, redistribute, publish, or commercially release Gothic 3 material. Any existing project-specific hosting authority or other permission remains limited to what its source record actually says; it does not become a general grant.

### Existing software licenses and third-party material

The following existing terms and notices remain unchanged and are not replaced by the root license:

- Warpkeep-derived Apache-2.0 adaptations in `src/presentation/environment.ts`, `src/presentation/vegetation.ts`, and `src/presentation/ground/tileStream.ts`, with their source headers and attribution in [NOTICE](NOTICE).
- Three.js and its unmodified Reflector addon under MIT, and `@dimforge/rapier3d-compat` under Apache-2.0, with their existing notices in `public/third-party-notices.txt`.
- GPL-3.0-only terms and full license retained for the offline Gothic 3 tools under `tools/gothic3/`.

No other third-party work, dependency, archived asset, or externally governed material is relicensed by this notice. Existing file headers, manifests, per-asset provenance and notices continue to govern.

Creative Commons assets retain their own grants, including any permitted commercial use, independently of the noncommercial license on eligible Tervain code. The code license does not add restrictions to those assets or revoke an earlier CC grant. Preserve supplied attribution, source and license links, modification notices, and any ShareAlike obligations when adapting or redistributing a CC asset. The [3D asset ledger](docs/engineering/model-licenses.md) and shipped [model credits](public/model-licenses.html) distinguish confirmed terms from unresolved provenance; they do not turn an unknown asset into CC content.

### Original media and identity

Tervain's original art, music, models, story and setting text, visual identity, marks, and other non-code content are separately governed and are not included in this software license. Owner-supplied or externally produced content keeps the permission and provenance stated in its existing record. This notice does not resolve any open authorship or service-term questions recorded for Suno, Meshy, or Mixamo-related material.

### AI-generated game media

Provider terms reviewed on 25 November 2026. The following permissions concern Tervain’s use of its commissioned outputs. The source-code license covers eligible software only.

- **PixelLab.** The pixel-art characters, animation frames, terrain, buildings, objects, title panorama, UI artwork and typeface were generated for Tervain. PixelLab permits creators to modify, distribute and use their outputs commercially and holds them responsible for third-party rights. Training another model on the generated images requires PixelLab’s express written permission. Its terms also incorporate the Open RAIL-M conditions. [Art provenance and hashes](assets/pixellab/provenance.json) · [PixelLab Terms of Service, §§1, 3–4](https://www.pixellab.ai/termsofservice).
- **ElevenLabs speech and sound effects.** The Bellwether Vale production ledger records paid generation for character dialogue, narration, foley and ambience. ElevenLabs permits commercial use of eligible paid-plan output generated during the subscription, subject to the necessary rights, its terms and its use policy. Beta output is excluded from commercial and production use. For noncommercial publication of free or signed-out speech and effects, ElevenLabs requires `elevenlabs.io` or `11.ai` in the title. Six older hunting effects and seventeen water sounds have outstanding generation-plan evidence and remain uncleared for commercial use. [Vale production ledger](docs/engineering/spoken-vale.json) · [Historical exceptions](NOTICE) · [ElevenLabs publishing policy](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform).
- **Eleven Music.** The three prerecorded cues for the title, river and hearth were generated with `music_v1`. The Music Terms permit eligible indie-game use on self-serve paid plans and reserve Studio Games for plans with the corresponding media rights. The Indie Game definition includes both lifetime game revenue and the developer’s or publisher’s annual games revenue. A change in eligibility starts a 60-day period to obtain the appropriate rights. Creating or supplying a music library requires written authorization. Free or signed-out music requires an Eleven Music credit on distribution. Tervain’s records establish paid generation for these cues. Commercial qualification of a future release depends on its actual publisher and distribution. [Track briefs](tools/world-audio/vale-score.json) · [Eleven Music Terms, §4 and Exhibit A](https://elevenlabs.io/music-terms).

## The Witness Roads & Rillbank Commons 3D client (`v0.0.1190`)

Clockwork Labs’ source in `v0.0.1190/client/Fork` keeps its Apache 2.0 terms. The playable `0.0.1190` Witness Roads and `0.0.1188` Rillbank Commons client uses Tervain and KayKit assets. The source snapshot preserves Clockwork’s separate notices and the product has its own media credits. [Source snapshot](https://github.com/0xAell/Tervain/tree/vendor/client-20261204) · [Client notices](v0.0.1190/licenses/README.md) · [Playable credits](v0.0.1190/public/credits.html).

The Witness Roads (`v0.0.1190`) dialogue and effects were generated during an active paid ElevenLabs Creator subscription. The game distributes the edited takes under the existing media scope. [Recording and sound effects ledger](v0.0.1190/public/audio/reed-crossing-provenance.json) · [ElevenLabs publishing policy](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform).

## The Wandering Isle (`v0.0.1189`) & The Sundered Accord (`v0.0.1191`)

The standalone voyage prototype under `v0.0.1189/` bundles local Fontsource typefaces (SIL OFL 1.1) and Three.js (MIT) alongside original code, synthesized Web Audio, and commissioned portrait sheets documented in [its credits register](v0.0.1189/public/credits.txt). The standalone Six-Realm charter prototype under `v0.0.1191/` uses entirely original code, world JSON, procedural geometry, shaders, and synthesized Web Audio alongside Three.js (MIT) and Fontsource typefaces (SIL OFL 1.1) documented in [its credits register](v0.0.1191/public/credits.txt).

## Commercial permissions

PolyForm Noncommercial 1.0.0 does not grant commercial permission for code it covers. Separate commercial permission may be requested at [ael@mail.grokbot.com](mailto:ael@mail.grokbot.com) or [ael@dotmail.com](mailto:ael@dotmail.com). Any permission would require separate authorization from the relevant rights holder; no rate, royalty, guarantee, or other commercial term is set by this notice.

The application package remains marked private in `package.json`. It has no package-wide license metadata because the root license is deliberately narrower than the package and repository contents.
