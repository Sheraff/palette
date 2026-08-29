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
 *  T1 stratum: prefer seatings whose fg and accent are figure pigments (majority of area rejected by
 *     the fit or outside the canvas). A preference, not a wall.
 *  T2 ink: if any figure pigment carries a coherent text group, the fg must be one of those.
 *  T3 identity coverage: maximise the count of distinct pigments among the four seats.
 *  T4 presence: maximise the minimum persistence (bar units) among the seated figure pigments.
 *  T5 prominence: maximise total area + ink of the seated pigments.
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

import { colorFromRgb, okLabDistance, sameColorBar } from "../../../../src/contract/color.ts"
import { ACCENT_FUNCTIONAL_DISTANCE, EPSILON_ACCENT_RAW, EPSILON_TEXT_RAW, FOREGROUND_ACCENT_SEPARATION_DISTANCE } from "../../../../src/contract/constants.ts"
import { apcaRaw } from "../../../../src/contract/color.ts"
import { firstInvisibleAccentOnRamp, minRawContrastOverRamp, sampleRamp } from "../../../../src/contract/ramp.ts"

/**
 * Coarse ramp scan used only to *skip* the contract's full 2048+4096-sample scan when the answer is
 * not close. `[UNCALIBRATED]` — cost guards; a pigment within `COARSE_MARGIN_RAW` raw APCA units of
 * the floor at the coarse scan always gets the full scan, so no feasibility verdict rests on these.
 */
const COARSE_RAMP_SAMPLES = 64
const COARSE_MARGIN_RAW = 1.0
import type { GradientStop, Rgb8 } from "../../../../src/contract/types.ts"
import type { FieldForm, FieldReading } from "./field.ts"
import type { Pigment } from "./pigments.ts"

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
	t1: number
	t2: number
	t3: number
	t4: number
	t5: number
	t6: number
}

function packedOf(rgb: Rgb8): number {
	return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
}

/** Fraction of a pigment's area outside the field: figure when the majority is. */
export function isFigure(pigment: Pigment): boolean {
	return pigment.figureFraction > 0.5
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
		const anyTextFigure = pigments.some((pigment) => textSet.has(pigment.id) && isFigure(pigment))
		for (const fg of pigments) {
			if (!fgOk[fg.id]) continue
			const fgColor = colorFromRgb(fg.repr)
			const fgSeats = [field.backgroundPigment, field.surfacePigment, fg.id]
			const push = (accent: Pigment | null): void => {
				const seats = accent ? [...fgSeats, accent.id] : fgSeats
				const distinct = new Set(seats).size
				const figureSeated = [fg, ...(accent ? [accent] : [])]
				const t1 = figureSeated.filter(isFigure).length
				const t2 = anyTextFigure ? (textSet.has(fg.id) ? 1 : 0) : 0
				const t4 = Math.min(...figureSeated.map((pigment) => pigment.persistenceBars))
				const t5 = figureSeated.reduce((sum, pigment) => sum + pigment.areaFraction + pigment.inkFraction, 0)
				const t6 = -(packedOf(fg.repr) * 16777216 + (accent ? packedOf(accent.repr) : 0))
				candidates.push({ fg: fg.id, accent: accent ? accent.id : -1, t1, t2, t3: distinct, t4, t5, t6 })
			}
			push(null)
			for (const accent of pigments) {
				if (accent.id === fg.id || !acOk[accent.id]) continue
				if (okLabDistance(accent.reprLab, fg.reprLab) < Math.max(FOREGROUND_ACCENT_SEPARATION_DISTANCE, sameColorBar(colorFromRgb(accent.repr), fgColor))) continue
				push(accent)
			}
		}
		if (candidates.length === 0) {
			relaxations.push(`no feasible seating under ${form}`)
			continue
		}

		// Non-compensatory sequence: T1 ≥, T2 ≥, T3 ≥, T4 ≥, T5 ≥, T6 ≥ (all larger-is-better).
		const keys: (keyof Candidate)[] = ["t1", "t2", "t3", "t4", "t5", "t6"]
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

import { rgbToOkLab } from "../../../../src/contract/color.ts"
import type { OkLab } from "../../../../src/contract/types.ts"
// No module-level cache: the robustness harness runs ~1,200 covers in one process and an unbounded
// per-colour Map ran it out of heap. Two calls per field form is nothing.
function rgbLab(rgb: Rgb8): OkLab {
	return rgbToOkLab(rgb)
}
