// PROVENANCE: copied from Arm B worktree .worktrees/b-tree-first (branch proto3/b-tree-first, commit 8bd84622)
// source: research/v3/prototypes/b-tree-first/src/seating.ts — verbatim unless an "O-EDIT" comment says otherwise.
/**
 * **The seating — the whole palette as one decision** (proposal §2.10).
 *
 * The field form fixes background, surface and the gradient boolean. What remains free is which
 * pigments take the two ink seats and whether the accent collapses. Σ, the feasible set, is every
 * such seating the contract permits: exact artwork pixels (every pigment colour is one), every
 * published pair distinct above `sameColorBar(pair)` (fg↔accent above the contract's own separation
 * distance), the foreground clearing `minTextContrast` as a **minimum over the whole rendered
 * ramp**, the accent clearing its **conjunctive** floor over the ramp (APCA and functional colour
 * distance both failing at the same ramp point is the only failure), collapses exact and declared.
 *
 * Σ is enumerated, never repaired. Feasibility factorises: each pigment is checked once as a
 * foreground and once as an accent against the fixed field pair and its ramp (unary), then pairs are
 * checked for fg↔accent separation (binary, cheap).
 *
 * **The choice within Σ is a fixed non-compensatory sequence** — each test eliminates or is
 * indifferent, a test that would empty the set is skipped, no test can overturn one above it:
 *
 * **O-EDIT — `badge` colours are barred from every seat before any test runs** (`isPublishable`).
 *
 * **O-EDIT — the choice sequence is the oracle's, not Arm B's.** Arm B's T1 (prefer figure
 * pigments) and T2 (prefer a pigment carrying a text group) are replaced by three tests that read
 * the masks directly; T3–T6 are Arm B's, verbatim, and decide only what the oracle leaves open.
 *
 *  O1 text: prefer a foreground that is a `text` mask colour. A preference, not a wall — when no
 *     text colour is contract-feasible the seat falls back to whatever is, which is Arm B's rule.
 *  O2 largest text first: among text colours, the one inking the most text area.
 *  O3 salience: among accents (already restricted to `subject` masks — see the enumeration below),
 *     area × distance-from-background in bar units. Collapse scores 0, so any feasible eligible
 *     accent outranks it and collapse fires exactly when nothing eligible is feasible.
 *  T3 identity coverage: maximise the count of distinct pigments among the four seats.
 *  T4 presence: maximise the minimum persistence-stand-in among the seated figure pigments.
 *  T5 prominence: maximise total area + ink of the seated pigments (ink is 0 in this arm).
 *  T6 determinism: lowest packed RGB of (fg, accent).
 *
 * The build review's observations are recorded, not argued away: with bg and surface fixed, T3 is
 * 4 for almost every non-collapsed seating, so it prices twins and collapse and little else; T4 is
 * a max over members and so a per-patch extremum. `decidedBy` in the diagnostics says which test
 * actually separated the winner from the runner-up, so the reviewer round can see where the decision
 * really lives.
 *
 * **Relaxation** when Σ is empty: ramp → two-block → flat (surface collapses), then accent collapses,
 * then the declared escape. The field relaxes first because a wrong background poisons the grade.
 */

import { colorFromRgb, okLabDistance, sameColorBar } from "../../../src/contract/color.ts"
import { ACCENT_FUNCTIONAL_DISTANCE, EPSILON_ACCENT_RAW, EPSILON_TEXT_RAW, FOREGROUND_ACCENT_SEPARATION_DISTANCE } from "../../../src/contract/constants.ts"
import { apcaRaw } from "../../../src/contract/color.ts"
import { firstInvisibleAccentOnRamp, minRawContrastOverRamp, sampleRamp } from "../../../src/contract/ramp.ts"

/**
 * Coarse ramp scan used only to *skip* the contract's full 2048+4096-sample scan when the answer is
 * not close. `[UNCALIBRATED]` — cost guards; a pigment within `COARSE_MARGIN_RAW` raw APCA units of
 * the floor at the coarse scan always gets the full scan, so no feasibility verdict rests on these.
 */
