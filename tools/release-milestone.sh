#!/usr/bin/env bash
# Invoked by release.yml with the full first-parent history of main.
set -euo pipefail

fail() { echo "$*" >&2; exit 1; }
[[ "$(git rev-parse --is-shallow-repository)" == false ]] || fail "Full main history is required."
mainline=$(git rev-list --first-parent --reverse HEAD)
records=docs/production/milestones
passed() {
  gh run list --workflow pages.yml --branch main --event push --status success \
    --limit 1 --json headSha --jq '.[0].headSha // empty' "$@"
}

publish() {
  local target=$1 number version record tag heading title existing releases
  number=$(awk -v target="$target" '$0 == target { print NR }' <<<"$mainline")
  [[ -n "$number" ]] || fail "The target is not a first-parent commit of main."
  version="0.0.$number"
  record="$records/$version.md"
  tag="v$version"
  [[ -f "$record" && ! -L "$record" ]] || fail "Missing milestone record $record."
  [[ "$(passed --commit "$target")" == "$target" ]] || fail "No successful Pages check for $target."
  # Never move a historical tag or change an existing release, including drafts.
  # An alias can already exist as a lightweight or annotated tag on this commit.
  existing=$(git ls-remote --tags origin "refs/tags/$tag" "refs/tags/$tag^{}")
  if [[ -n "$existing" ]]; then
    local tagged
    tagged=$(awk '/\^\{\}$/ { peeled=$1 } { ref=$1 } END { print peeled ? peeled : ref }' <<<"$existing")
    [[ "$tagged" == "$target" ]] || fail "Tag $tag already identifies another commit."
  fi
  releases=$(gh api --paginate "repos/$GH_REPO/releases?per_page=100" --jq '.[].tag_name')
  if grep -Fxq "$tag" <<<"$releases"; then
    echo "$tag already has a release. Leaving it unchanged."
    return
  fi
  heading=$(head -n 1 "$record")
  [[ "$heading" == "# "?* ]] || fail "Start $record with a level-one heading."
  title=${heading#\# }
  tail -n +2 "$record" > "$RUNNER_TEMP/notes.md"
  gh release create "$tag" --target "$target" --title "Tervain $version — $title" \
    --notes-file "$RUNNER_TEMP/notes.md" --prerelease
}

if [[ "$GITHUB_EVENT_NAME" == push ]]; then
  # The notes can land after the build. Only explicitly added or changed
  # milestone files can publish a release, never an unrelated main commit.
  changed=$(git diff --no-renames --name-only --diff-filter=AM "$BEFORE" HEAD -- "$records/*.md")
  while IFS= read -r record; do
    [[ "$record" =~ ^docs/production/milestones/0\.0\.([1-9][0-9]*)\.md$ ]] || continue
    target=$(sed -n "${BASH_REMATCH[1]}p" <<<"$mainline")
    [[ -n "$target" ]] || fail "$record is beyond the current end of main."
    publish "$target"
  done <<<"$changed"
else
  if [[ -n "${COMMIT:-}" ]]; then
    [[ "$COMMIT" =~ ^[0-9a-fA-F]{7,40}$ ]] || fail "Supply a mainline commit SHA."
    target=$(git rev-parse --verify --end-of-options "$COMMIT^{commit}")
  else
    target=$(passed)
  fi
  [[ -n "$target" ]] || fail "No passed main build found."
  publish "$target"
fi
