# Tervain version policy

[Search the archive](https://0xaell.github.io/Tervain/history/) · [Mainline revisions](version-ledger.md) · [Release map](release-map.md) · [Playable editions](editions.md)

Tervain uses **0.0.x** for pre-alpha development. We reserve **0.1.0** for a unified, playtested vertical slice.

## Find a version

| If you have… | Look it up |
| --- | --- |
| A build number | Search [0.0.17](https://0xaell.github.io/Tervain/history/?q=0.0.17) for the seventeenth revision on main. |
| A download or old tag | Include the **v**. [v0.0.5](https://0xaell.github.io/Tervain/history/?q=v0.0.5) shipped at `0.0.17`. [v0.0.5-npc](https://0xaell.github.io/Tervain/history/?q=v0.0.5-npc) shipped at `0.0.18`. The old filenames and links still work. |
| A branch, PR or commit | Search by branch name, `#1014` or a Git hash. The archive retains the dated branch tips. The deployed index adds newer commits from the fetched project branches and records integration only when the Git graph shows it. |
| A playable game | Use [Playable](https://0xaell.github.io/Tervain/history/?view=playable). Each of the seven editions keeps its own number, launch address and save format. |

## How we number revisions

**Mainline.** Start with the foundation commit and follow the first parent of each merge. On a complete clone, `git rev-list --first-parent --count <mainline-sha>` gives N in `0.0.N`. The merge occupies one position. Commit dates are for display only. This keeps the numbering stable when work lands out of order. Maintenance, research and documentation also occupy positions. Only editions with a Play link are hosted games.

**Parallel work.** A side revision keeps the newest mainline ancestor it contains and adds the first 12 characters of its own SHA as build metadata. For example, source labeled `0.0.11` on [this branch](https://github.com/0xAell/Tervain/commit/6a54f5c97cee178aa85bc2bf1d662528cefef994) has the ID `0.0.35+exp.6a54f5c97cee`. It reached main in `0.0.39`. Independent histories, including imported source and published-site branches, use `0.0.0+exp.<hash>` until a mainline ancestor exists. Use the entire ID or full SHA for lookup. SemVer ignores build metadata when comparing precedence.

**Releases.** The tag target identifies the published source. The first package change, the release record and the tag can be three separate commits. [The browser and Unreal milestone](releases/0.0.48.md) illustrates all three. Public release titles and the [release map](release-map.md) show canonical labels. Keep old tags, save keys, historical prose and filenames intact.

## Maintain the index

The December 14 snapshot covers 4,388 commits reachable from 939 public branch tips. Of 3,195 side revisions, 1,060 are in main’s ancestry and 2,135 are branch-only. Squash merges may incorporate a change without making its original commit an ancestor. The snapshot excludes unreachable objects, local changes, private backups and unpublished drafts.

[Mainline JSON](version-ledger.json) stores the active edition anchors, original package changes and historical tags. [Experiment JSON](experiment-ledger.json) stores parallel revisions. Pages adds subsequent mainline commits and their merge parents during deployment. To refresh the checked-in snapshot and the names of branch tips, run these commands from a clean, full clone with the official repository as origin.

```sh
git fetch origin --tags '+refs/heads/*:refs/remotes/origin/*'
git ls-remote --heads origin > .git/tervain-heads
node tools/version-history.mjs --update .git/tervain-heads
node tools/version-history.mjs --check
git diff --stat
```

Review changes to old branch tips and preserve the previous snapshot in Git. The generator rejects renumbered mainline commits and duplicate labels. Build the static viewer locally with `node tools/version-history.mjs --stage dist`. Pass `HEAD` as the last argument for a deployment from a complete mainline checkout. The viewer loads its own data only when opened.

## Publish a milestone

After the target commit passes the Pages workflow on main, add `docs/production/milestones/0.0.N.md` with a short level-one heading and the release notes. The [release workflow](../../.github/workflows/release.yml) derives N from the target commit, verifies the successful run and rejects conflicting tags. It can also run manually for an explicit mainline SHA. The root package identifies Bellwether Vale and stays independent of new milestones.

The history page adds a release link when the fetched tag, the first-parent commit and the milestone note agree. A new edition can appear under **Playable** before its tag exists. A deployment staged before a tag arrives will show the link on the next build.

Use `/Tervain/v0.0.N/version.json` to check the edition, route and deployed revision. Rillbank Commons and The Witness Roads share a package and have separate entry points. The root stamp remains compatible with existing clients.

## Gate criteria for moving to `0.1.0`

No package moves from `0.0.x` to `0.1.0` until the owner confirms Tervain has achieved a solid, soulful foundation:

- Complete the 30–45 minute [vertical slice](vertical-slice.md) with cohesive world feel and verify its acceptance scenarios.
- Resolve defects that break progress, controls, camera readability, or save and reload. Record remaining limitations against the candidate.
- Review art, animation, sound, narrative delivery, interface, and readability together in play.
- Run an independent playtest and address major comprehension and usability findings.
- Package the selected desktop target and measure performance and compatibility on a named reference machine.
