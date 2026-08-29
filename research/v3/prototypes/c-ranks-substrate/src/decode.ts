/**
 * Decode — native resolution, OKLab planes, eligibility (alpha < 255 excluded, never matted), the
 * per-pixel regional same-colour bar, and **linear-light planes** for the blur ladder.
 *
 * Provenance: ported from P3 `.worktrees/p3-fields/research/v3/prototypes/p3-fields/src/decode.ts`
 * (commit 7c4b5d96) with one addition — the linear planes — taken from P6's
 * `substrate/decode.ts` idea (blur in linear light; blurring OKLab darkens every edge). The sRGB →
 * linear table is P6's construction re-derived here.
 */

import sharp from "sharp"
import { colorFromRgb, colorRegion, rgbToOkLab } from "../../../src/contract/color.ts"
import { COLOR_REGIONS, SAME_COLOR_BAR_BY_REGION } from "../../../src/contract/constants.ts"
import type { Rgb8, TransparencyReport } from "../../../src/contract/types.ts"

export class CDecodeError extends Error {
	override readonly name = "CDecodeError"
}

export type DecodedImage = Readonly<{
	width: number
	height: number
	longEdge: number
	format: string
	/** Interleaved 8-bit sRGB, length 3N. */
	rgb: Uint8Array
	/** Interleaved OKLab, length 3N. */
	lab: Float64Array
	/** Linear-light planes for the ladder (Float32, length N each). */
	linear: Readonly<{ red: Float32Array; green: Float32Array; blue: Float32Array }>
	eligible: Uint8Array
	eligibleIndices: Int32Array
	/** The same-colour bar of each pixel's own region (frozen contract values). */
	bar: Float64Array
	transparency: TransparencyReport
}>

export function pixelRgb(image: DecodedImage, index: number): Rgb8 {
	const at = index * 3
	return [image.rgb[at], image.rgb[at + 1], image.rgb[at + 2]]
}

const REGION_BAR_BY_INDEX = COLOR_REGIONS.map((region) => SAME_COLOR_BAR_BY_REGION[region])

/** sRGB 8-bit → linear light. [INHERITED] — the sRGB transfer function's own constants. */
const SRGB_TO_LINEAR = (() => {
	const table = new Float64Array(256)
	for (let v = 0; v < 256; v += 1) {
		const c = v / 255
		table[v] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
	}
	return table
})()

export async function decodeImage(imagePath: string): Promise<DecodedImage> {
	const handle = sharp(imagePath)
	const metadata = await handle.metadata()
	if (metadata.width === undefined || metadata.height === undefined) {
		throw new CDecodeError(`no header dimensions for ${imagePath}`)
	}
	const { data, info } = await handle.toColourspace("srgb").raw().toBuffer({ resolveWithObject: true })
	const channels = info.channels
	if (channels !== 3 && channels !== 4) {
		throw new CDecodeError(`unsupported channel count ${channels} for ${imagePath}`)
	}
	const width = info.width
	const height = info.height
	const count = width * height
	const rgb = new Uint8Array(count * 3)
	const lab = new Float64Array(count * 3)
	const red = new Float32Array(count)
	const green = new Float32Array(count)
	const blue = new Float32Array(count)
	const eligible = new Uint8Array(count)
	const bar = new Float64Array(count)
	const regionOfColor = new Map<number, number>()
	const labOfColor = new Map<number, [number, number, number]>()
	let transparentCount = 0
	let eligibleCount = 0

	for (let index = 0; index < count; index += 1) {
		const from = index * channels
		const r = data[from]
		const g = data[from + 1]
		const b = data[from + 2]
		const to = index * 3
		rgb[to] = r
		rgb[to + 1] = g
		rgb[to + 2] = b
		red[index] = SRGB_TO_LINEAR[r]
		green[index] = SRGB_TO_LINEAR[g]
		blue[index] = SRGB_TO_LINEAR[b]
		const opaque = channels === 3 || data[from + 3] === 255
		if (!opaque) {
			transparentCount += 1
			continue
		}
		eligible[index] = 1
		eligibleCount += 1
		const packed = (r << 16) | (g << 8) | b
		let region = regionOfColor.get(packed)
		let okLab = labOfColor.get(packed)
		if (region === undefined || okLab === undefined) {
			region = COLOR_REGIONS.indexOf(colorRegion(colorFromRgb([r, g, b])))
			regionOfColor.set(packed, region)
			const l = rgbToOkLab([r, g, b])
			okLab = [l[0], l[1], l[2]]
			labOfColor.set(packed, okLab)
		}
		bar[index] = REGION_BAR_BY_INDEX[region]
		lab[to] = okLab[0]
		lab[to + 1] = okLab[1]
		lab[to + 2] = okLab[2]
	}
	if (eligibleCount === 0) throw new CDecodeError(`${imagePath} has no opaque pixels`)

	const eligibleIndices = new Int32Array(eligibleCount)
	let cursor = 0
	for (let index = 0; index < count; index += 1) {
		if (eligible[index] === 1) {
			eligibleIndices[cursor] = index
			cursor += 1
		}
	}
	return {
		width,
		height,
		longEdge: Math.max(width, height),
		format: metadata.format ?? "unknown",
		rgb,
		lab,
		linear: { red, green, blue },
		eligible,
		eligibleIndices,
		bar,
		transparency: {
			hasAlphaChannel: channels === 4,
			hasTransparentPixels: transparentCount > 0,
			transparentFraction: transparentCount / count,
		},
	}
}
