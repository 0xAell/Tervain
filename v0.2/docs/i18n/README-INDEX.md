# README Localization Index

The root [`README.md`](../../README.md) is the canonical English document. Translations must preserve its commands, paths, links, proper names, numbers, and measured claims exactly; when documents disagree, the English version wins.

| Locale | Document |
|---|---|
| English (`en`) | [`../../README.md`](../../README.md) |
| 한국어 (`ko_KR`) | [`README.ko_KR.md`](README.ko_KR.md) |
| 日本語 (`ja_JP`) | [`README.ja_JP.md`](README.ja_JP.md) |
| 简体中文 (`zh_CN`) | [`README.zh_CN.md`](README.zh_CN.md) |
| 繁體中文 (`zh_TW`) | [`README.zh_TW.md`](README.zh_TW.md) |
| Español (`es`) | [`README.es.md`](README.es.md) |
| Deutsch (`de_DE`) | [`README.de_DE.md`](README.de_DE.md) |
| Français (`fr_FR`) | [`README.fr_FR.md`](README.fr_FR.md) |
| Português do Brasil (`pt_BR`) | [`README.pt_BR.md`](README.pt_BR.md) |
| Русский (`ru_RU`) | [`README.ru_RU.md`](README.ru_RU.md) |
| Italiano (`it_IT`) | [`README.it_IT.md`](README.it_IT.md) |
| Bahasa Indonesia (`id_ID`) | [`README.id_ID.md`](README.id_ID.md) |
| Türkçe (`tr_TR`) | [`README.tr_TR.md`](README.tr_TR.md) |

Twelve translated documents accompany the English canonical, and the publication claims gate counts them on every publish.

## Update rule

1. Edit the English README first.
2. Copy every changed command, path, link, proper name, number, and claim into all twelve translations. An English change is not finished until the translated set is re-synced.
3. Each translation carries the full language switcher (English first, then all twelve locales, the current one bold and unlinked) and a one-line notice that the English original governs.
4. Keep the section set identical to the English README — same sections, same order, none merged or dropped.
5. Re-run `publish.sh <repo>` before committing: the `translations` and `locale index` claims fail the publish if a locale is missing.
