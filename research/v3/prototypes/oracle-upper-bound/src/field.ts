// PROVENANCE: copied from Arm B worktree .worktrees/b-tree-first (branch proto3/b-tree-first, commit 8bd84622)
// source: research/v3/prototypes/b-tree-first/src/field.ts — verbatim unless an "O-EDIT" comment says otherwise.
/**
 * **Field form — background, surface and the gradient boolean as one decision** (proposal §2.8).
 *
 * A robust affine OKLab surface (Tukey IRLS, P5's estimator re-implemented compactly with the same
 * constants — see `arm-constants.ts`) is fitted to the **canvas pixels** (the canvas node's whole
 * shape). What the fit explains is the field; what it rejects is the figure. Three forms:
 *
 *  - **ramp** — the surface explains the canvas (explained fraction ≥ `EXPLAINED_FRACTION_MIN`), the
 *    affine model is kept (it improves on the constant one and spans more than a bar across the
 *    canvas) and the field mass is continuous along the chord between the two ends (P5's middle-band
 *    test). `gradient = true`; ends read at the 2%/98% mass bands of `t`; the top-left end (on the
 *    135° render axis) is the background.
 *  - **two-block** — the field mass is bimodal along the chord, or the surface does not explain the
 *    canvas but its two largest pigments are distinct: `gradient = false`, background = the larger.
 *  - **flat** — one pigment: `surfaceCollapsed`.
 *
 * Nothing downstream may change the boolean; the seating only fills the figure seats and may relax
 * the form (ramp → two-block → flat) when no feasible seating exists, and that relaxation is a
 * *re-read* of this module's alternatives, not a repair.
 *
 * P2's laminarity cascade is **not** carried (45.8% agreement vs 144 human labels, worse than the
 * majority baseline — `tos/stability/q2-laminarity/REPORT.md`).
 */

import { colorFromRgb, okLabDistance, rgbToOkLab, sameColorBar } from "../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../src/contract/types.ts"
import {
	COEFFICIENT_CONVERGENCE,
	CONTINUITY_BAND_HIGH,
	CONTINUITY_BAND_LOW,
	CONTINUOUS_MIDDLE_BAND_MASS,
	EXPLAINED_FRACTION_MIN,
	EXPLAINED_RADIUS,
	FIT_MIN_SOLVE_SAMPLES,
	MAD_TO_SIGMA,
	MAX_IRLS_ITERATIONS,
	RAMP_END_MASS_FRACTION,
	RESIDUAL_SCALE_FLOOR,
	SURFACE_FROM_SECOND_PIGMENT,
	SURFACE_SECOND_PIGMENT_MIN_AREA,
	TUKEY_CUT_SIGMAS,
} from "./arm-constants.ts"
import { FIELD_AREA_FRACTION, RENDER_AXIS_UNIT } from "./constants.ts"
import type { Pigment } from "./regions.ts"
import { cloudFromCounts, representativeColor, unpack, type DecodedImage } from "./pipeline.ts"

export type FieldForm = "ramp" | "two-block" | "flat"

export type FieldReading = Readonly<{
	form: FieldForm
	/** Alternatives the seating may relax to, strongest first (the chosen form is first). */
	forms: readonly FieldForm[]
	background: Rgb8
	surface: Rgb8
	/** Pigment ids seated as bg / surface (surface = background when collapsed). */
	backgroundPigment: number
	surfacePigment: number
	/** For the two-block reading, when available. */
	twoBlock: Readonly<{ background: Rgb8; surface: Rgb8; backgroundPigment: number; surfacePigment: number }> | null
	/** The flat reading, always available. */
	flat: Readonly<{ background: Rgb8; backgroundPigment: number }>
	ramp: Readonly<{ background: Rgb8; surface: Rgb8; backgroundPigment: number; surfacePigment: number }> | null
	/** Per pixel, 1 when inside the canvas shape. */
	canvasMask: Uint8Array
	/** Per pixel, 1 when the fitted surface explains it (residual < EXPLAINED_RADIUS). */
	explainedMask: Uint8Array
	diagnostics: Readonly<{
		order: 0 | 1
		explainedFraction: number
		marginBars: number
		spanBars: number
		middleBandMass: number | null
		canvasFraction: number
	}>
}>

// ---------------------------------------------------------------------------------------------
// Robust affine fit (P5's estimator, compact)
// ---------------------------------------------------------------------------------------------

