/**
 * `b-tree-first` — the Phase 3 Arm B candidate, as a dev-loop module.
 *
 * Pipeline: decode → three trees of shapes → persistence retention → patches → pigments → canvas by
 * majority descent → field form (bg, surface, gradient) → text groups → seating → guide stop →
 * contract validation (hard mode, source support included).
 */

import { CONTRACT_VERSION } from "../../../../src/contract/constants.ts"
import { colorFromRgb, okLabDistance, rgbToOkLab, sameColorBar } from "../../../../src/contract/color.ts"
import { FOREGROUND_ACCENT_SEPARATION_DISTANCE } from "../../../../src/contract/constants.ts"
import { DEFAULT_CONTRAST_PARAMETERS, resolveContrastParameters, validatePalette } from "../../../../src/contract/invariants.ts"
import type { GradientStop, Palette, PixelAccessor, Rgb8, Violation } from "../../../../src/contract/types.ts"
import { hashFileBytes } from "../../../../src/devloop/code-version.ts"
import type { CandidatePalette } from "../../../../src/devloop/types.ts"
import { ALGORITHM_VERSION, DISCOVERY_MAX_EDGE, PREPROCESSING_VERSION } from "./arm-constants.ts"
import { cloudFromCounts, representativeColor } from "./pipeline.ts"
import { findCanvas, type Canvas } from "./canvas.ts"
import { readField, type FieldReading } from "./field.ts"
import { type GuideStopReport, guideStop } from "./gradient/guide-stop.ts"
import { occupancyOf } from "./gradient/occupancy.ts"
import { buildLaneTrees, type LaneTree } from "./lanes.ts"
import { buildPartition, type Partition } from "./patches.ts"
import { buildPigments, type Pigment } from "./pigments.ts"
import { decodeImage, unpack, type DecodedImage } from "./pipeline.ts"
import { retainByPersistence, type Retention } from "./retention.ts"
import { buildMarks, textComponentsOf, textPigmentsOf, type Marks } from "./marks.ts"
import { findTextGroups } from "./roles/text.ts"
import { isFigure, seat, type SeatingResult } from "./seating.ts"

export const candidateId = "b-tree-first"

export type Timings = Readonly<Record<string, number>>

export type Diagnostics = Readonly<{
	palette: Palette
	violations: readonly Violation[]
	image: DecodedImage
	lanes: readonly LaneTree[]
	retentions: readonly Retention[]
	partition: Partition
	pigments: readonly Pigment[]
	pigmentOfPixel: Int32Array
	marks: Marks
	canvas: Canvas
	field: FieldReading
	seating: SeatingResult
	guideStop: GuideStopReport | null
	timings: Timings
}>

function accessorOf(image: DecodedImage): PixelAccessor {
	const view = image.full ?? image
	return {
		width: view.width,
		height: view.height,
		getPixel: (x, y) => unpack(view.packed[y * view.width + x]),
	}
}

/**
 * B-EDIT (bounded discovery): the exact native triple a pigment publishes — the bar-density
 * representative of the native pixels mapping onto the pigment's discovery pixels. Identity when no
 * downscale happened. Falls back to the discovery colour only if it is itself a native pixel.
 */
function snapToNative(image: DecodedImage, pigmentOfPixel: Int32Array, pigment: number, fallback: Rgb8): Rgb8 {
	if (!image.full || pigment < 0) return fallback
	const counts = new Map<number, number>()
	const { packed, toDiscovery } = image.full
	for (let pixel = 0; pixel < packed.length; pixel += 1) {
		if (pigmentOfPixel[toDiscovery[pixel]] !== pigment) continue
		counts.set(packed[pixel], (counts.get(packed[pixel]) ?? 0) + 1)
	}
	if (counts.size === 0) return fallback
	return representativeColor(cloudFromCounts(counts))
}

