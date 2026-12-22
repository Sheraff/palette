import { createHash } from "node:crypto"
import sharp from "sharp"

import {
	ALPHA_REFUSAL_ARTIFACT_TYPE,
	DECODE_PROVENANCE_ARTIFACT_TYPE,
	DEFAULT_MAXIMUM_INPUT_PIXELS,
	ENCODED_ARTWORK_ARTIFACT_TYPE,
	NATIVE_ARTWORK_DECODE_MECHANISM_ID,
	NATIVE_ARTWORK_DECODE_REVISION,
	NATIVE_RASTER_ARTIFACT_TYPE,
	SUPPORTED_ARTWORK_MEDIA_TYPES,
	type DecodeOperationalErrorCode,
	type EncodedArtworkImage,
	type NativeArtworkDecodeOptions,
	type NativeArtworkDecodeResult,
	type NativeDecodeProvenance,
	type NativeRasterRuntime,
	type NativeSrgb8OpaqueRaster,
	type SupportedArtworkMediaType,
} from "./types.ts"

const SOURCE_IMAGE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/
const SHA256_PATTERN = /^[0-9a-f]{64}$/

export const NATIVE_ARTWORK_DECODE_POLICY = [
	"decoder=sharp-0.33",
	"orientation=auto-exif",
	"alpha=full-source-depth-refusal",
	"colorspace=srgb",
	"channels=3",
	"depth=uchar",
	"resize=none",
	"pages=exactly-one",
].join(";")

const sharpVersions = Object.fromEntries(
	Object.entries(sharp.versions).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0),
)
const sharpVersion = sharp.versions.sharp
if (sharpVersion === undefined) throw new Error("Sharp did not report its runtime version")

export const NATIVE_RASTER_RUNTIME: NativeRasterRuntime = Object.freeze({
	node: process.versions.node,
	platform: process.platform,
	architecture: process.arch,
	sharp: sharpVersion,
	vips: sharp.versions.vips,
	sharpVersionsSha256: createHash("sha256")
		.update(JSON.stringify(sharpVersions), "utf8")
		.digest("hex"),
})

export function isSupportedArtworkMediaType(value: string): value is SupportedArtworkMediaType {
	return (SUPPORTED_ARTWORK_MEDIA_TYPES as readonly string[]).includes(value)
}

export function encodedArtworkImage(
	sourceImageId: string,
	encodedBytes: Uint8Array,
	mediaType: SupportedArtworkMediaType,
): EncodedArtworkImage {
	const data = new Uint8Array(encodedBytes)
	return {
		artifactTypeId: ENCODED_ARTWORK_ARTIFACT_TYPE,
		sourceImageId,
		sourceFingerprint: createHash("sha256").update(data).digest("hex"),
		encodedBytes: {
			data,
			length: data.byteLength,
			mediaType,
		},
	}
}

function operationalError(
	input: Pick<EncodedArtworkImage, "sourceImageId">,
	code: DecodeOperationalErrorCode,
	message: string,
): NativeArtworkDecodeResult {
	return {
		kind: "operational-error",
		error: {
			mechanismId: NATIVE_ARTWORK_DECODE_MECHANISM_ID,
			sourceImageId: input.sourceImageId,
			code,
			message,
		},
	}
}

function validateInput(input: EncodedArtworkImage): string | undefined {
	if (input.artifactTypeId !== ENCODED_ARTWORK_ARTIFACT_TYPE) return "Unexpected encoded artwork artifact type"
	if (!SOURCE_IMAGE_ID_PATTERN.test(input.sourceImageId)) return "sourceImageId does not satisfy the native raster identity contract"
	if (!SHA256_PATTERN.test(input.sourceFingerprint)) return "sourceFingerprint must be a lowercase SHA-256 digest"
	if (!(input.encodedBytes.data instanceof Uint8Array)) return "encodedBytes.data must be a Uint8Array"
	if (!Number.isSafeInteger(input.encodedBytes.length) || input.encodedBytes.length <= 0) {
		return "encodedBytes.length must be a positive safe integer"
	}
	if (input.encodedBytes.length !== input.encodedBytes.data.byteLength) {
		return "encodedBytes.length does not match the supplied byte length"
	}
	if (!isSupportedArtworkMediaType(input.encodedBytes.mediaType)) return "Unsupported declared artwork media type"
	return undefined
}

function detectedMediaType(metadata: sharp.Metadata): SupportedArtworkMediaType | undefined {
	if (metadata.format === "jpeg") return "image/jpeg"
	if (metadata.format === "png") return "image/png"
	if (metadata.format === "webp") return "image/webp"
	if (metadata.format === "gif") return "image/gif"
	if (metadata.format === "heif" && metadata.compression === "av1") return "image/avif"
	return undefined
}

