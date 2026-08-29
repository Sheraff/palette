/**
 * `b-tree-first` — the Phase 3 Arm B candidate, as a dev-loop module.
 *
 * Pipeline: decode → three trees of shapes → persistence retention → patches → pigments → canvas by
 * majority descent → field form (bg, surface, gradient) → text groups → seating → guide stop →
 * contract validation (hard mode, source support included).
 */

import { CONTRACT_VERSION } from "../../../src/contract/constants.ts"
import { colorFromRgb } from "../../../src/contract/color.ts"
import { DEFAULT_CONTRAST_PARAMETERS, resolveContrastParameters, validatePalette } from "../../../src/contract/invariants.ts"
import type { GradientStop, Palette, PixelAccessor, Rgb8, Violation } from "../../../src/contract/types.ts"
import { hashFileBytes } from "../../../src/devloop/code-version.ts"
import type { CandidatePalette } from "../../../src/devloop/types.ts"
import { ALGORITHM_VERSION, PREPROCESSING_VERSION } from "./arm-constants.ts"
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
	return {
		width: image.width,
		height: image.height,
		getPixel: (x, y) => unpack(image.packed[y * image.width + x]),
	}
}

export async function paletteWithDiagnostics(imagePath: string): Promise<Diagnostics> {
	const timings: Record<string, number> = {}
	const tick = (label: string, started: number): void => {
		timings[label] = (timings[label] ?? 0) + (performance.now() - started)
	}

	let started = performance.now()
	const image = await decodeImage(imagePath)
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
	const canvas = findCanvas(lanes[0].tree)
	const field = readField(image, lanes[0].tree, canvas, pigments, pigmentOfPixel)
	tick("field", started)

	started = performance.now()
	const marks = buildMarks(image, lanes[0].tree, retentions[0], canvas, pigments, pigmentOfPixel)
	const groups = findTextGroups(textComponentsOf(marks, image.width * image.height))
	// A text group is a colour cluster of components; the pigments it licenses for the fg seat are
	// the pigments its member components belong to (the seat itself is still a pigment).
	const textPigments = textPigmentsOf(marks, groups.map((group) => group.clusterId)).filter((id) => isFigure(pigments[id]))
	tick("text", started)

	started = performance.now()
	const present = new Set<number>(image.packed)
	const seating = seat(field, pigments, textPigments, (rgb) => !present.has((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]))
	tick("seating", started)

	// Guide stop (P2 machinery), only on a published ramp: candidates are the canvas pigments.
	started = performance.now()
	let stops: GradientStop[] = seating.seating.stops.slice()
	let guide: GuideStopReport | null = null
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
	const background = colorFromRgb(s.background)
	const surface = colorFromRgb(s.surface)
	const foreground = colorFromRgb(s.foreground)
	const accent = colorFromRgb(s.accent)
	const palette: Palette = {
		contractVersion: CONTRACT_VERSION,
		roles: { background, surface, foreground, accent },
		gradient: publishesRamp ? { stops: stops as unknown as readonly [GradientStop, GradientStop, ...GradientStop[]] } : null,
		collapse: { surfaceCollapsed: surface.hex === background.hex, accentCollapsed: accent.hex === foreground.hex },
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
