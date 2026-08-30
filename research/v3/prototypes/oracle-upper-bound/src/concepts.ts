/**
 * **Concept → role evidence.** The SAM run names 24 concepts that survive its own calibrated cut,
 * some fixed (`letter`, `lettering`, `words`, `display-text`, `person`, `face`, `emblem`, `sticker`,
 * `parental-advisory`, `barcode`, `kanji`, `cjk-script`) and the rest dynamic tags (`dyn-noun-1..8`,
 * `dyn-animal`, `dyn-vehicle`, `dyn-building`, `dyn-object`, `dyn-watermark`) standing for one of
 * **207 distinct VLM nouns** measured across the 142 masked covers.
 *
 * Four groups. Each is a role rule, and each carries the Phase 0 SAM record that set it:
 *
 *  - `text` — foreground evidence, and removed from the residual. **Leaks:** the text arm is known to
 *    lose masks below the calibrated cut (`RESIDUAL_PURITY_VERDICT.md`, "the `text_below_cut` leak
 *    is still undone"), so "no text mask fired" is a common, expected state and the foreground rule
 *    must have a fallback. `candidate.ts` counts how often it fires.
 *  - `badge` — a label logo, an emblem, a sticker, a watermark, a parental-advisory mark, a barcode.
 *    Removed from the residual and **ineligible for every seat**, foreground included. The Phase 2
 *    complaint is *"neither Firebrick (accent) nor Eggshell (surface) … are only present in the very
 *    small label logo at the bottom"*, and the reviewer's SAM mask review says the same of stickers:
 *    *"sometimes 'logo' could be part of the artwork itself, or some sort of added branding"* —
 *    unresolved, so this arm publishes neither.
 *  - `subject` — a person, a face, a depicted thing. Removed from the residual and accent-eligible.
 *  - `scene` — sky, wall, floor, water … The VLM lists these among the artwork's nouns, but they are
 *    what the field *is*. Removing them would leave no residual at all, so they **stay** in it.
 *
 * **There is no `frame` group, deliberately.** SAM sees things, and a frame is not a thing: `frame`
 * appears as a VLM noun on 3 of 142 covers in the raw run and **zero** of those regions clear the
 * calibrated score cut. A concept that never fires is not evidence, and code that never runs is not
 * a tested rule. **The frame-steals-the-ground class stays an algorithmic problem** for the
 * plain-code arms; this experiment says nothing about it.
 *
 * `[UNCALIBRATED] — the noun watchlists below are this author's reading of the 207-noun vocabulary,
 * not a reviewed taxonomy.* No round has judged them. The scene list is the load-bearing one: it is
 * what keeps a photographic cover from having its whole field classified as figure. The
 * residual-area guard in `regions.ts` is its safety net.
 */

export type ConceptGroup = "text" | "badge" | "subject" | "scene"

/** Fixed concepts, straight from the run's static concept set. */
const FIXED: Readonly<Record<string, ConceptGroup>> = {
	words: "text",
	letter: "text",
	lettering: "text",
	"display-text": "text",
	"album-title": "text",
	kanji: "text",
	"cjk-script": "text",
	emblem: "badge",
	logo: "badge",
	sticker: "badge",
	"parental-advisory": "badge",
	barcode: "badge",
	person: "subject",
	face: "subject",
}

/** Dynamic-tag classes that carry their own meaning without consulting the noun. */
const DYNAMIC_TAGS: Readonly<Record<string, ConceptGroup>> = {
	"dyn-watermark": "badge",
	"dyn-animal": "subject",
	"dyn-vehicle": "subject",
	"dyn-building": "subject",
	"dyn-object": "subject",
}

/** VLM nouns that name a **field**, not a figure: these stay inside the residual. */
const SCENE_NOUNS: ReadonlySet<string> = new Set([
	"sky", "cloud", "fog", "smoke", "wall", "floor", "ceiling", "ground", "land", "surface",
	"water", "ocean", "sea", "wave", "liquid", "beach", "sand", "coastline", "pool", "horizon",
	"forest", "grass", "vegetation", "bush", "field", "hill", "mountain", "rock", "city",
	"street", "road", "path", "room", "space", "stage", "shadow", "reflection", "rooftop",
	"tunnel", "basketball court", "sheet", "curtain", "wood", "paper", "gold", "paint", "light",
])

/** VLM nouns that name added-on branding rather than the artwork. */
const BADGE_NOUNS: ReadonlySet<string> = new Set(["watermark", "logo", "dc logo", "tag", "barcode", "sticker"])

/** VLM nouns that are text by another name. */
const TEXT_NOUNS: ReadonlySet<string> = new Set(["name", "number", "graffiti", "digital display", "sign", "banner", "neon_sign"])

export function groupOf(concept: string, label: string): ConceptGroup {
	const fixed = FIXED[concept]
	if (fixed !== undefined) return fixed
	const tagged = DYNAMIC_TAGS[concept]
	if (tagged !== undefined) return tagged
	const noun = label.toLowerCase()
	if (TEXT_NOUNS.has(noun)) return "text"
	if (BADGE_NOUNS.has(noun)) return "badge"
	if (SCENE_NOUNS.has(noun)) return "scene"
	return "subject"
}

/** Groups whose pixels are cut out of the residual before the field reader runs. `scene` is deliberately absent. */
export const RESIDUAL_EXCLUDED: readonly ConceptGroup[] = ["text", "badge", "subject"]

/** Groups whose colours may take the accent seat. */
export const ACCENT_ELIGIBLE: readonly ConceptGroup[] = ["subject"]

/**
 * Groups whose colours may take **no** seat at all. A badge colour is added-on branding, not the
 * artwork's own colour, and publishing one is a recorded reviewer complaint in both directions
 * (accent and surface). Barring it from the foreground too closes the fallback path that let one
 * through in the first version of this arm.
 */
export const NEVER_PUBLISHED: readonly ConceptGroup[] = ["badge"]

/**
 * Per-pixel precedence when masks overlap: the most specific claim wins. A letter drawn on a face is
 * text, not skin; a logo on a jacket is a badge, not the subject.
 * `[UNCALIBRATED]` — an ordering, not a threshold; no round has judged it.
 */
export const GROUP_PRECEDENCE: readonly ConceptGroup[] = ["text", "badge", "subject", "scene"]