type Samples = { count: number; x: Float64Array; y: Float64Array; l: Float64Array; a: Float64Array; b: Float64Array; r: Float64Array; w: Float64Array }

function median(values: Float64Array, count: number): number {
	const copy = values.slice(0, count).sort()
	return count === 0 ? 0 : copy[(count - 1) >> 1]
}

function fieldAt(c: Float64Array, x: number, y: number): OkLab {
	return [c[0] + c[1] * x + c[2] * y, c[3] + c[4] * x + c[5] * y, c[6] + c[7] * x + c[8] * y]
}

function updateWeights(s: Samples, c: Float64Array): number {
	for (let i = 0; i < s.count; i += 1) {
		const f = fieldAt(c, s.x[i], s.y[i])
		s.r[i] = Math.hypot(s.l[i] - f[0], s.a[i] - f[1], s.b[i] - f[2])
	}
	const sigma = MAD_TO_SIGMA * median(s.r, s.count)
	const cut = TUKEY_CUT_SIGMAS * Math.max(sigma, RESIDUAL_SCALE_FLOOR)
	for (let i = 0; i < s.count; i += 1) {
		const u = s.r[i] / cut
		s.w[i] = u >= 1 ? 0 : (1 - u * u) ** 2
	}
	return sigma
}

function robustRms(s: Samples): number {
	let sw = 0
	let ss = 0
	for (let i = 0; i < s.count; i += 1) {
		sw += s.w[i]
		ss += s.w[i] * s.r[i] * s.r[i]
	}
	return sw > 0 ? Math.sqrt(ss / sw) : 0
}

function fitOrder0(s: Samples): Float64Array {
	const c = new Float64Array(9)
	c[0] = median(s.l, s.count)
	c[3] = median(s.a, s.count)
	c[6] = median(s.b, s.count)
	for (let iteration = 0; iteration < MAX_IRLS_ITERATIONS; iteration += 1) {
		updateWeights(s, c)
		let sw = 0
		let sl = 0
		let sa = 0
		let sb = 0
		for (let i = 0; i < s.count; i += 1) {
			sw += s.w[i]
			sl += s.w[i] * s.l[i]
			sa += s.w[i] * s.a[i]
			sb += s.w[i] * s.b[i]
		}
		if (!(sw > 0)) break
		const delta = Math.max(Math.abs(sl / sw - c[0]), Math.abs(sa / sw - c[3]), Math.abs(sb / sw - c[6]))
		c[0] = sl / sw
		c[3] = sa / sw
		c[6] = sb / sw
		if (delta < COEFFICIENT_CONVERGENCE) break
	}
	return c
}

/** Solve the 3×3 SPD system by Cholesky; null when rank-deficient. */
function solve3(g: number[], rhs: number[]): number[] | null {
	// g = [g00, g01, g02, g11, g12, g22]
	const l00 = Math.sqrt(g[0])
	if (!(l00 > 1e-12)) return null
	const l10 = g[1] / l00
	const l20 = g[2] / l00
	const d11 = g[3] - l10 * l10
	if (!(d11 > 1e-12 * g[3])) return null
	const l11 = Math.sqrt(d11)
	const l21 = (g[4] - l20 * l10) / l11
	const d22 = g[5] - l20 * l20 - l21 * l21
	if (!(d22 > 1e-12 * g[5])) return null
	const l22 = Math.sqrt(d22)
	const z0 = rhs[0] / l00
	const z1 = (rhs[1] - l10 * z0) / l11
	const z2 = (rhs[2] - l20 * z0 - l21 * z1) / l22
	const x2 = z2 / l22
	const x1 = (z1 - l21 * x2) / l11
	const x0 = (z0 - l10 * x1 - l20 * x2) / l00
	return [x0, x1, x2]
}

