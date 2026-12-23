# Choukihaku — December 21, 2026

The official announcement published December 21 covers **UR/LG 趙季伯**, arriving
with the Ver8.10.0 maintenance on December 23 (game `publicTime` 1798002600 =
2026-12-23 14:10 JST). Owner request (2026-12-21): add him from the
announcement. The site has no per-character release gate, so he is treated like
the November 23 Choukatsu/Maikou additions.

- [Announcement](https://www.kingdomran.jp/info/urlg_choukihaku)
- Exact source/provenance: `data/source/announced_characters_2026-12-21.json`.

## Source snapshot

Local acquisition `v8.9.0_20261209_c711bc53` from `C:\kingdom_data\decrypted`. It
already holds the new general rows, name, ruby reading and normal abilities, but
**not** his CW kit: `mstUnionConquestGenerals` 267 still carries generic
placeholder skill 1.

## Identity

| Character | Character ID | Published general IDs | Classification |
|---|---:|---|---|
| Choukihaku / 趙季伯 / تشوكيهاكو | 267 | UR 565, LG 566 | Zhao, Shield (attributeId 3), no affiliation |

The reading ちょうきはく comes from the exact general/ruby STBL join. Initial
rarity is UR (lowest `rarityId` 4); no CW max-stat row exists yet, so the
simulator uses the UR fallback (`stats_fallback_rarity: "UR"`).

## CW skills

Names and descriptions were copied verbatim from the announcement, with effect
rows in the site's existing shapes. The rows started as `pending_source`; the
Ver8.10.0 master (`v8.10.0_20261223_a9cfa135`) assigns character 267 skills 906,
907 and 389 (text IDs 905, 906, 389) with identical text, so all three are now
**exact**:

| Slot | Skill | Type | Rows |
|---:|---|---|---|
| 1 | 体力回復【赤象】 HP Recovery [Red Elephant] | Strategy | Surviving Ally [Zhao] HP Recovery 20%; Ally [Zhao] "Poison" Resistance 30% |
| 2 | 豊衣足食 Well Fed and Clothed | Strategy | Surviving Ally [Zhao] HP Recovery 30%; Ally [Zhao] "Poison" Resistance 50%; Ally [Zhao] Status Effect Immunity (excl. Provoke), 1 time |
| 3 | 体力強化・特大改【盾兵】 | Internal Affairs | Ally [Shield] Max HP Up 22.8% in CW, even when not deployed |

Slot 3 is the shared canonical skill 389 (Ouken, Keibin). No new effect shape was
needed: every row already renders in JA/AR/FR.

## Buff Tracker

| Source | Category | Stat | Value | Evidence |
|---|---|---|---:|---|
| Choukihaku | Zhao | DEF | 5% | normal ability 1356 争覇防御力強化【趙】, UR general 565 slot 4 (LG 566 same), field 84, `effectLvB` 50000 |
| Choukihaku | Shield | HP | 22.8% | CW skill slot 3 (announcement; same value as Ouken/Keibin) |

Each source has a new ownership UUID; old saves leave them unowned. No ura row
is listed: generals 565/566 have no `mstUnitSecondSkillGenerals` binding yet.

## Artwork

The banner is the official **LG** card (313×440 PNG from the announcement, SHA-256
recorded), the highest form, as for Roen, Chouyou and Koujun.

The icon is the native LG icon from the Ver8.10.0 data (`v8.10.0_20261223_a9cfa135`):
LG general 566 -> asset 670 -> design 235, image 2 -> `character/icon/cg235_i02.png`,
converted losslessly to `public/icons/Choukihaku.webp` (120×120, RGBA pixels
identical). Before December 23 design 235 was not in the data, so the portrait used
the card.

Owner request: upscale to the standard banner size. Most banners are 626×880, so
the card was upscaled ×4 with Real-ESRGAN `realesrgan-x4plus-anime` (RGB, with
transparent pixels inpainted first; alpha via Lanczos) and Lanczos-downsampled to
626×880 (exactly 2×), then saved as WebP q90. This differs from the earlier
small-source convention (lossless 313×440 copies). The thumbnail is 320×450 WebP
q82, as `scripts/gen_optimized_images.py` makes them. The OG card was generated
for this general only, with the same template.