function positiveDimension(value: number | undefined): value is number {
	return value !== undefined && Number.isSafeInteger(value) && value > 0
}

function provenance(
	input: EncodedArtworkImage,
	metadata: sharp.Metadata,
	detectedFormat: SupportedArtworkMediaType,
	output?: NativeDecodeProvenance["output"],
): NativeDecodeProvenance {
	return {
		artifactTypeId: DECODE_PROVENANCE_ARTIFACT_TYPE,
		mechanismId: NATIVE_ARTWORK_DECODE_MECHANISM_ID,
		mechanismRevision: NATIVE_ARTWORK_DECODE_REVISION,
		sourceImageId: input.sourceImageId,
		sourceFingerprint: input.sourceFingerprint,
		encodedByteLength: input.encodedBytes.length,
		declaredMediaType: input.encodedBytes.mediaType,
		detectedFormat,
		encodedWidth: metadata.width!,
		encodedHeight: metadata.height!,
		orientation: metadata.orientation ?? 1,
		pages: metadata.pages ?? 1,
		sourceHasAlpha: metadata.hasAlpha ?? false,
		policy: NATIVE_ARTWORK_DECODE_POLICY,
		runtime: NATIVE_RASTER_RUNTIME,
		...(output === undefined ? {} : { output }),
	}
}

function identifyRaster(
	input: EncodedArtworkImage,
	raster: Omit<NativeSrgb8OpaqueRaster, "artifactTypeId" | "sourceImageId" | "nativeRasterId" | "allPixelsOpaque">,
): { nativeRasterId: string, pixelSha256: string } {
	const pixelSha256 = createHash("sha256").update(raster.data).digest("hex")
	const manifest = JSON.stringify({
		mechanismRevision: NATIVE_ARTWORK_DECODE_REVISION,
		policy: NATIVE_ARTWORK_DECODE_POLICY,
		runtime: NATIVE_RASTER_RUNTIME,
		sourceImageId: input.sourceImageId,
		sourceFingerprint: input.sourceFingerprint,
		width: raster.width,
		height: raster.height,
		channels: raster.channels,
		depth: raster.depth,
		colorSpace: raster.colorSpace,
		pixelSha256,
	})
	const digest = createHash("sha256").update(manifest, "utf8").digest("hex")
	return { nativeRasterId: `native-raster-sha256:${digest}`, pixelSha256 }
}

export function assertNativeSrgb8OpaqueRaster(value: NativeSrgb8OpaqueRaster): void {
	if (value.artifactTypeId !== NATIVE_RASTER_ARTIFACT_TYPE || !SOURCE_IMAGE_ID_PATTERN.test(value.sourceImageId)) {
		throw new TypeError("Invalid native raster artifact identity")
	}
	if (!/^native-raster-sha256:[0-9a-f]{64}$/.test(value.nativeRasterId)) {
		throw new TypeError("Invalid native raster decode identity")
	}
	if (!positiveDimension(value.width) || !positiveDimension(value.height)) {
		throw new RangeError("Native raster dimensions must be positive safe integers")
	}
	if (value.channels !== 3 || value.depth !== "uchar" || value.colorSpace !== "srgb" || value.allPixelsOpaque !== true) {
		throw new TypeError("Native raster must be opaque three-channel sRGB uchar data")
	}
	if (!(value.data instanceof Uint8Array) || value.data.byteLength !== value.width * value.height * 3) {
		throw new RangeError("Native raster byte length does not match its dimensions")
	}
}

