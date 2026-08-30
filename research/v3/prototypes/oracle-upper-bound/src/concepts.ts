/**
 * **Concept → role evidence.** The SAM run names 25 concepts, 8 of them fixed
 * (`letter`, `lettering`, `words`, `display-text`, `person`, `face`, `emblem`, `sticker`) and the
 * rest dynamic tags (`dyn-noun-1..8`, `dyn-animal`, `dyn-vehicle`, `dyn-building`, `dyn-object`,
 * `dyn-watermark`) standing for one of **289 distinct VLM nouns** measured across the 142 covers.
 * This file is the whole of the arm's interpretation of that vocabulary.
 *
 * Five groups, and each one is a role rule from the brief:
 *
 *  - `text` — foreground evidence, and removed from the ground.
 *  - `badge` — a label logo, a watermark, a parental-advisory mark, a barcode. Removed from the
 *    ground **and barred from the accent**: the Phase 2 complaint the arm is built against is
 *    *"neither Firebrick (accent) nor Eggshell (surface) … are only present in the very small label
 *    logo at the bottom"*.
 *  - `frame` — a frame or a border. Removed from the ground, per the brief; not accent evidence.
 *  - `subject` — a person, a face, a depicted thing. Removed from the ground and **accent-eligible**.
 *  - `scene` — sky, wall, floor, water … The VLM lists these among the artwork's nouns, but they are
 *    what the ground *is*. Removing them would leave no ground at all, so they **stay** in it.
 *
 * `[UNCALIBRATED] — the two watchlists below are this author's reading of the 289-noun vocabulary,
 * not a reviewed taxonomy.* No round has judged them. The scene list is the load-bearing one: it is
 * what keeps a photographic cover from having its whole field classified as figure. The area guard
 * in `regions.ts` is its safety net.
 */

export type ConceptGroup = "text" | "badge" | "frame" | "subject" | "scene"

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
	"parental-advisory": "badge",
	barcode: "badge",
	sticker: "subject",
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

/** VLM nouns that name a **field**, not a figure: these stay inside the ground. */
const SCENE_NOUNS: ReadonlySet<string> = new Set([
	"sky", "cloud", "fog", "smoke", "wall", "floor", "ceiling", "ground", "land", "surface",
	"water", "ocean", "sea", "wave", "liquid", "beach", "sand", "coastline", "pool", "horizon",
	"forest", "grass", "vegetation", "bush", "field", "hill", "mountain", "rock", "city",
	"street", "road", "path", "room", "space", "stage", "shadow", "reflection", "rooftop",
	"tunnel", "basketball court", "sheet", "curtain", "wood", "paper", "gold", "paint", "light",
])

/** VLM nouns that name a frame or a border. */
const FRAME_NOUNS: ReadonlySet<string> = new Set(["frame", "border", "picture frame"])

/** VLM nouns that name added-on branding rather than the artwork. */
const BADGE_NOUNS: ReadonlySet<string> = new Set(["watermark", "logo", "dc logo", "tag", "barcode"])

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
	if (FRAME_NOUNS.has(noun)) return "frame"
	if (SCENE_NOUNS.has(noun)) return "scene"
	return "subject"
}

/** Groups whose pixels are cut out of the ground. `scene` is deliberately absent. */
export const GROUND_EXCLUDED: readonly ConceptGroup[] = ["text", "badge", "frame", "subject"]

/** Groups whose colours may take the accent seat. `badge` and `frame` are deliberately absent. */
export const ACCENT_ELIGIBLE: readonly ConceptGroup[] = ["subject"]

/**
 * Per-pixel precedence when masks overlap: the most specific claim wins. A letter drawn on a face is
 * text, not skin; a logo on a jacket is a badge, not the subject.
 * `[UNCALIBRATED]` — an ordering, not a threshold; no round has judged it.
 */
export const GROUP_PRECEDENCE: readonly ConceptGroup[] = ["text", "badge", "frame", "subject", "scene"]
