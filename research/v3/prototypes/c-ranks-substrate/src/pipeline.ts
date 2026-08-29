/**
 * Arm C pipeline: decode → octave ladder → robust fit → field roles → figure roles → palette,
 * with the contract as a feasible set evaluated *during* selection and a fixed relaxation ladder.
 *
 * ## The election (corrected per `reviews/build-review.md` on ranks-new-substrate)
 *
 * - Foreground: walk the ink ordering's windows most-ink-like first; the first candidate that is
 *   distinct from both field ends (frozen regional bar) and clears `minTextContrast` as a **minimum
 *   over the whole interpolated ramp** (`minRawContrastOverRamp`, never per-stop) is the foreground.
 *   Floor filters, identity picks. Nothing publishes below the floor.
 * - Accent: among the remaining windows' candidates that clear the contract's accent clause (the
 *   **conjunction**: |raw APCA| below ε_accent AND colour distance below
 *   `ACCENT_FUNCTIONAL_DISTANCE` at the same ramp point is a failure), are distinct from both ends,
 *   and sit at least `max(bar, FOREGROUND_ACCENT_SEPARATION_DISTANCE)` from the foreground: order
 *   by separation in ruler units (min over {foreground, ramp}), semiorder at one ruler unit,
 *   ties to the higher ink rank. None → `accentCollapsed` (the accent IS the foreground, exactly).
 * - Relaxation, in this fixed order, entered only when no feasible foreground exists: publish the
 *   field flat (drop the gradient) → collapse the surface → the declared white/black escape at
 *   foreground with the accent collapsed, only if the literal is absent from the artwork.
 * - The published object is validated by the contract (`validatePalette`); a violation naming a
 *   role steps that role's candidate, anything else relaxes. Source support (I2) is deferred, as P3
 *   did: every published colour is an exact pixel by construction, and the raw-share floor is a
 *   measured wall (`GRAFT_INVENTORY` negative result 5).
 */

import { ACCENT_FUNCTIONAL_DISTANCE, CONTRACT_VERSION, FOREGROUND_ACCENT_SEPARATION_DISTANCE } from "../../../src/contract/constants.ts"
import { apcaRaw, colorFromHex, colorFromRgb, okLabFromColor, sameColorBar } from "../../../src/contract/color.ts"
import { DEFAULT_CONTRAST_PARAMETERS, resolveContrastParameters, validatePalette } from "../../../src/contract/invariants.ts"
import { firstInvisibleAccentOnRamp, minRawContrastOverRamp, sampleRamp } from "../../../src/contract/ramp.ts"
import type { GradientStop, NonSourceColorEscape, Palette, PaletteColor, Rgb8 } from "../../../src/contract/types.ts"
import { hashFileBytes } from "../../../src/devloop/code-version.ts"
import { ACCENT_INDIFFERENCE_RULER_UNITS, ALGORITHM_VERSION, PREPROCESSING_VERSION } from "./constants.ts"
import { decodeImage, pixelRgb, type DecodedImage } from "./decode.ts"
import { assertBarAgrees, barBetween, chooseFieldRoles, type FieldRoles } from "./field.ts"
import { computeInkOrdering, inkCandidates, type InkCandidate } from "./figure.ts"
import { fitField, type FieldFit } from "./fit.ts"
import { computeLadderFields, type LadderFields } from "./ladder.ts"
import { labDistance } from "./primitives.ts"

const CONTRAST_FLOORS = resolveContrastParameters(DEFAULT_CONTRAST_PARAMETERS)

export type Intermediates = {
	width: number
	height: number
	eligiblePixels: number
	sigmas: readonly number[]
	meanAgreement: readonly number[]
	fitExplained: number
	fitScale: number
	fitIterations: number
	fitDirection: readonly [number, number]
	bandSize: number
	lowMass: number
	highMass: number
	supportRatio: number
	supportProfile: readonly number[]
	gradientDecided: boolean
	fieldCollapsedDecided: boolean
	noField: boolean
	relaxation: "as-decided" | "flat" | "surface-collapsed" | "escape"
	foregroundWindow: number | null
	accentWindow: number | null
	accentCandidates: number
	accentCollapsed: boolean
	inkWindows: number
	validationSteps: number
	valid: boolean
	violations: string[]
	millis: { decode: number; ladder: number; fit: number; field: number; figure: number; total: number }
}

export type Result = Readonly<{ palette: Palette; intermediates: Intermediates }>

type State = "as-decided" | "flat" | "surface-collapsed"

function stopsFor(image: DecodedImage, field: FieldRoles, state: State): GradientStop[] | null {
	if (state !== "as-decided" || field.collapsed || !field.gradient) return null
	return [
		{ color: colorFromRgb(pixelRgb(image, field.background)), position: 0 },
		{ color: colorFromRgb(pixelRgb(image, field.surface)), position: 1 },
	]
}