function fitOrder1(s: Samples, start: Float64Array): Float64Array {
	const c = start.slice()
	for (let iteration = 0; iteration < MAX_IRLS_ITERATIONS; iteration += 1) {
		updateWeights(s, c)
		const g = [0, 0, 0, 0, 0, 0]
		const bl = [0, 0, 0]
		const ba = [0, 0, 0]
		const bb = [0, 0, 0]
		for (let i = 0; i < s.count; i += 1) {
			const w = s.w[i]
			if (w === 0) continue
			const x = s.x[i]
			const y = s.y[i]
			g[0] += w
			g[1] += w * x
			g[2] += w * y
			g[3] += w * x * x
			g[4] += w * x * y
			g[5] += w * y * y
			bl[0] += w * s.l[i]
			bl[1] += w * x * s.l[i]
			bl[2] += w * y * s.l[i]
			ba[0] += w * s.a[i]
			ba[1] += w * x * s.a[i]
			ba[2] += w * y * s.a[i]
			bb[0] += w * s.b[i]
			bb[1] += w * x * s.b[i]
			bb[2] += w * y * s.b[i]
		}
		const xl = solve3(g, bl)
		const xa = solve3(g, ba)
		const xb = solve3(g, bb)
		if (xl === null || xa === null || xb === null) break
		const next = Float64Array.from([...xl, ...xa, ...xb])
		let delta = 0
		for (let k = 0; k < 9; k += 1) delta = Math.max(delta, Math.abs(next[k] - c[k]))
		c.set(next)
		if (delta < COEFFICIENT_CONVERGENCE) break
	}
	return c
}

// ---------------------------------------------------------------------------------------------
// The reading
// ---------------------------------------------------------------------------------------------

function packedOf(rgb: Rgb8): number {
	return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
}