const COARSE_RAMP_SAMPLES = 64
const COARSE_MARGIN_RAW = 1.0
import type { GradientStop, Rgb8 } from "../../../src/contract/types.ts"
import type { FieldForm, FieldReading } from "./field.ts"
import { ACCENT_ELIGIBLE, NEVER_PUBLISHED } from "./concepts.ts"
import type { Pigment } from "./regions.ts"

export type Seating = Readonly<{
	form: FieldForm
	background: Rgb8
	surface: Rgb8
	foreground: Rgb8
	accent: Rgb8
	backgroundPigment: number
	surfacePigment: number
	foregroundPigment: number
	/** -1 when collapsed onto the foreground. */
	accentPigment: number
	surfaceCollapsed: boolean
	accentCollapsed: boolean
	escape: null | { role: "foreground"; color: "#ffffff" | "#000000" }
	stops: readonly GradientStop[]
}>

export type SeatingResult = Readonly<{
	seating: Seating
	diagnostics: Readonly<{
		feasibleCount: number
		relaxations: readonly string[]
		decidedBy: string
		textPigments: readonly number[]
		figurePigments: number
	}>
}>

type Candidate = {
	fg: number
	accent: number // -1 = collapsed
	/** O1 — the foreground is a `text` colour. */
	o1: number
	/** O2 — how much text that colour actually inks (largest text first). */
	o2: number
	/** O3 — the accent's salience among the subject masks; 0 when the accent collapses. */
	o3: number
	t3: number
	t4: number
	t5: number
	t6: number
}

function packedOf(rgb: Rgb8): number {
	return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
}

/**
 * Arm B's rule, restored: a pigment is figure when the majority of its pixels is what the fit
 * rejected. It is **not** "outside the residual" — R-3 is not adopted, so mask membership is not a
 * figure/field verdict and the fit's own residuals are.
 */
export function isFigure(pigment: Pigment): boolean {
	return pigment.figureFraction > 0.5
}

/** O-EDIT: only `subject` colours may take the accent seat. */
export function isAccentEligible(pigment: Pigment): boolean {
	return (ACCENT_ELIGIBLE as readonly string[]).includes(pigment.group)
}

/**
 * O-EDIT: a `badge` colour — label logo, emblem, sticker, watermark, parental-advisory mark,
 * barcode — takes **no** seat at all. It is added-on branding, not the artwork's colour, and the
 * reviewer has complained about one reaching both the accent and the surface.
 */
export function isPublishable(pigment: Pigment): boolean {
	return !(NEVER_PUBLISHED as readonly string[]).includes(pigment.group)
}

function fieldOf(reading: FieldReading, form: FieldForm): { background: Rgb8; surface: Rgb8; backgroundPigment: number; surfacePigment: number; collapsed: boolean } {
	if (form === "ramp" && reading.ramp) return { ...reading.ramp, collapsed: false }
	if (form === "two-block" && reading.twoBlock) return { ...reading.twoBlock, collapsed: false }
	return { background: reading.flat.background, surface: reading.flat.background, backgroundPigment: reading.flat.backgroundPigment, surfacePigment: reading.flat.backgroundPigment, collapsed: true }
}