/** Minimum |raw APCA| of a subject against the published field: the whole ramp, or the flat ends. */
function minFieldContrast(subject: PaletteColor, anchors: readonly PaletteColor[], stops: GradientStop[] | null): number {
	if (stops !== null) {
		const extremum = minRawContrastOverRamp(subject, stops)
		return extremum === null ? 0 : Math.abs(extremum.raw)
	}
	let min = Number.POSITIVE_INFINITY
	for (const anchor of anchors) min = Math.min(min, Math.abs(apcaRaw(subject.rgb, anchor.rgb)))
	return min
}

/** The contract's accent clause: fails only when BOTH the APCA floor and the functional distance are undershot at one point. */
function accentVisible(accent: PaletteColor, anchors: readonly PaletteColor[], stops: GradientStop[] | null, floor: number): boolean {
	if (stops !== null) {
		return firstInvisibleAccentOnRamp(accent, stops, floor, ACCENT_FUNCTIONAL_DISTANCE) === null
	}
	for (const anchor of anchors) {
		const low = Math.abs(apcaRaw(accent.rgb, anchor.rgb)) < floor
		const al = okLabFromColor(accent)
		const bl = okLabFromColor(anchor)
		const close = Math.hypot(al[0] - bl[0], al[1] - bl[1], al[2] - bl[2]) < ACCENT_FUNCTIONAL_DISTANCE
		if (low && close) return false
	}
	return true
}

/** Separation of a colour from the published field, in multiples of the pair bar (min over the ramp or the ends). */
function fieldSeparationRulerUnits(image: DecodedImage, pixel: number, anchors: readonly number[], stops: GradientStop[] | null): number {
	let min = Number.POSITIVE_INFINITY
	for (const anchor of anchors) {
		min = Math.min(min, labDistance(image.lab, pixel, anchor) / barBetween(image, pixel, anchor))
	}
	if (stops !== null) {
		const subject = colorFromRgb(pixelRgb(image, pixel))
		const sl = okLabFromColor(subject)
		for (const sample of sampleRamp(stops)) {
			const c = sample.color
			const cl = okLabFromColor(c)
			const d = Math.hypot(sl[0] - cl[0], sl[1] - cl[1], sl[2] - cl[2])
			min = Math.min(min, d / sameColorBar(subject, c))
		}
	}
	return min
}

function containsExactly(image: DecodedImage, rgb: Rgb8): boolean {
	for (let i = 0; i < image.eligibleIndices.length; i += 1) {
		const at = image.eligibleIndices[i] * 3
		if (image.rgb[at] === rgb[0] && image.rgb[at + 1] === rgb[1] && image.rgb[at + 2] === rgb[2]) return true
	}
	return false
}

function assemble(
	imagePath: string,
	image: DecodedImage,
	contentHash: string,
	parts: {
		background: number
		surface: number | null
		foreground: number
		accent: number | null
		stops: GradientStop[] | null
		escape: NonSourceColorEscape | null
		escapeColor: PaletteColor | null
	},
): Palette {
	const background = colorFromRgb(pixelRgb(image, parts.background))
	const surface = parts.surface === null ? background : colorFromRgb(pixelRgb(image, parts.surface))
	const foreground = parts.escapeColor ?? colorFromRgb(pixelRgb(image, parts.foreground))
	const accent = parts.accent === null ? foreground : colorFromRgb(pixelRgb(image, parts.accent))
	const surfaceCollapsed = surface.hex === background.hex
	const accentCollapsed = accent.hex === foreground.hex
	let gradient: Palette["gradient"] = null
	if (parts.stops !== null && !surfaceCollapsed) {
		const stops = parts.stops.map((stop, index) => ({
			color: index === 0 ? background : index === parts.stops!.length - 1 ? surface : stop.color,
			position: stop.position,
		}))
		gradient = { stops: stops as unknown as [GradientStop, GradientStop, ...GradientStop[]] }
	}
	return {
		contractVersion: CONTRACT_VERSION,
		roles: { background, surface, foreground, accent },
		gradient,
		collapse: { surfaceCollapsed, accentCollapsed },
		...(parts.escape === null ? {} : { escape: parts.escape }),
		contrast: CONTRAST_FLOORS,
		metadata: {
			algorithmVersion: ALGORITHM_VERSION,
			preprocessingVersion: PREPROCESSING_VERSION,
			inputContentHash: contentHash,
			sourceRendition: { path: imagePath, width: image.width, height: image.height, format: image.format },
			processedSize: { width: image.width, height: image.height },
		},
	}
}

let barChecked = false

