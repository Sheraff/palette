/**
 * `oracle-upper-bound` — the Phase 3 upper-bound experiment, as a dev-loop module.
 *
 * **Dev-time only. Nothing here ships.** It is given the dev-time oracle's SAM masks and VLM concept
 * labels and asked one question: *with perfect object information, do role assignments become
 * right?* Every plain-code arm has failed the same covers — a face taken as background, a frame
 * stealing the ground, a label-logo colour published, title text not seated as foreground — and the
 * hypothesis under test is that the missing piece is object perception, not colour statistics.
 *
 * Pipeline: decode (native) → masks → regions and pigments → **residual = image − (subject ∪ text ∪
 * badge)** → **Arm B's field reader run on the residual pixels only** → seating over the
 * contract-feasible set with the oracle's choice sequence (Arm B's `seating.ts`, T1/T2 replaced by
 * O1–O3, badge colours barred from every seat) → guide stop → contract validation, hard mode,
 * source support included.
 *
 * **The claim under test, corrected 2026-08-30.** The first version of this arm assumed the residual
 * *was* the background and read its colour. That is ruling R-3, and `RESIDUAL_PURITY_VERDICT.md`
 * measured it and did not adopt it, twice (pure-field 0.24 then 0.40–0.56 against a 0.75 bar; the
 * reviewer's own words: *"mostly field with a flame/caption left in it"*). The claim is now the
 * narrower and genuinely new one: **with the figure removed, does the existing field reader find the
 * ground?** Nothing asserts that a residual pixel is field; `field.ts`'s robust fit decides, and its
 * rejections are what `isFigure` reads.
 *
 * Everything about the *contract* — feasibility, the relaxation ladder, exact-pixel publication,
 * validation — is Arm B's, copied with provenance, so a difference between the two arms' palettes on
 * one cover is a difference in evidence and not in machinery.
 */

import { resolve } from "node:path"
import { CONTRACT_VERSION, FOREGROUND_ACCENT_SEPARATION_DISTANCE } from "../../../src/contract/constants.ts"
import { colorFromRgb, okLabDistance, rgbToOkLab, sameColorBar } from "../../../src/contract/color.ts"
import { DEFAULT_CONTRAST_PARAMETERS, resolveContrastParameters, validatePalette } from "../../../src/contract/invariants.ts"
import type { GradientStop, Palette, PixelAccessor, Rgb8, Violation } from "../../../src/contract/types.ts"
import { hashFileBytes } from "../../../src/devloop/code-version.ts"
import type { CandidatePalette } from "../../../src/devloop/types.ts"
import { readField, type FieldReading } from "./field.ts"
import { guideStop, type GuideStopReport } from "./gradient/guide-stop.ts"
import { occupancyOf } from "./gradient/occupancy.ts"
import { loadMaskRun, type MaskedCover } from "./masks.ts"
import { ALGORITHM_VERSION, MASK_RUN_PATH, PREPROCESSING_VERSION } from "./oracle-constants.ts"
import { decodeImage, unpack, type DecodedImage } from "./pipeline.ts"
import { V3_ROOT } from "./paths.ts"
import { readRegions, type Pigment, type RegionReading } from "./regions.ts"
import { seat, type SeatingResult } from "./seating.ts"

export const candidateId = "oracle-upper-bound"

export type Timings = Readonly<Record<string, number>>

export type WhyLine = Readonly<{ role: "background" | "surface" | "foreground" | "accent"; group: string; labels: readonly string[]; areaFraction: number; note: string }>

export type Diagnostics = Readonly<{
	palette: Palette
	violations: readonly Violation[]
	image: DecodedImage
	cover: MaskedCover
	regions: RegionReading
	field: FieldReading
	seating: SeatingResult
	guideStop: GuideStopReport | null
	why: readonly WhyLine[]
	/** How the foreground seat was reached — the text-leak fallback counter. */
	foregroundSource: "text-mask" | "fallback-no-text-pigment" | "fallback-text-infeasible" | "escape"
	masksUsed: readonly { concept: string; label: string; group: string; areaFraction: number }[]
	timings: Timings
}>

let cachedRun: Map<string, MaskedCover> | null = null
let cachedPath: string | null = null