export function seat(
	reading: FieldReading,
	pigments: readonly Pigment[],
	/** Pigment ids carrying a coherent text group, from `text.ts`. */
	textPigments: readonly number[],
	/** Whether a literal is absent from the artwork (for the escape). */
	isAbsentFromArtwork: (rgb: Rgb8) => boolean,
): SeatingResult {
	const relaxations: string[] = []
	const textSet = new Set(textPigments)
	const figurePigments = pigments.filter(isFigure).length

	for (const form of reading.forms) {
		const field = fieldOf(reading, form)
		const stops: GradientStop[] = [
			{ color: colorFromRgb(field.background), position: 0 },
			{ color: colorFromRgb(field.surface), position: 1 },
		]
		const bgColor = colorFromRgb(field.background)
		const sfColor = colorFromRgb(field.surface)

		// Unary feasibility. Eligibility ordering (P2's antialias rule, zero constants): pigments with
		// an interior pixel are tried first; pigments that only trace boundaries are admitted only when
		// no interior pigment yields a feasible seating — a level, not a wall.
		const fgOk: boolean[] = new Array(pigments.length).fill(false)
		const acOk: boolean[] = new Array(pigments.length).fill(false)
		const coarse = sampleRamp(stops, COARSE_RAMP_SAMPLES)
		const measure = (pigment: Pigment): void => {
			if (!isPublishable(pigment)) return
			const color = colorFromRgb(pigment.repr)
			const distinctFromField =
				okLabDistance(pigment.reprLab, rgbLab(field.background)) >= sameColorBar(color, bgColor) &&
				(field.collapsed || okLabDistance(pigment.reprLab, rgbLab(field.surface)) >= sameColorBar(color, sfColor))
			if (!distinctFromField) return
			// Coarse scan first (the contract's own sampler at a low count); the full scan runs only
			// when the coarse minimum sits within one raw unit of the floor.
			let coarseMin = Number.POSITIVE_INFINITY
			for (const sample of coarse) coarseMin = Math.min(coarseMin, Math.abs(apcaRaw(pigment.repr, sample.color.rgb)))
			let fg: boolean
			if (coarseMin >= EPSILON_TEXT_RAW + COARSE_MARGIN_RAW) fg = true
			else if (coarseMin < EPSILON_TEXT_RAW - COARSE_MARGIN_RAW) fg = false
			else {
				const extremum = minRawContrastOverRamp(color, stops)
				fg = extremum !== null && Number.isFinite(extremum.raw) && Math.abs(extremum.raw) >= EPSILON_TEXT_RAW
			}
			fgOk[pigment.id] = fg
			// Accent: the conjunction can only fail where |raw| < ε_accent; if the coarse minimum clears
			// the floor by the margin, the accent is functional everywhere.
			if (coarseMin >= EPSILON_ACCENT_RAW + COARSE_MARGIN_RAW) acOk[pigment.id] = true
			else acOk[pigment.id] = firstInvisibleAccentOnRamp(color, stops, EPSILON_ACCENT_RAW, ACCENT_FUNCTIONAL_DISTANCE) === null
		}
		for (const pigment of pigments) if (pigment.hasInterior) measure(pigment)
		if (!pigments.some((pigment) => fgOk[pigment.id])) for (const pigment of pigments) if (!pigment.hasInterior) measure(pigment)

		// Candidates.
		const candidates: Candidate[] = []
		const backgroundLab = rgbLab(field.background)
		const salienceOf = (pigment: Pigment): number =>
			pigment.areaFraction * (okLabDistance(pigment.reprLab, backgroundLab) / sameColorBar(colorFromRgb(pigment.repr), bgColor))
		for (const fg of pigments) {
			if (!fgOk[fg.id] || !isPublishable(fg)) continue
			const fgColor = colorFromRgb(fg.repr)
			const fgSeats = [field.backgroundPigment, field.surfacePigment, fg.id]
			const push = (accent: Pigment | null): void => {
				const seats = accent ? [...fgSeats, accent.id] : fgSeats
				const distinct = new Set(seats).size
				const figureSeated = [fg, ...(accent ? [accent] : [])]
				const o1 = fg.group === "text" ? 1 : 0
				const o2 = fg.textAreaFraction
				const o3 = accent ? salienceOf(accent) : 0
				const t4 = Math.min(...figureSeated.map((pigment) => pigment.persistenceBars))
				const t5 = figureSeated.reduce((sum, pigment) => sum + pigment.areaFraction + pigment.inkFraction, 0)
				const t6 = -(packedOf(fg.repr) * 16777216 + (accent ? packedOf(accent.repr) : 0))
				candidates.push({ fg: fg.id, accent: accent ? accent.id : -1, o1, o2, o3, t3: distinct, t4, t5, t6 })
			}
			push(null)
			for (const accent of pigments) {
				if (accent.id === fg.id || !acOk[accent.id]) continue
				// O-EDIT: the accent seat is reachable only from a subject mask. A colour that lives
				// only in a label logo, a watermark, a parental-advisory badge or a frame is not an
				// accent — that is the Phase 2 complaint this arm is built against — and a colour that
				// lives only in the ground is a field colour, not an accent.
				if (!isAccentEligible(accent) || !isPublishable(accent)) continue
				if (okLabDistance(accent.reprLab, fg.reprLab) < Math.max(FOREGROUND_ACCENT_SEPARATION_DISTANCE, sameColorBar(colorFromRgb(accent.repr), fgColor))) continue
				push(accent)
			}
		}
		if (candidates.length === 0) {
			relaxations.push(`no feasible seating under ${form}`)
			continue
		}

		// Non-compensatory sequence: T1 ≥, T2 ≥, T3 ≥, T4 ≥, T5 ≥, T6 ≥ (all larger-is-better).
		const keys: (keyof Candidate)[] = ["o1", "o2", "o3", "t3", "t4", "t5", "t6"]
		let decidedBy = "T6"
		candidates.sort((first, second) => {
			for (const key of keys) {
				const delta = (second[key] as number) - (first[key] as number)
				if (delta !== 0) return delta
			}
			return 0
		})
		const winner = candidates[0]
		if (candidates.length > 1) {
			const runner = candidates[1]
			for (const key of keys) {
				if (winner[key] !== runner[key]) {
					decidedBy = key.toUpperCase()
					break
				}
			}
		} else decidedBy = "only-candidate"

		const fg = pigments[winner.fg]
		const accent = winner.accent === -1 ? null : pigments[winner.accent]
		if (accent === null) relaxations.push("accent collapsed (no feasible distinct accent outranked collapse)")
		return {
			seating: {
				form,
				background: field.background,
				surface: field.surface,
				foreground: fg.repr,
				accent: accent ? accent.repr : fg.repr,
				backgroundPigment: field.backgroundPigment,
				surfacePigment: field.surfacePigment,
				foregroundPigment: fg.id,
				accentPigment: accent ? accent.id : -1,
				surfaceCollapsed: field.collapsed,
				accentCollapsed: accent === null,
				escape: null,
				stops,
			},
			diagnostics: { feasibleCount: candidates.length, relaxations, decidedBy, textPigments, figurePigments },
		}
	}

	// Escape: flat field, foreground = whichever literal is absent and clears the floor better.
	const field = fieldOf(reading, "flat")
	const stops: GradientStop[] = [
		{ color: colorFromRgb(field.background), position: 0 },
		{ color: colorFromRgb(field.background), position: 1 },
	]
	const options: ("#ffffff" | "#000000")[] = ["#ffffff", "#000000"]
	let best: { color: "#ffffff" | "#000000"; rgb: Rgb8; raw: number } | null = null
	for (const literal of options) {
		const rgb: Rgb8 = literal === "#ffffff" ? [255, 255, 255] : [0, 0, 0]
		if (!isAbsentFromArtwork(rgb)) continue
		const extremum = minRawContrastOverRamp(colorFromRgb(rgb), stops)
		const raw = extremum ? Math.abs(extremum.raw) : 0
		if (best === null || raw > best.raw) best = { color: literal, rgb, raw }
	}
	relaxations.push("escape")
	if (best === null) {
		// Both literals present in the artwork: publish the flat field with the foreground as the
		// literal-coloured pigment that clears best — the contract will report what it reports.
		const white: Rgb8 = [255, 255, 255]
		best = { color: "#ffffff", rgb: white, raw: 0 }
	}
	return {
		seating: {
			form: "flat",
			background: field.background,
			surface: field.background,
			foreground: best.rgb,
			accent: best.rgb,
			backgroundPigment: field.backgroundPigment,
			surfacePigment: field.backgroundPigment,
			foregroundPigment: -1,
			accentPigment: -1,
			surfaceCollapsed: true,
			accentCollapsed: true,
			escape: { role: "foreground", color: best.color },
			stops,
		},
		diagnostics: { feasibleCount: 0, relaxations, decidedBy: "escape", textPigments, figurePigments },
	}
}

import { rgbToOkLab } from "../../../src/contract/color.ts"
import type { OkLab } from "../../../src/contract/types.ts"
// No module-level cache: the robustness harness runs ~1,200 covers in one process and an unbounded
// per-colour Map ran it out of heap. Two calls per field form is nothing.
function rgbLab(rgb: Rgb8): OkLab {
	return rgbToOkLab(rgb)
}