export async function paletteWithDiagnostics(imagePath: string): Promise<Diagnostics> {
	const timings: Record<string, number> = {}
	const tick = (label: string, started: number): void => {
		timings[label] = (timings[label] ?? 0) + (performance.now() - started)
	}

	let started = performance.now()
	const image = await decodeImage(imagePath, DISCOVERY_MAX_EDGE)
	const inputContentHash = await hashFileBytes(imagePath)
	tick("decode", started)

	started = performance.now()
	const lanes = buildLaneTrees(image)
	tick("trees", started)

	started = performance.now()
	const retentions = lanes.map((lane) => retainByPersistence(image, lane.tree))
	tick("retention", started)

	started = performance.now()
	const partition = buildPartition(image, lanes, retentions)
	tick("patches", started)

	started = performance.now()
	const { pigments, pigmentOfPixel } = buildPigments(image, partition)
	tick("pigments", started)

	started = performance.now()
	const canvas = findCanvas(lanes[0].tree, retentions[0])
	const field = readField(image, lanes[0].tree, canvas, pigments, pigmentOfPixel)
	tick("field", started)

	started = performance.now()
	const marks = buildMarks(image, lanes[0].tree, retentions[0], canvas, pigments, pigmentOfPixel)
	const components = textComponentsOf(marks, image.width * image.height)
	const groups = findTextGroups(components)
	// The pigments a text group licenses for the fg seat are those of its coherent member
	// components (the seat itself is still a pigment).
	const textPigments = textPigmentsOf(marks, groups, components).filter((id) => isFigure(pigments[id]))
	tick("text", started)

	started = performance.now()
	const present = new Set<number>(image.packed)
	const seating = seat(field, pigments, textPigments, (rgb) => !present.has((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]))
	tick("seating", started)

	// Guide stop (P2 machinery), only on a published ramp: candidates are the canvas pigments.
	started = performance.now()
	let stops: GradientStop[] = seating.seating.stops.slice()
	let guide: GuideStopReport | null = null
	const guideStopPigment = new Map<string, number>()
	for (const pigment of pigments) guideStopPigment.set(colorFromRgb(pigment.repr).hex, pigment.id)
	const publishesRamp = seating.seating.form === "ramp" && !seating.seating.surfaceCollapsed
	if (publishesRamp) {
		const candidates = pigments
			.filter((pigment) => pigment.canvasFraction > 0.5)
			.map((pigment) => ({ nodeId: pigment.id, rgb: pigment.repr }))
		const guided = guideStop({ stops: [stops[0], stops[1]], occupancy: occupancyOf(image.packed), candidates })
		stops = guided.stops
		guide = guided.report
	}
	tick("guide-stop", started)

	const s = seating.seating
	// Publication snaps every seat to the native raster (identity without a downscale). A collapsed
	// seat snaps to the same pigment as its partner, so exact equality survives.
	const bgRgb = snapToNative(image, pigmentOfPixel, s.backgroundPigment, s.background)
	let sfRgb = s.surfaceCollapsed ? bgRgb : snapToNative(image, pigmentOfPixel, s.surfacePigment, s.surface)
	const fgRgb = s.escape ? s.foreground : snapToNative(image, pigmentOfPixel, s.foregroundPigment, s.foreground)
	let acRgb = s.accentCollapsed ? fgRgb : snapToNative(image, pigmentOfPixel, s.accentPigment, s.accent)
	// Snapping reads each seat from its own native cloud; two seats distinct at discovery can land
	// within the bar natively (measured once on coverage-set-1: fg #050500 / accent #040600). The
	// contract's only legal answer to a pair inside the bar is the sanctioned collapse, declared.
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
	if (image.full) {
		stops = stops.map((stop, index) =>
			index === 0 ? { color: colorFromRgb(bgRgb), position: 0 } : index === stops.length - 1 ? { color: colorFromRgb(sfRgb), position: 1 } : { color: colorFromRgb(snapToNative(image, pigmentOfPixel, guideStopPigment.get(stop.color.hex) ?? -1, stop.color.rgb)), position: stop.position },
		)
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
			sourceRendition: { path: imagePath, width: (image.full ?? image).width, height: (image.full ?? image).height, format: image.format },
			// The native size: discovery ran on a bounded copy, but every published pixel is native.
			processedSize: { width: (image.full ?? image).width, height: (image.full ?? image).height },
		},
	}

	started = performance.now()
	const validation = validatePalette(palette, { source: accessorOf(image) })
	tick("validate", started)

	return {
		palette,
		violations: validation.violations,
		image,
		lanes,
		retentions,
		partition,
		pigments,
		pigmentOfPixel,
		marks,
		canvas,
		field,
		seating,
		guideStop: guide,
		timings,
	}
}

export const paletteOf: CandidatePalette = async (imagePath) => (await paletteWithDiagnostics(imagePath)).palette

/** Exact-triple check used by the seating's escape. */
export function isExactTriple(image: DecodedImage, rgb: Rgb8): boolean {
	const packed = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
	for (let pixel = 0; pixel < image.packed.length; pixel += 1) if (image.packed[pixel] === packed) return true
	return false
}
