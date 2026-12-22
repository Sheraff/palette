# `raster.native-artwork-decode`

Decode one supplied artwork file into an orientation-correct, native-dimension, three-channel opaque
sRGB8 raster without resampling. If any decoded source pixel is not opaque, emit the explicit alpha
refusal product instead. Malformed files, media-type mismatches, page-count violations, and resource
limits are operational failures and are not product branches.

## Contract

- Input: `artifact.source.encoded-artwork-image.v1`.
- Success: `artifact.raster.native-srgb8-opaque.v1`.
- Refusal: `artifact.decision.alpha-not-opaque-refusal.v1`.
- Custody sidecar: `artifact.custody.native-decode-provenance.v1`.
- Default native pixel limit: 2,100,000.
- Supported declared media types: AVIF, GIF, JPEG, PNG, and WebP.
- Multi-page or animated images are refused operationally.

The implementation copies encoded and decoded bytes into mechanism-owned storage, verifies the source
SHA-256, applies EXIF orientation, converts to sRGB, removes only a uniformly opaque alpha channel, and
does not resize. The native raster identity binds the source, policy, Sharp/libvips runtime, dimensions,
and exact pixel hash.

Sharp's full-source-depth opacity statistics and the RGB8 product raster currently require two image
evaluations. This avoids accepting a near-opaque high-bit-depth alpha value that an 8-bit scan could
round to 255. The behavior is correct but remains an explicit performance cost to measure.

## Fixtures And Tests

`fixtures/known-good.ts` contains frozen encoded bytes for JPEG, PNG, WebP, AVIF, GIF, uniformly opaque
RGBA, EXIF orientation, partial transparency, full transparency, animation refusal, and malformed
input. Expected product pixels are declared independently from the decoder invocation.

```sh
NODE_NO_WARNINGS=1 node --experimental-strip-types --test \
  research/v4/mechanisms/raster.native-artwork-decode/tests/*.test.ts

pnpm exec tsc -p research/v4/mechanisms/raster.native-artwork-decode/tsconfig.json
```

## Visual Review

Generate a self-contained review page for any supported image:

```sh
NODE_NO_WARNINGS=1 node --experimental-strip-types \
  research/v4/mechanisms/raster.native-artwork-decode/visualization/render-review.ts \
  input.png /tmp/native-decode-review.html source-id image/png
```

The page compares the browser's source rendering with the exact product raster, exposes identities and
dimensions, displays alpha refusal over a checkerboard, and downloads a typed evaluation record. The
browser rendering is contextual; fixture pixel checks remain the mechanical correctness authority.

## Evaluation

Scoped question:

> Does the result preserve the artwork's visible native orientation, dimensions, and color while
> making non-opaque refusal clear?

Falsifier:

> Any visible rotation, reflection, crop, resampling, color-management defect, opaque-image refusal,
> or successful publication of genuine transparency.

Human verdicts are `pass`, `defect`, or `unsure`. Defects require a named defect label. The score is the
visible-defect-free rate among decided reviews, with unsure reviews and per-label counts retained. No
human score exists yet; the mechanism remains awaiting human evaluation.

## Graph Status

The capability branch plan still models every proposed mechanism and sidecar as unavailable by policy.
This folder records the newer implementation state locally; the generated graph should be promoted only
through a separate readiness-model or census update, not by hand-editing generated files.
