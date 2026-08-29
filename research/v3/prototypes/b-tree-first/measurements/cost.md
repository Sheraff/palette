# Cost — Arm B, milestone 1 (2026-08-29)

Single process, `node --experimental-strip-types`, Apple M3 Max, per-stage wall time from
`tools/run-one.ts`. The 300² and 1280² rows were taken on an otherwise idle machine; the 3000² row
was taken while two other single-threaded jobs ran (noted where it applies).

| cover | size | trees (3 lanes) | retention | patches | pigments | field | marks+text | seating | validate | total |
|---|---|---|---|---|---|---|---|---|---|---|
| `00/…d859a69094` | 300² | 0.13 s | 0.02 | 0.12 | 0.02 | 0.11 | 0.40 | 0.06 | 0.03 | **~0.9 s** |
| demo-20 median | 300² | | | | | | | | | **1.47 s** |
| `music-artworks/d/d/d/ddd8…` | 1280² | 2.03 s | 0.09 | 3.06 | 1.05 | 0.35 | 3.15 | 0.10 | 0.30 | **10.2 s** |
| `music-artworks/0/3/d/03db…` | 3000² | see below | | | | | | | | |

**3000² (9 MP):** the first attempt ran out of a 4 GB heap after 36 s (per-colour `Map` caches in
four stages; a 3000² photograph has millions of distinct triples). Replaced by one shared
per-pixel float32 OKLab table and Map-free cloud construction; palettes byte-identical on demo-20
before/after (`tools/sweep.ts` diff: 0 changed). Second attempt (16 GB heap, CPU profile): see the
row above once it lands — *filled in by the run in `cost-3000.json`*.

**Where the time went before the fixes, and what fixed it** (all rule-preserving):

- `representativeColor` re-derived PaletteColor/hex/OKLab per pair inside `sameColorBar` — 85% of
  CPU at 1280² (`--cpu-prof`). Now `fast-bar.ts`: region bar per triple once, pair bar = max.
- Per-pixel ancestor walk for component clouds — replaced by bucketing pixels by Euler enter time
  so each shape is one contiguous range.
- Per-patch `Map` colour clouds updated per pixel — replaced by one sort of (patch, colour) pairs.
- Complete-linkage member checks on dense antialias clouds — replaced by leader-anchored linkage
  over distinct triples.

**Honest reading:** 1280² at ~10 s is already in the exceptional-justification bracket (SAM at
~6.2 s "counts as slow"). The tree build (2 s for three lanes at 1.6 MP, quasi-linear) is not the
dominant term; patches (per-lane representative colours over ~30k patches) and marks (distance
transforms under the 8×N budget) are. The proposal's mitigation — build the trees on a bounded
copy for *discovery* only and publish exact full-resolution pixels — is designed and not built;
it would also bound the patch and mark counts, which is where the time is.