export async function decodeNativeArtwork(
	input: EncodedArtworkImage,
	options: NativeArtworkDecodeOptions = {},
): Promise<NativeArtworkDecodeResult> {
	const invalidInput = validateInput(input)
	if (invalidInput !== undefined) return operationalError(input, "invalid-input", invalidInput)

	const maximumInputPixels = options.maximumInputPixels ?? DEFAULT_MAXIMUM_INPUT_PIXELS
	if (!Number.isSafeInteger(maximumInputPixels) || maximumInputPixels <= 0) {
		return operationalError(input, "invalid-input", "maximumInputPixels must be a positive safe integer")
	}

	const bytes = new Uint8Array(input.encodedBytes.data)
	const observedFingerprint = createHash("sha256").update(bytes).digest("hex")
	if (observedFingerprint !== input.sourceFingerprint) {
		return operationalError(input, "fingerprint-mismatch", "Encoded artwork bytes do not match sourceFingerprint")
	}

	let metadata: sharp.Metadata
	try {
		metadata = await sharp(bytes, { limitInputPixels: false }).metadata()
	} catch (error) {
		return operationalError(input, "decode-failed", `Sharp could not read artwork metadata: ${error instanceof Error ? error.message : String(error)}`)
	}

	const mediaType = detectedMediaType(metadata)
	if (mediaType === undefined) {
		return operationalError(input, "unsupported-media-type", `Sharp detected unsupported format ${metadata.format ?? "unknown"}`)
	}
	if (mediaType !== input.encodedBytes.mediaType) {
		return operationalError(input, "media-type-mismatch", `Declared ${input.encodedBytes.mediaType}, detected ${mediaType}`)
	}
	const pages = metadata.pages ?? 1
	if (!Number.isSafeInteger(pages) || pages !== 1) {
		return operationalError(input, "multi-page-input", `Expected exactly one artwork page, got ${pages}`)
	}
	if (!positiveDimension(metadata.width) || !positiveDimension(metadata.height)) {
		return operationalError(input, "decode-failed", "Sharp did not report positive native image dimensions")
	}
	const encodedPixels = metadata.width * metadata.height
	if (!Number.isSafeInteger(encodedPixels) || encodedPixels > maximumInputPixels) {
		return operationalError(input, "pixel-limit-exceeded", `Artwork exceeds the ${maximumInputPixels} pixel limit`)
	}
	const orientation = metadata.orientation ?? 1
	if (!Number.isSafeInteger(orientation) || orientation < 1 || orientation > 8) {
		return operationalError(input, "decode-failed", `Invalid EXIF orientation ${orientation}`)
	}

	let stats: sharp.Stats
	try {
		stats = await sharp(bytes, { limitInputPixels: maximumInputPixels }).stats()
	} catch (error) {
		return operationalError(input, "decode-failed", `Sharp could not inspect artwork opacity: ${error instanceof Error ? error.message : String(error)}`)
	}
	if (!stats.isOpaque) {
		const alpha = stats.channels.at(-1)
		return {
			kind: "alpha-refusal",
			refusal: {
				artifactTypeId: ALPHA_REFUSAL_ARTIFACT_TYPE,
				sourceImageId: input.sourceImageId,
				alphaObserved: true,
				reason: "non-opaque-pixels",
				alphaMinimum: alpha?.min ?? 0,
				alphaMaximum: alpha?.max ?? 0,
			},
			provenance: provenance(input, metadata, mediaType),
		}
	}

	let decoded: { data: Buffer, info: sharp.OutputInfo }
	try {
		decoded = await sharp(bytes, { limitInputPixels: maximumInputPixels })
			.rotate()
			.toColourspace("srgb")
			.removeAlpha()
			.raw({ depth: "uchar" })
			.toBuffer({ resolveWithObject: true })
	} catch (error) {
		return operationalError(input, "decode-failed", `Sharp could not decode artwork pixels: ${error instanceof Error ? error.message : String(error)}`)
	}

	const decodedPixels = decoded.info.width * decoded.info.height
	if (!Number.isSafeInteger(decodedPixels) || decodedPixels !== encodedPixels || decodedPixels > maximumInputPixels) {
		return operationalError(input, "unexpected-output", "Decoded native pixel count differs from the encoded native lattice")
	}
	if (decoded.info.channels !== 3 || decoded.data.byteLength !== decodedPixels * 3) {
		return operationalError(
			input,
			"unexpected-output",
			`Expected RGB uchar output, got ${decoded.info.channels} channels and ${decoded.data.byteLength} bytes`,
		)
	}

	const rasterData = new Uint8Array(decoded.data)
	const rasterCore = {
		width: decoded.info.width,
		height: decoded.info.height,
		channels: 3 as const,
		depth: "uchar" as const,
		colorSpace: "srgb" as const,
		data: rasterData,
	}
	const identity = identifyRaster(input, rasterCore)
	const nativeRaster: NativeSrgb8OpaqueRaster = {
		artifactTypeId: NATIVE_RASTER_ARTIFACT_TYPE,
		sourceImageId: input.sourceImageId,
		nativeRasterId: identity.nativeRasterId,
		...rasterCore,
		allPixelsOpaque: true,
	}
	assertNativeSrgb8OpaqueRaster(nativeRaster)
	return {
		kind: "success",
		nativeRaster,
		provenance: provenance(input, metadata, mediaType, {
			width: nativeRaster.width,
			height: nativeRaster.height,
			pixelSha256: identity.pixelSha256,
		}),
	}
}