/**
 * Point the arm at a different SAM run (a second production pass over the covers eval-142 misses).
 * Resets the cache; call before the first `paletteWithDiagnostics`. Path is relative to `research/v3`.
 */
export function useMaskRun(runPath: string): void {
	cachedRun = null
	cachedPath = runPath
}

/** The mask run, loaded once per process. `runPath` is relative to `research/v3`. */
export function maskRun(runPath: string = cachedPath ?? MASK_RUN_PATH): Map<string, MaskedCover> {
	if (cachedRun === null) {
		cachedRun = loadMaskRun(resolve(V3_ROOT, runPath))
		cachedPath = runPath
	}
	return cachedRun
}

function accessorOf(image: DecodedImage): PixelAccessor {
	return { width: image.width, height: image.height, getPixel: (x, y) => unpack(image.packed[y * image.width + x]) }
}

export async function paletteWithDiagnostics(imagePath: string, imageId?: string): Promise<Diagnostics> {
	const timings: Record<string, number> = {}
	const tick = (label: string, started: number): void => {
		timings[label] = (timings[label] ?? 0) + (performance.now() - started)
	}

	let started = performance.now()
	const run = maskRun()
	const key = imageId ?? imagePath.split("/").pop() ?? imagePath
	const cover = run.get(key) ?? [...run.values()].find((entry) => entry.imagePath === imagePath || entry.imageId === key)
	if (cover === undefined) throw new Error(`no oracle masks for ${imagePath} — this arm cannot run without them`)
	tick("masks", started)

	started = performance.now()
	const image = await decodeImage(imagePath)
	const inputContentHash = await hashFileBytes(imagePath)
	tick("decode", started)

	started = performance.now()
	const regions = readRegions(image, cover)
	tick("regions", started)

	started = performance.now()
	const field = readField(image, regions.residualMask, regions.pigments, regions.pigmentOfPixel)
	tick("field", started)

	started = performance.now()
	const present = new Set<number>(image.packed)
	const textPigments = regions.pigments.filter((pigment) => pigment.group === "text").map((pigment) => pigment.id)
	const seating = seat(field, regions.pigments, textPigments, (rgb) => !present.has((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]))
	tick("seating", started)

	// Guide stop (P2 machinery, via Arm B), only on a published ramp: candidates are ground pigments.
	started = performance.now()
	let stops: GradientStop[] = seating.seating.stops.slice()
	let guide: GuideStopReport | null = null
	const publishesRamp = seating.seating.form === "ramp" && !seating.seating.surfaceCollapsed
	if (publishesRamp) {
		const candidates = regions.pigments.filter((pigment) => pigment.group === "residual").map((pigment) => ({ nodeId: pigment.id, rgb: pigment.repr }))
		const guided = guideStop({ stops: [stops[0], stops[1]], occupancy: occupancyOf(image.packed), candidates })
		stops = guided.stops
		guide = guided.report
	}
	tick("guide-stop", started)

	const s = seating.seating
	const bgRgb = s.background
	let sfRgb = s.surfaceCollapsed ? bgRgb : s.surface
	const fgRgb = s.foreground
	let acRgb = s.accentCollapsed ? fgRgb : s.accent
	// No downscale anywhere in this arm, so every seat is already a native pixel and nothing is
	// snapped. The two collapse checks are kept because two pigments from *different groups* can be
	// distinct as populations and inside the bar as colours; the contract's only legal answer is the
	// sanctioned collapse, declared. (Arm B's `candidate.ts`, same code, same reason.)
	let surfaceCollapsed = s.surfaceCollapsed
	let accentCollapsed = s.accentCollapsed
	if (!surfaceCollapsed && okLabDistance(rgbToOkLab(sfRgb), rgbToOkLab(bgRgb)) < sameColorBar(colorFromRgb(sfRgb), colorFromRgb(bgRgb))) {
		sfRgb = bgRgb
		surfaceCollapsed = true
	}
	if (!accentCollapsed && okLabDistance(rgbToOkLab(acRgb), rgbToOkLab(fgRgb)) < Math.max(sameColorBar(colorFromRgb(acRgb), colorFromRgb(fgRgb)), FOREGROUND_ACCENT_SEPARATION_DISTANCE)) {
		acRgb = fgRgb
		accentCollapsed = true
	}

	const background = colorFromRgb(bgRgb)
	const surface = colorFromRgb(sfRgb)
	const foreground = colorFromRgb(fgRgb)
	const accent = colorFromRgb(acRgb)
	const palette: Palette = {
		contractVersion: CONTRACT_VERSION,
		roles: { background, surface, foreground, accent },
		gradient: publishesRamp && !surfaceCollapsed ? { stops: stops as unknown as readonly [GradientStop, GradientStop, ...GradientStop[]] } : null,
		collapse: { surfaceCollapsed, accentCollapsed },
		escape: s.escape ? { role: s.escape.role, color: s.escape.color as never } : null,
		contrast: resolveContrastParameters(DEFAULT_CONTRAST_PARAMETERS),
		metadata: {
			algorithmVersion: ALGORITHM_VERSION,
			preprocessingVersion: PREPROCESSING_VERSION,
			inputContentHash,
			sourceRendition: { path: imagePath, width: image.width, height: image.height, format: image.format },
			processedSize: { width: image.width, height: image.height },
		},
	}

	started = performance.now()
	const validation = validatePalette(palette, { source: accessorOf(image) })
	tick("validate", started)

	const byId = new Map<number, Pigment>(regions.pigments.map((pigment) => [pigment.id, pigment]))
	const line = (role: WhyLine["role"], id: number, note: string): WhyLine => {
		const pigment = byId.get(id)
		return { role, group: pigment?.group ?? "—", labels: pigment?.labels ?? [], areaFraction: pigment?.areaFraction ?? 0, note }
	}
	// How the foreground seat was actually reached — the number the text leak makes worth counting.
	const foregroundGroup = byId.get(s.foregroundPigment)?.group ?? "—"
	const textPigmentCount = regions.pigments.filter((pigment) => pigment.group === "text").length
	const foregroundSource: "text-mask" | "fallback-no-text-pigment" | "fallback-text-infeasible" | "escape" = s.escape
		? "escape"
		: foregroundGroup === "text"
			? "text-mask"
			: textPigmentCount === 0
				? "fallback-no-text-pigment"
				: "fallback-text-infeasible"
	const fallbackNote: Readonly<Record<typeof foregroundSource, string>> = {
		"text-mask": "dominant colour of the text masks, largest text first",
		"fallback-no-text-pigment": `no text colour survived to be a candidate — ${regions.diagnostics.textMasksFired} text mask(s) cleared the run's cut and none carried a colour above the pigment area floor (the known text-below-cut leak) — Arm B's rule chose the seat`,
		"fallback-text-infeasible": `${textPigmentCount} text colour(s) present but none contract-feasible against this field — Arm B's rule chose the seat`,
		escape: "escape literal (nothing else was feasible)",
	}
	const rejected = 1 - field.diagnostics.explainedFraction
	const why: WhyLine[] = [
		line("background", s.backgroundPigment, `field reader on the residual (${(regions.residualFraction * 100).toFixed(1)}% of the cover survived subtraction, relaxation ${regions.diagnostics.residualRelaxation}); the fit explained ${(field.diagnostics.explainedFraction * 100).toFixed(1)}% of it and rejected ${(rejected * 100).toFixed(1)}% as leftover figure; form ${s.form}`),
		line("surface", s.surfacePigment, surfaceCollapsed ? "collapsed onto the background" : `second field colour from the same fit, form ${s.form}`),
		line("foreground", s.foregroundPigment, fallbackNote[foregroundSource]),
		line("accent", s.accentPigment, accentCollapsed ? "collapsed: no subject-mask colour was both distinct and contract-feasible" : "most salient subject-mask colour (area × distance from background); badge colours barred from every seat"),
	]

	const masksUsed = cover.regions.map((region) => ({ concept: region.concept, label: region.label, group: "", areaFraction: region.areaFraction }))

	return { palette, violations: validation.violations, image, cover, regions, field, seating, guideStop: guide, why, foregroundSource, masksUsed, timings }
}

export const paletteOf: CandidatePalette = async (imagePath) => (await paletteWithDiagnostics(imagePath)).palette
