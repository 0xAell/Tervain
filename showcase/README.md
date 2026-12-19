# The playable archive

[Open the gallery](https://0xaell.github.io/Tervain/showcase/) · [Design study](../docs/production/field-study.md) · [Chronological gallery](../docs/production/release-gallery.md) · [Version policy](../docs/production/versioning.md)

This page sits beside the games on GitHub Pages. The opening image, games, captions, stills and play links work in plain HTML. The module adds keyboard navigation, search, film playback, deep links and four comparisons across editions.

## Where the material comes from

| Area | Authoring source | Check before publishing |
| --- | --- | --- |
| Playable games | [Seven routes](../docs/production/editions.md) and [page](index.html) | Each card goes to the game itself. Rillbank and Witness Roads share one build. |
| Three films | [Six Journeys](../docs/media/journeys/SOURCES.md), [The Mill at One](../docs/media/mill/SOURCES.md) and [The Tidebound](../docs/media/tidebound/SOURCES.md) | Keep the poster, video and WebVTT track together. The GIFs are excerpts for GitHub. |
| Compare | [Camera pairs](../docs/media/tidebound/) | Match position, hour and camera between the two games. Try dragging and then using the arrow keys. |
| Historical stills | [Release frames](../docs/media/releases/frames.json), [playable frames](../docs/media/releases/studies.json), [release notes](../docs/production/releases/), [capture method](../docs/production/release-gallery.md#capture-notes) | Check the commit behind each frame. A tag, a package label and an integration date can all differ. |
| History | [Version history tool](../tools/version-history.mjs) | Preserve the dated ledgers. Newer commits appear when the site builds from Git. |

The [gallery tool](../tools/release-gallery.mjs) checks every historical release note against one of 43 early builds, adds seven plates from the playable editions and produces both the Markdown gallery and the navigation inside each note. After changing captions, run `node tools/release-gallery.mjs --write` and review the diff. Preserve the original prose and links.

## Preview just the gallery

Run from the repository root with Node.js 24. This preview includes the latest game and the downloadable file. The other games and Studio come from the [full Pages build](../.github/workflows/pages.yml).

```sh
npm --prefix v0.0.1198 ci
npm --prefix v0.0.1198 run build
node tools/release-gallery.mjs --check
mkdir -p out/Tervain/v0.0.1198
cp -R v0.0.1198/dist/. out/Tervain/v0.0.1198/
node tools/stage-showcase.mjs out/Tervain
node tools/version-history.mjs --stage out/Tervain HEAD
python3 -m http.server 4173 --bind 127.0.0.1 --directory out
```

Open [the local archive](http://127.0.0.1:4173/Tervain/showcase/). In a second terminal set the `CHROME` environment variable to a Chrome executable with H.264 and AAC playback, then run

```sh
node showcase/test.mjs http://127.0.0.1:4173/Tervain/showcase/
npm --prefix v0.0.1198 run test:offline
```

The [browser check](test.mjs) exercises filtering, sheets, the Back button, focus return, media, download and phone layouts. The [standalone test](../v0.0.1198/tests/offline.mjs) opens the file with the network disabled. Check the full [play guide](../v0.0.1198/README.md) when changing the game.
