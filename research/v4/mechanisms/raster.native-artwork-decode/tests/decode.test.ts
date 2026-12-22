import assert from "node:assert/strict"
import test from "node:test"

import { knownGoodDecodeFixtures } from "../fixtures/known-good.ts"
import {
	assertNativeSrgb8OpaqueRaster,
	decodeNativeArtwork,
	encodedArtworkImage,
	NATIVE_ARTWORK_DECODE_POLICY,
	NATIVE_RASTER_ARTIFACT_TYPE,
	type NativeSrgb8OpaqueRaster,
} from "../src/index.ts"

const fixtures = new Map(knownGoodDecodeFixtures().map((fixture) => [fixture.id, fixture]))

function fixture(id: string) {
	const value = fixtures.get(id)
	assert.ok(value, `Missing fixture ${id}`)
	return value
}

for (const knownGood of fixtures.values()) {
	test(`known-good fixture: ${knownGood.id}`, async () => {
		const result = await decodeNativeArtwork(knownGood.input)
		assert.equal(result.kind, knownGood.expected.kind)
		if (knownGood.expected.kind === "success") {
			assert.equal(result.kind, "success")
			assert.deepEqual(
				[result.nativeRaster.width, result.nativeRaster.height],
				[knownGood.expected.width, knownGood.expected.height],
			)
			assert.deepEqual([...result.nativeRaster.data], knownGood.expected.rgb)
			assertNativeSrgb8OpaqueRaster(result.nativeRaster)
		} else if (knownGood.expected.kind === "alpha-refusal") {
			assert.equal(result.kind, "alpha-refusal")
			assert.equal(result.refusal.alphaMinimum, knownGood.expected.alphaMinimum)
			assert.equal(result.refusal.reason, "non-opaque-pixels")
		} else {
			assert.equal(result.kind, "operational-error")
			assert.equal(result.error.code, knownGood.expected.code)
		}
	})
}

test("success emits the frozen native raster product and separate provenance", async () => {
	const result = await decodeNativeArtwork(fixture("opaque-rgb-png").input)
	assert.equal(result.kind, "success")
	assert.equal(result.nativeRaster.artifactTypeId, NATIVE_RASTER_ARTIFACT_TYPE)
	assert.equal(result.nativeRaster.sourceImageId, "fixture:opaque-rgb-png")
	assert.match(result.nativeRaster.nativeRasterId, /^native-raster-sha256:[0-9a-f]{64}$/)
	assert.equal(result.nativeRaster.channels, 3)
	assert.equal(result.nativeRaster.depth, "uchar")
	assert.equal(result.nativeRaster.colorSpace, "srgb")
	assert.equal(result.nativeRaster.allPixelsOpaque, true)
	assert.equal(result.provenance.policy, NATIVE_ARTWORK_DECODE_POLICY)
	assert.equal(result.provenance.encodedByteLength, fixture("opaque-rgb-png").input.encodedBytes.length)
	assert.match(result.provenance.output?.pixelSha256 ?? "", /^[0-9a-f]{64}$/)
	assert.match(result.provenance.runtime.sharpVersionsSha256, /^[0-9a-f]{64}$/)
})

test("an all-opaque alpha channel is removed rather than refused", async () => {
	const result = await decodeNativeArtwork(fixture("opaque-rgba-png").input)
	assert.equal(result.kind, "success")
	assert.equal(result.provenance.sourceHasAlpha, true)
	assert.deepEqual([...result.nativeRaster.data], [12, 34, 56, 78, 90, 123, 145, 167, 189, 210, 220, 230])
})

test("EXIF orientation changes axes without changing native pixel count", async () => {
	const result = await decodeNativeArtwork(fixture("exif-orientation-6-png").input)
	assert.equal(result.kind, "success")
	assert.equal(result.provenance.orientation, 6)
	assert.deepEqual([result.provenance.encodedWidth, result.provenance.encodedHeight], [2, 3])
	assert.deepEqual([result.nativeRaster.width, result.nativeRaster.height], [3, 2])
	assert.equal(result.nativeRaster.width * result.nativeRaster.height, 6)
})

test("the mechanism detects source mutation through its custody fingerprint", async () => {
	const input = fixture("opaque-rgb-png").input
	const result = await decodeNativeArtwork({ ...input, sourceFingerprint: "0".repeat(64) })
	assert.equal(result.kind, "operational-error")
	assert.equal(result.error.code, "fingerprint-mismatch")
})

test("the mechanism rejects a declared media type that differs from decoded bytes", async () => {
	const source = fixture("opaque-rgb-png").input
	const input = encodedArtworkImage("fixture:wrong-media", source.encodedBytes.data, "image/jpeg")
	const result = await decodeNativeArtwork(input)
	assert.equal(result.kind, "operational-error")
	assert.equal(result.error.code, "media-type-mismatch")
})

test("the native pixel bound is explicit and inclusive", async () => {
	const input = fixture("opaque-rgb-png").input
	const accepted = await decodeNativeArtwork(input, { maximumInputPixels: 6 })
	assert.equal(accepted.kind, "success")
	const refused = await decodeNativeArtwork(input, { maximumInputPixels: 5 })
	assert.equal(refused.kind, "operational-error")
	assert.equal(refused.error.code, "pixel-limit-exceeded")
})

test("decode identity and bytes are deterministic within the pinned runtime", async () => {
	const input = fixture("opaque-rgb-png").input
	const first = await decodeNativeArtwork(input)
	const second = await decodeNativeArtwork(input)
	assert.equal(first.kind, "success")
	assert.equal(second.kind, "success")
	assert.equal(first.nativeRaster.nativeRasterId, second.nativeRaster.nativeRasterId)
	assert.deepEqual(first.nativeRaster.data, second.nativeRaster.data)
	assert.deepEqual(first.provenance, second.provenance)
})

test("successful output satisfies a downstream native-raster handoff", async () => {
	function consumeNativeRaster(input: NativeSrgb8OpaqueRaster): string {
		assertNativeSrgb8OpaqueRaster(input)
		return `${input.sourceImageId}:${input.width}x${input.height}:${input.data.byteLength}`
	}
	const result = await decodeNativeArtwork(fixture("opaque-rgb-png").input)
	assert.equal(result.kind, "success")
	assert.equal(consumeNativeRaster(result.nativeRaster), "fixture:opaque-rgb-png:3x2:18")
})

test("input construction and product output own their byte storage", async () => {
	const original = new Uint8Array(fixture("opaque-rgb-png").input.encodedBytes.data)
	const input = encodedArtworkImage("fixture:owned-bytes", original, "image/png")
	original.fill(0)
	const result = await decodeNativeArtwork(input)
	assert.equal(result.kind, "success")
	assert.notEqual(result.nativeRaster.data.buffer, input.encodedBytes.data.buffer)
})
