export const NATIVE_ARTWORK_DECODE_MECHANISM_ID = "raster.native-artwork-decode" as const
export const NATIVE_ARTWORK_DECODE_REVISION = "raster.native-artwork-decode-v1" as const
export const ENCODED_ARTWORK_ARTIFACT_TYPE = "artifact.source.encoded-artwork-image.v1" as const
export const NATIVE_RASTER_ARTIFACT_TYPE = "artifact.raster.native-srgb8-opaque.v1" as const
export const ALPHA_REFUSAL_ARTIFACT_TYPE = "artifact.decision.alpha-not-opaque-refusal.v1" as const
export const DECODE_PROVENANCE_ARTIFACT_TYPE = "artifact.custody.native-decode-provenance.v1" as const
export const DEFAULT_MAXIMUM_INPUT_PIXELS = 2_100_000

export const SUPPORTED_ARTWORK_MEDIA_TYPES = [
	"image/avif",
	"image/gif",
	"image/jpeg",
	"image/png",
	"image/webp",
] as const

export type SupportedArtworkMediaType = typeof SUPPORTED_ARTWORK_MEDIA_TYPES[number]

export interface EncodedArtworkBytes {
	readonly data: Uint8Array
	readonly length: number
	readonly mediaType: SupportedArtworkMediaType
}

export interface EncodedArtworkImage {
	readonly artifactTypeId: typeof ENCODED_ARTWORK_ARTIFACT_TYPE
	readonly sourceImageId: string
	readonly sourceFingerprint: string
	readonly encodedBytes: EncodedArtworkBytes
}

export interface NativeRasterRuntime {
	readonly node: string
	readonly platform: NodeJS.Platform
	readonly architecture: string
	readonly sharp: string
	readonly vips: string
	readonly sharpVersionsSha256: string
}

export interface NativeSrgb8OpaqueRaster {
	readonly artifactTypeId: typeof NATIVE_RASTER_ARTIFACT_TYPE
	readonly sourceImageId: string
	readonly nativeRasterId: string
	readonly width: number
	readonly height: number
	readonly channels: 3
	readonly depth: "uchar"
	readonly colorSpace: "srgb"
	readonly allPixelsOpaque: true
	readonly data: Uint8Array
}

export interface AlphaNotOpaqueRefusal {
	readonly artifactTypeId: typeof ALPHA_REFUSAL_ARTIFACT_TYPE
	readonly sourceImageId: string
	readonly alphaObserved: true
	readonly reason: "non-opaque-pixels"
	readonly alphaMinimum: number
	readonly alphaMaximum: number
}

export interface NativeDecodeProvenance {
	readonly artifactTypeId: typeof DECODE_PROVENANCE_ARTIFACT_TYPE
	readonly mechanismId: typeof NATIVE_ARTWORK_DECODE_MECHANISM_ID
	readonly mechanismRevision: typeof NATIVE_ARTWORK_DECODE_REVISION
	readonly sourceImageId: string
	readonly sourceFingerprint: string
	readonly encodedByteLength: number
	readonly declaredMediaType: SupportedArtworkMediaType
	readonly detectedFormat: string
	readonly encodedWidth: number
	readonly encodedHeight: number
	readonly orientation: number
	readonly pages: number
	readonly sourceHasAlpha: boolean
	readonly policy: string
	readonly runtime: NativeRasterRuntime
	readonly output?: {
		readonly width: number
		readonly height: number
		readonly pixelSha256: string
	}
}

export type DecodeOperationalErrorCode =
	| "invalid-input"
	| "fingerprint-mismatch"
	| "decode-failed"
	| "unsupported-media-type"
	| "media-type-mismatch"
	| "multi-page-input"
	| "pixel-limit-exceeded"
	| "unexpected-output"

export interface DecodeOperationalError {
	readonly mechanismId: typeof NATIVE_ARTWORK_DECODE_MECHANISM_ID
	readonly sourceImageId: string
	readonly code: DecodeOperationalErrorCode
	readonly message: string
}

export type NativeArtworkDecodeResult =
	| {
		readonly kind: "success"
		readonly nativeRaster: NativeSrgb8OpaqueRaster
		readonly provenance: NativeDecodeProvenance
	}
	| {
		readonly kind: "alpha-refusal"
		readonly refusal: AlphaNotOpaqueRefusal
		readonly provenance: NativeDecodeProvenance
	}
	| {
		readonly kind: "operational-error"
		readonly error: DecodeOperationalError
	}

export interface NativeArtworkDecodeOptions {
	readonly maximumInputPixels?: number
}