export type Stages = Readonly<{ image: DecodedImage; ladder: LadderFields; fit: FieldFit; field: FieldRoles }>

/** The substrate and field stages alone — what the drift instrument and the ρ probe read. */
export async function computeStages(imagePath: string): Promise<Stages & { millis: Intermediates["millis"] }> {
	const t0 = Date.now()
	const image = await decodeImage(imagePath)
	if (!barChecked) {
		assertBarAgrees(image)
		barChecked = true
	}
	const t1 = Date.now()
	const ladder = computeLadderFields(image)
	const t2 = Date.now()
	const initial = new Float64Array(image.width * image.height)
	for (let i = 0; i < image.eligibleIndices.length; i += 1) {
		const index = image.eligibleIndices[i]
		initial[index] = ladder.extent[index] * ladder.weight[index]
	}
	const fit = fitField(image, initial)
	const t3 = Date.now()
	const field = chooseFieldRoles(image, ladder, fit)
	const t4 = Date.now()
	return { image, ladder, fit, field, millis: { decode: t1 - t0, ladder: t2 - t1, fit: t3 - t2, field: t4 - t3, figure: 0, total: t4 - t0 } }
}

export async function extractPalette(imagePath: string): Promise<Result> {
	const stages = await computeStages(imagePath)
	const { image, ladder, fit, field } = stages
	const contentHash = await hashFileBytes(imagePath)
	const t4 = Date.now()
	const ordering = computeInkOrdering(image, ladder)
	const fieldEnds = field.collapsed ? [field.background] : [field.background, field.surface]
	const candidates = inkCandidates(image, ordering, fieldEnds, (a, b) => barBetween(image, a, b))
	const t5 = Date.now()

	const intermediates: Intermediates = {
		width: image.width,
		height: image.height,
		eligiblePixels: image.eligibleIndices.length,
		sigmas: ladder.sigmas,
		meanAgreement: ladder.meanAgreement,
		fitExplained: fit.explained,
		fitScale: fit.scale,
		fitIterations: fit.iterations,
		fitDirection: fit.direction,
		bandSize: field.band.length,
		lowMass: field.lowMass,
		highMass: field.highMass,
		supportRatio: field.supportRatio,
		supportProfile: field.supportProfile,
		gradientDecided: field.gradient,
		fieldCollapsedDecided: field.collapsed,
		noField: field.noField,
		relaxation: "as-decided",
		foregroundWindow: null,
		accentWindow: null,
		accentCandidates: 0,
		accentCollapsed: true,
		inkWindows: ordering.windows,
		validationSteps: 0,
		valid: false,
		violations: [],
		millis: { ...stages.millis, figure: t5 - t4, total: 0 },
	}
	const finish = (palette: Palette): Result => {
		intermediates.millis.total = Date.now() - (t4 - stages.millis.total)
		return { palette, intermediates }
	}

	const textFloor = CONTRAST_FLOORS.minTextContrast.effectiveRawMagnitude
	const accentFloor = CONTRAST_FLOORS.minAccentContrast.effectiveRawMagnitude
	const states: State[] = ["as-decided", "flat", "surface-collapsed"]
	let lastPalette: Palette | null = null

	for (const state of states) {
		const collapsed = field.collapsed || state === "surface-collapsed"
		const anchors = collapsed ? [field.background] : [field.background, field.surface]
		const anchorColors = anchors.map((pixel) => colorFromRgb(pixelRgb(image, pixel)))
		const stops = collapsed ? null : stopsFor(image, field, state)
		intermediates.relaxation = state

		// Feasible foregrounds, in ink order.
		const feasibleForegrounds: InkCandidate[] = []
		for (const candidate of candidates) {
			let distinct = true
			for (const anchor of anchors) {
				if (labDistance(image.lab, candidate.pixel, anchor) < barBetween(image, candidate.pixel, anchor)) distinct = false
			}
			if (!distinct) continue
			const color = colorFromRgb(pixelRgb(image, candidate.pixel))
			if (minFieldContrast(color, anchorColors, stops) < textFloor) continue
			feasibleForegrounds.push(candidate)
		}

		for (const foreground of feasibleForegrounds) {
			const fgColor = colorFromRgb(pixelRgb(image, foreground.pixel))
			// Feasible accents, ordered by separation with a semiorder; ties to the higher ink rank.
			type Scored = { candidate: InkCandidate; key: number }
			const scored: Scored[] = []
			for (const candidate of candidates) {
				if (candidate.pixel === foreground.pixel) continue
				const separation = Math.max(barBetween(image, candidate.pixel, foreground.pixel), FOREGROUND_ACCENT_SEPARATION_DISTANCE)
				const fromForeground = labDistance(image.lab, candidate.pixel, foreground.pixel)
				if (fromForeground < separation) continue
				let distinct = true
				for (const anchor of anchors) {
					if (labDistance(image.lab, candidate.pixel, anchor) < barBetween(image, candidate.pixel, anchor)) distinct = false
				}
				if (!distinct) continue
				const color = colorFromRgb(pixelRgb(image, candidate.pixel))
				if (!accentVisible(color, anchorColors, stops, accentFloor)) continue
				const key = Math.min(
					fromForeground / barBetween(image, candidate.pixel, foreground.pixel),
					fieldSeparationRulerUnits(image, candidate.pixel, anchors, stops),
				)
				scored.push({ candidate, key })
			}
			intermediates.accentCandidates = scored.length
			// Semiorder: the best key, then everything within one ruler unit of it, then ink rank.
			let ordered: Scored[] = []
			if (scored.length > 0) {
				const best = Math.max(...scored.map((s) => s.key))
				const indifferent = scored.filter((s) => s.key >= best - ACCENT_INDIFFERENCE_RULER_UNITS)
				const rest = scored.filter((s) => s.key < best - ACCENT_INDIFFERENCE_RULER_UNITS)
				indifferent.sort((a, b) => a.candidate.window - b.candidate.window)
				rest.sort((a, b) => b.key - a.key || a.candidate.window - b.candidate.window)
				ordered = [...indifferent, ...rest]
			}
			const accentOptions: (InkCandidate | null)[] = [...ordered.map((s) => s.candidate), null]

			for (const accent of accentOptions) {
				const palette = assemble(imagePath, image, contentHash, {
					background: field.background,
					surface: collapsed ? null : field.surface,
					foreground: foreground.pixel,
					accent: accent === null ? null : accent.pixel,
					stops,
					escape: null,
					escapeColor: null,
				})
				lastPalette = palette
				intermediates.validationSteps += 1
				const result = validatePalette(palette, { transparency: image.transparency })
				intermediates.violations = result.violations.map((v) => `${v.code}:${v.subjects.join("+")}`)
				intermediates.foregroundWindow = foreground.window
				intermediates.accentWindow = accent === null ? null : accent.window
				intermediates.accentCollapsed = accent === null
				if (result.valid) {
					intermediates.valid = true
					return finish(palette)
				}
				const subjects = result.violations.flatMap((v) => v.subjects)
				// A violation about the accent steps the accent; anything else steps the foreground.
				if (!subjects.some((s) => s === "roles.accent")) break
			}
			void fgColor
		}
	}

	// Escape: no feasible foreground under any relaxation. White or black at foreground, accent
	// collapsed, only if the literal is genuinely absent from the artwork.
	intermediates.relaxation = "escape"
	const backgroundRgb = pixelRgb(image, field.background)
	const options: { color: PaletteColor; rgb: Rgb8 }[] = []
	const white: Rgb8 = [255, 255, 255]
	const black: Rgb8 = [0, 0, 0]
	if (!containsExactly(image, white)) options.push({ color: colorFromHex("#ffffff"), rgb: white })
	if (!containsExactly(image, black)) options.push({ color: colorFromHex("#000000"), rgb: black })
	options.sort((l, r) => Math.abs(apcaRaw(r.rgb, backgroundRgb)) - Math.abs(apcaRaw(l.rgb, backgroundRgb)))
	if (options.length > 0) {
		const palette = assemble(imagePath, image, contentHash, {
			background: field.background,
			surface: null,
			foreground: field.background,
			accent: null,
			stops: null,
			escape: { role: "foreground", color: options[0].color.hex },
			escapeColor: options[0].color,
		})
		const result = validatePalette(palette, { transparency: image.transparency })
		intermediates.validationSteps += 1
		intermediates.valid = result.valid
		intermediates.violations = result.violations.map((v) => `${v.code}:${v.subjects.join("+")}`)
		intermediates.accentCollapsed = true
		return finish(palette)
	}
	if (lastPalette === null) {
		// No escape literal is absent and no candidate cleared the floor under any relaxation: publish
		// the most ink-like candidate as a flat, accent-collapsed palette and let the contract say what
		// is wrong with it. A failure is a row, never an omission.
		const fallback = candidates[0]
		if (fallback === undefined) throw new Error(`c-ranks-substrate: no eligible pixels for ${imagePath}`)
		lastPalette = assemble(imagePath, image, contentHash, {
			background: field.background,
			surface: null,
			foreground: fallback.pixel,
			accent: null,
			stops: null,
			escape: null,
			escapeColor: null,
		})
		const result = validatePalette(lastPalette, { transparency: image.transparency })
		intermediates.validationSteps += 1
		intermediates.valid = result.valid
		intermediates.violations = result.violations.map((v) => `${v.code}:${v.subjects.join("+")}`)
	}
	return finish(lastPalette)
}
