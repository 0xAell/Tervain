# Build the Field Edition

The ZIP is a portable copy of the [exhibition](../../showcase/README.md). Open `Start.html` from a fully extracted directory. No server or installation is needed to play The Tidebound, read the guide, search revisions or watch either captioned film. The six other games, the Studio and GitHub links open online.

## Rebuild from source

Use a full Git history, Node.js 24 and a current desktop Chrome installation. Run these commands from the repository root. The packaging tool has its own lockfile. The web games do not depend on the Markdown renderer.

```sh
npm --prefix v0.0.1198 ci
npm --prefix v0.0.1198 run build
npm --prefix tools/field-edition ci --ignore-scripts
npm --prefix tools/field-edition test

mkdir -p dist/v0.0.1198
cp -R v0.0.1198/dist/. dist/v0.0.1198/
node tools/release-gallery.mjs --check
node tools/stage-showcase.mjs dist
node tools/version-history.mjs --check
node tools/version-history.mjs --stage dist HEAD
node tools/field-edition/package.mjs outputs
node tools/field-edition/check.mjs outputs outputs/field-review
```

The packager refuses to overwrite an existing edition. For a second build choose another destination in both commands. The checker uses the game’s Playwright installation. To select a particular Chrome binary, set `CHROME_PATH`. It runs without a network connection, opens all reading pages at phone and desktop widths, decodes the images, searches the history, follows a frame to its release record and checks all three films and their caption tracks. Inspect the frames in `outputs/field-review`. Run the [separate game tests](../../v0.0.1198/README.md#build-and-verify) to check play and save transfer.

The edition freezes the revision index at packaging time. For a public milestone, build from the published mainline after its tag and notes exist. An up-to-date checkout with remote branches yields the best coverage of additional experiments. Record the published game’s hash before packaging and compare with `SHA256SUMS.txt`. The three films and their VTT files are copied at source quality.

## Package and check

From the repository root with a fresh destination for the archive and verification copy, run

```sh
cd outputs
zip -0 -q -r Tervain-Field-Edition-0.0.1198.zip Tervain-Field-Edition-0.0.1198
unzip -tq Tervain-Field-Edition-0.0.1198.zip
unzip -q Tervain-Field-Edition-0.0.1198.zip -d verified
(cd verified/Tervain-Field-Edition-0.0.1198 && shasum -a 256 -c SHA256SUMS.txt)
cd ..
node tools/field-edition/check.mjs outputs/verified outputs/archive-review
```

## Maintain it

The [reading list](Contents.md) links to the same source articles used on GitHub. [The packager](package.mjs) rewrites internal paths, embeds locally licensed fonts and prepares the films’ WebVTT data. It only reads the tracked articles selected by the manifest and the historical records directory. Use trusted repository content. The generated folder includes the license, notice, rights guide and game credits.

The packager reads a fixed list of captions and chapter links into a constant in the [offline gallery](../../showcase/showcase.js). A [markup reader](markup.mjs) parses each article, checks its elements and rewrites links before serialization. The [history viewer](../history/history.js) reads a bundled index and puts search state after the hash so local file navigation works. Both scripts keep their usual web URLs on Pages.

To add a chapter, add its path and short filename to `sections` in `package.mjs`, link it from `Contents.md` and update the expected article count in `check.mjs`. For a new game, update the source version, player guide, target game filename and featured links together. Keep older downloads and their embedded indexes intact.
