PASS  items.json parses as an array of 8 — 8 items
PASS  8 unique itemIds
PASS  every itemId is a server-legal id token
PASS  every itemId is a full 40-hex (sharded) or 32-hex (music-artworks) stem
PASS  every hex matches ^#[0-9a-f]{6}$ — 34 hexes checked, bad: none
PASS  every imagePath exists under the MAIN checkout — 8/8 resolve
PASS  no imagePath is absolute
PASS  every itemId is its imagePath's filename stem
PASS  gradient ends are background -> surface — 1 gradient items
PASS  gradient positions in [0,1] and strictly increasing at 6 dp
PASS  gradient ends sit at 0 and 1
PASS  gradient stop counts within 2..4
PASS  no gradient carries a non-string geometry
PASS  every item has both collapse booleans and required fields
PASS  collapse flags agree with hex equality (surface~background, accent~foreground)
PASS  items.json items carry exactly the 5 push keys
PASS  fingerprint is uniform and names b-tree-first-0.1.0-m1 at bc5ce47e, dirty false
PASS  render-data has one entry per itemId
PASS  every render entry has 4 named roles in order
PASS  render hexes and collapse flags match items.json verbatim
PASS  render names are the current colornames-oklab output
PASS  fieldCss is the pinned renderer's output for every item
PASS  render entries carry exactly roles/gradient/fieldCss
PASS  no diagnostics / mechanism labels / version labels in any served field — clean
PASS  the "E2" mechanism label, word-bounded and case-sensitive
PASS  "e2" over the served colour NAMES only (hex-free text) — names: 30 words
PASS  parseCalibrationBatch OK: 8 items, purpose calibration
PASS  round-trip identical (palettes byte-identical after parse)

--- served-name notes (not checks) ---
NOTE  24 distinct names over 32 served role names
NOTE  cross-item name collision: "Pitch Black" on items 1, 3, 7 (hexes #000000, #010000)
NOTE  ONE NAME, TWO DIFFERENT HEXES: "Pitch Black" -> #000000, #010000
NOTE  ONE NAME, TWO DIFFERENT HEXES: "Iron Black" -> #131112, #161417

ALL CHECKS PASSED