export function readField(
	image: DecodedImage,
	/**
	 * O-EDIT: the canvas is the oracle's **residual** — the image minus subject ∪ text ∪ badge.
	 * It is a field-enriched population, **not** a background (`RESIDUAL_PURITY_VERDICT.md`: R-3 not
	 * adopted, 0.40–0.56 pure against a 0.75 bar). Everything below is Arm B's field reader, and it
	 * is the thing under test: with the figure removed, does the existing reader find the ground?
	 * The Tukey IRLS fit is what has to survive the caption the subtraction missed.
	 */
	residualMask: Uint8Array,
	pigments: Pigment[],
	pigmentOfPixel: Int32Array,
): FieldReading {
	const { width, height } = image
	const pixelCount = width * height
	// O-EDIT: Arm B walks a tree of shapes to a canvas node by majority descent, then reads the field
	// on that node's shape. This arm substitutes the oracle's residual for that node and changes
	// nothing else — that substitution *is* the experiment.
	const canvasMask = residualMask
	let canvasCount = 0
	let residualMinX = width
	let residualMaxX = -1
	let residualMinY = height
	let residualMaxY = -1
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			if (canvasMask[y * width + x] === 0) continue
			canvasCount += 1
			if (x < residualMinX) residualMinX = x
			if (x > residualMaxX) residualMaxX = x
			if (y < residualMinY) residualMinY = y
			if (y > residualMaxY) residualMaxY = y
		}
	}
	if (canvasCount === 0) throw new Error("the residual is empty; readRegions must relax before readField is called")

	// Pixel OKLab from the shared table.
	const lab = (pixel: number): OkLab => [image.lab[pixel * 3], image.lab[pixel * 3 + 1], image.lab[pixel * 3 + 2]]
	const nx = (x: number): number => (2 * x + 1) / width - 1
	const ny = (y: number): number => (2 * y + 1) / height - 1

	// Stratified subsample of canvas pixels (deterministic lattice), ≥ FIT_MIN_SOLVE_SAMPLES or all.
	let stride = 1
	if (canvasCount > FIT_MIN_SOLVE_SAMPLES) stride = Math.max(1, Math.floor(Math.sqrt(canvasCount / FIT_MIN_SOLVE_SAMPLES)))
	const xs: number[] = []
	const ys: number[] = []
	const ls: number[] = []
	const as: number[] = []
	const bs: number[] = []
	for (let y = stride >> 1; y < height; y += stride) {
		for (let x = stride >> 1; x < width; x += stride) {
			const pixel = y * width + x
			if (canvasMask[pixel] === 0) continue
			const value = lab(pixel)
			xs.push(nx(x))
			ys.push(ny(y))
			ls.push(value[0])
			as.push(value[1])
			bs.push(value[2])
		}
	}
	const samples: Samples = {
		count: xs.length,
		x: Float64Array.from(xs),
		y: Float64Array.from(ys),
		l: Float64Array.from(ls),
		a: Float64Array.from(as),
		b: Float64Array.from(bs),
		r: new Float64Array(xs.length),
		w: new Float64Array(xs.length),
	}
	const order0 = fitOrder0(samples)
	updateWeights(samples, order0)
	const rms0 = robustRms(samples)
	const order1 = fitOrder1(samples, order0)
	updateWeights(samples, order1)
	const rms1 = robustRms(samples)
	const bgColorForBar = colorFromRgb(unpack(image.packed[0]))
	const barScale = sameColorBar(bgColorForBar, bgColorForBar) // regional bar of a reference colour; only scales diagnostics
	const marginBars = (rms0 - rms1) / barScale

	// Span across the residual bbox corners (O-EDIT: the residual, not a tree node).
	const minX = nx(residualMinX)
	const maxX = nx(residualMaxX)
	const minY = ny(residualMinY)
	const maxY = ny(residualMaxY)
	const corners: OkLab[] = [fieldAt(order1, minX, minY), fieldAt(order1, maxX, minY), fieldAt(order1, minX, maxY), fieldAt(order1, maxX, maxY)]
	let span = 0
	for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) span = Math.max(span, okLabDistance(corners[i], corners[j]))
	const order: 0 | 1 = marginBars > 0 && span > 0 ? 1 : 0
	const coefficients = order === 1 ? order1 : order0

	// Full-resolution residuals over the canvas: explained mask, field weights.
	const explainedMask = new Uint8Array(pixelCount)
	const weight = new Float32Array(pixelCount)
	const residuals = new Float64Array(canvasCount)
	let cursor = 0
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			const pixel = y * width + x
			if (canvasMask[pixel] === 0) continue
			const value = lab(pixel)
			const f = fieldAt(coefficients, nx(x), ny(y))
			const r = Math.hypot(value[0] - f[0], value[1] - f[1], value[2] - f[2])
			residuals[cursor] = r
			cursor += 1
			if (r < EXPLAINED_RADIUS) explainedMask[pixel] = 1
		}
	}
	const sigma = MAD_TO_SIGMA * median(residuals, canvasCount)
	const cut = TUKEY_CUT_SIGMAS * Math.max(sigma, RESIDUAL_SCALE_FLOOR)
	let explained = 0
	cursor = 0
	for (let pixel = 0; pixel < pixelCount; pixel += 1) {
		if (canvasMask[pixel] === 0) continue
		const u = residuals[cursor] / cut
		cursor += 1
		weight[pixel] = u >= 1 ? 0 : (1 - u * u) ** 2
		if (explainedMask[pixel] === 1) explained += 1
	}
	const explainedFraction = canvasCount > 0 ? explained / canvasCount : 0

	// Pigment strata: fraction of each pigment's owned pixels that is figure (not explained) / inside
	// the canvas.
	const figureArea = new Float64Array(pigments.length)
	const canvasArea = new Float64Array(pigments.length)
	for (let pixel = 0; pixel < pixelCount; pixel += 1) {
		const pigment = pigmentOfPixel[pixel]
		if (pigment === -1) continue
		if (canvasMask[pixel] === 1) canvasArea[pigment] += 1
		if (canvasMask[pixel] === 0 || explainedMask[pixel] === 0) figureArea[pigment] += 1
	}
	for (const pigment of pigments) {
		const total = pigment.areaFraction * pixelCount
		pigment.figureFraction = total > 0 ? figureArea[pigment.id] / total : 0
		pigment.canvasFraction = total > 0 ? canvasArea[pigment.id] / total : 0
	}

	// Pigment of an exact triple: the pigment owning the most canvas pixels of that triple. Ties:
	// lower pigment id. One pass per call; called at most twice.
	const pigmentOfColorInCanvas = (rgb: Rgb8): number => {
		const packed = packedOf(rgb)
		const counts = new Int32Array(pigments.length)
		for (let pixel = 0; pixel < pixelCount; pixel += 1) {
			if (canvasMask[pixel] === 0 || image.packed[pixel] !== packed) continue
			const pigment = pigmentOfPixel[pixel]
			if (pigment !== -1) counts[pigment] += 1
		}
		let best = -1
		for (let pigment = 0; pigment < pigments.length; pigment += 1) if (counts[pigment] > 0 && (best === -1 || counts[pigment] > counts[best])) best = pigment
		return best
	}

	// Flat reading: the canvas pigment with the largest canvas area.
	let flatPigment = 0
	for (const pigment of pigments) {
		if (canvasArea[pigment.id] > canvasArea[flatPigment] || (canvasArea[pigment.id] === canvasArea[flatPigment] && pigment.id < flatPigment)) flatPigment = pigment.id
	}
	const flat = { background: pigments[flatPigment].repr, backgroundPigment: flatPigment }

	// Flat pair (flagged): the largest other canvas pigment with real support becomes the surface
	// instead of collapsing. Candidates in descending canvas area, first distinct-above-bar wins.
	let flatPair: FieldReading["twoBlock"] = null
	if (SURFACE_FROM_SECOND_PIGMENT) {
		const others = pigments
			.filter((pigment) => pigment.id !== flatPigment && canvasArea[pigment.id] >= SURFACE_SECOND_PIGMENT_MIN_AREA * pixelCount)
			.sort((first, second) => canvasArea[second.id] - canvasArea[first.id] || first.id - second.id)
		const second = others.find((candidate) => okLabDistance(candidate.reprLab, pigments[flatPigment].reprLab) >= sameColorBar(colorFromRgb(candidate.repr), colorFromRgb(flat.background)))
		if (second !== undefined) flatPair = { background: flat.background, surface: second.repr, backgroundPigment: flatPigment, surfacePigment: second.id }
	}

	// Two-block candidate: the two largest canvas pigments, both **extensive** (each at least
	// `FIELD_AREA_FRACTION` of the image — P2's "fields are large areas", `[UNCALIBRATED]`) and distinct
	// above the bar. It is only *read* as the form when the surface fails (below) — a large second
	// pigment on an explained, continuous canvas is a figure on a field, not a second field.
	const byCanvasArea = pigments
		.filter((pigment) => canvasArea[pigment.id] >= FIELD_AREA_FRACTION * pixelCount)
		.sort((first, second) => canvasArea[second.id] - canvasArea[first.id] || first.id - second.id)
	let twoBlock: FieldReading["twoBlock"] = null
	if (byCanvasArea.length >= 2) {
		const first = byCanvasArea[0]
		const second = byCanvasArea.find((candidate) => candidate.id !== first.id && okLabDistance(candidate.reprLab, first.reprLab) >= sameColorBar(colorFromRgb(candidate.repr), colorFromRgb(first.repr)))
		if (second !== undefined) {
			twoBlock = { background: first.repr, surface: second.repr, backgroundPigment: first.id, surfacePigment: second.id }
		}
	}
	// The surface "fails" when it does not explain the canvas; a continuous ramp overrides this below.
	let surfaceFails = explainedFraction < EXPLAINED_FRACTION_MIN

	// Ramp reading.
	let ramp: FieldReading["ramp"] = null
	let middleBandMass: number | null = null
	if (order === 1 && explainedFraction >= EXPLAINED_FRACTION_MIN) {
		// Direction of colour change in the image plane: principal axis of the 2×3 gradient.
		let mxx = 0
		let mxy = 0
		let myy = 0
		for (let channel = 0; channel < 3; channel += 1) {
			const bx = coefficients[channel * 3 + 1]
			const by = coefficients[channel * 3 + 2]
			mxx += bx * bx
			mxy += bx * by
			myy += by * by
		}
		const mean = (mxx + myy) / 2
		const largest = mean + Math.hypot((mxx - myy) / 2, mxy)
		let dx = mxy !== 0 ? mxy : mxx >= myy ? 1 : 0
		let dy = mxy !== 0 ? largest - mxx : mxx >= myy ? 0 : 1
		const norm = Math.hypot(dx, dy)
		if (norm > 0) {
			dx /= norm
			dy /= norm
			// Orient so that t increases along the render axis (top-left → bottom-right).
			if (dx * RENDER_AXIS_UNIT[0] + dy * RENDER_AXIS_UNIT[1] < 0) {
				dx = -dx
				dy = -dy
			}
			// Weighted distribution of t over field pixels; the 2%/98% mass bands give the ends.
			const entries: { t: number; w: number; pixel: number }[] = []
			let totalWeight = 0
			for (let y = 0; y < height; y += 1) {
				for (let x = 0; x < width; x += 1) {
					const pixel = y * width + x
					const w = weight[pixel]
					if (!(w > 0)) continue
					entries.push({ t: dx * nx(x) + dy * ny(y), w, pixel })
					totalWeight += w
				}
			}
			entries.sort((first, second) => first.t - second.t || first.pixel - second.pixel)
			const bandMass = RAMP_END_MASS_FRACTION * totalWeight
			const lowCounts = new Map<number, number>()
			const highCounts = new Map<number, number>()
			let acc = 0
			for (const entry of entries) {
				if (acc >= bandMass) break
				lowCounts.set(image.packed[entry.pixel], (lowCounts.get(image.packed[entry.pixel]) ?? 0) + 1)
				acc += entry.w
			}
			acc = 0
			for (let index = entries.length - 1; index >= 0; index -= 1) {
				if (acc >= bandMass) break
				const entry = entries[index]
				highCounts.set(image.packed[entry.pixel], (highCounts.get(image.packed[entry.pixel]) ?? 0) + 1)
				acc += entry.w
			}
			if (lowCounts.size > 0 && highCounts.size > 0) {
				const from = representativeColor(cloudFromCounts(lowCounts))
				const to = representativeColor(cloudFromCounts(highCounts))
				const fromLab = rgbToOkLab(from)
				const toLab = rgbToOkLab(to)
				const chord = okLabDistance(fromLab, toLab)
				if (chord >= sameColorBar(colorFromRgb(from), colorFromRgb(to))) {
					// Continuity: field mass projecting inside the chord, share in the middle third.
					let spanMass = 0
					let band = 0
					const d: OkLab = [toLab[0] - fromLab[0], toLab[1] - fromLab[1], toLab[2] - fromLab[2]]
					const dd = chord * chord
					for (const entry of entries) {
						const value = lab(entry.pixel)
						const u = ((value[0] - fromLab[0]) * d[0] + (value[1] - fromLab[1]) * d[1] + (value[2] - fromLab[2]) * d[2]) / dd
						if (u < 0 || u > 1) continue
						spanMass += entry.w
						if (u >= CONTINUITY_BAND_LOW && u <= CONTINUITY_BAND_HIGH) band += entry.w
					}
					middleBandMass = spanMass > 0 ? band / spanMass : 0
					if (middleBandMass >= CONTINUOUS_MIDDLE_BAND_MASS) {
						const fromPigment = pigmentOfColorInCanvas(from)
						const toPigment = pigmentOfColorInCanvas(to)
						ramp = {
							background: from,
							surface: to,
							backgroundPigment: fromPigment === -1 ? flatPigment : fromPigment,
							surfacePigment: toPigment === -1 ? flatPigment : toPigment,
						}
					} else {
						// Bimodal along the chord: the surface does not describe one shaded field.
						surfaceFails = true
						if (twoBlock === null) {
							const fromPigment = pigmentOfColorInCanvas(from)
							const toPigment = pigmentOfColorInCanvas(to)
							twoBlock = {
								background: from,
								surface: to,
								backgroundPigment: fromPigment === -1 ? flatPigment : fromPigment,
								surfacePigment: toPigment === -1 ? flatPigment : toPigment,
							}
						}
					}
				}
			}
		}
	}

	// The form: a continuous ramp when the surface explains the canvas and the mass is continuous;
	// two blocks when the surface fails and two extensive distinct pigments exist; otherwise flat.
	// The alternatives are kept in relaxation order for the seating.
	const forms: FieldForm[] = []
	if (ramp !== null) forms.push("ramp")
	if (twoBlock !== null && (surfaceFails || ramp === null)) forms.push("two-block")
	// The flat pair is a "two-block" reading with a smaller second pigment: it slots in after the
	// extensive two-block and before the collapsed flat, so relaxation still ends in the collapse.
	if (flatPair !== null && !(twoBlock !== null && (surfaceFails || ramp === null))) {
		twoBlock = flatPair
		forms.push("two-block")
	}
	forms.push("flat")
	const form = forms[0]
	const chosen = form === "ramp" ? ramp! : form === "two-block" ? twoBlock! : { background: flat.background, surface: flat.background, backgroundPigment: flat.backgroundPigment, surfacePigment: flat.backgroundPigment }

	return {
		form,
		forms,
		background: chosen.background,
		surface: chosen.surface,
		backgroundPigment: chosen.backgroundPigment,
		surfacePigment: chosen.surfacePigment,
		twoBlock,
		flat,
		ramp,
		canvasMask,
		explainedMask,
		diagnostics: {
			order,
			explainedFraction,
			marginBars,
			spanBars: span / barScale,
			middleBandMass,
			canvasFraction: canvasCount / pixelCount,
		},
	}
}
