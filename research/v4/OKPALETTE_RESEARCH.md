# OKPalette: extraction mechanisms relevant to four-role UI palettes

Researched 2026-09-15. Source inspection and small exploratory checks, not a human-quality
evaluation. The findings concern the deployed assets identified below.

## Bottom line

OKPalette is a useful source of competing color-discovery and candidate-selection mechanisms.
Its most transferable ideas are population compression, chromatic-family reweighting, and
blend-redundancy evidence. Its visual explanation of selection is also useful for our workbench.

Its final palette is an unordered-by-role set of representative colors. Our product needs a joint
`background`, `surface`, `foreground`, `accent` treatment with source fidelity, role relationships,
and contrast. Four selected swatches do not establish those properties. The current project contract
has four role slots and permits explicit partner collapse; it does not require four distinct RGB
triples on every artwork. See `PROJECT.md`, sections 1.1–1.3.

The relevant adaptation is to try these mechanisms independently, on native source evidence, with
typed downstream products and separate human review. Internal candidate count should remain
independent of the four-role output requirement.

## Sources and method

Primary deployed sources:

- [Site and HTML](https://okpalette.color.pizza/) — controls, sample images, diagnostic UI.
- [Extraction worker](https://okpalette.color.pizza/assets/worker-hmkk8GKN.js) — actual extraction,
  image analysis, histogram, weighting, selection, and finalization.
- [Main application bundle](https://okpalette.color.pizza/assets/main-Ch2JrxWR.js) — input resizing,
  worker invocation, display-color conversion, marker handling, debug visualization, and export.

Observed asset identities, SHA-256 of the fetched response body:

| Asset | Bytes | SHA-256 |
| --- | ---: | --- |
| Worker | 20,129 | `1406a5d3e944f782192e1d85270c6221d13f70b62a6aa2db9a0e846fefe54379` |
| Main bundle | 187,547 | `4d428494f69db43e69eda122293b593d776b8c86c07a9e4bfe59561be11e5c0d` |

The browser's delivered worker was inspected directly. Its message handler was also invoked in a
Node VM with synthetic opaque RGBA buffers. The live site was exercised with its own `fish.jpeg`
example, automatic extraction, the debug view, and a locked four-color request. No project-corpus
quality benchmark or human acceptance score was collected.

The deployed bundle carries a proprietary-code notice. This note describes mechanisms and observed
behavior; publicly delivered JavaScript is not evidence of an open-source license.

## How the deployed extractor works

### 1. Decode, bound the image, and convert to perceptual coordinates

The application decodes an image through browser image APIs, scales its longest edge to at most
1,200 pixels, and reads a canvas. It requests Display-P3 canvas/ImageData where available, with a
fallback. The worker has separate sRGB and Display-P3 conversion paths to OKLab.

The worker makes two different regular-grid passes:

- Global statistics use a stride derived from a 10,000-sample target.
- Histogram construction uses a stride derived from a 250,000-sample target.

These targets are not strict sample caps: the stride is an integer floor of a square-root ratio.
Histogram construction skips alpha below 128; the statistics pass does not use the same alpha gate.

**Transfer:** perceptual conversion is already in our census. The application's resampling is
incompatible with our current native/no-resampling input policy. A native adaptation must measure
its own cost and preserve small marks rather than inherit the browser's speed/fidelity compromise.

Source anchors: main bundle image-loading function `Gs`; worker `analyzeImage`, `buildHistogram`,
`resolveInput`, and color conversion functions. Minified identifiers may change on redeployment.

### 2. Estimate image-wide lightness and chroma tendencies

`analyzeImage` computes means and standard deviations of OKLab lightness and chroma. The piecewise
heuristics in `computeAdaptiveParams` derive light/dark and muted/saturated selection biases.

One particularly relevant branch recognizes mainly low-chroma images with relatively large chroma
variation. It labels these `hasSparseColor` and increases the saturation bias. The intuition is that
a mostly neutral picture may contain small colored details worth retaining.

The UI label “Sparse Color” should therefore not be interpreted as an exact count of distinct
colors. Likewise, its average-lightness/chroma statistics are computed from sampled image pixels,
despite some HTML tooltip wording referring to a palette average.

The sliders reweight selection; they do not simply change the saturation or lightness of every
published swatch.

**Transfer:** useful image descriptors and a testable adaptive-weighting hypothesis. Global statistics
do not identify which small mark matters, which object is the field, or whether a color can serve as
text. Keep the descriptors available separately from any consequential bias policy.

### 3. Build a cylindrical OKLCH histogram, retaining OKLab averages

Defaults divide the color domain into:

- 16 lightness sectors;
- 16 chroma sectors, with a chroma ceiling of 0.4;
- 48 hue sectors.

That is 12,288 possible bins. Colors with chroma below 0.01 share a hue bucket, limiting meaningless
hue fragmentation near gray.

Each occupied bin retains population, sums of OKLab coordinates, and one reservoir-sampled pixel
position. `buildCandidates` uses the bin's **mean OKLab color**, not the stored pixel's color.

**Transfer:** neutral-axis treatment and explicit color-distribution inspection are useful. Fixed
grid boundaries can split similar colors or merge meaningful differences; bin means are not literal
source colors. Existing census overlap: `color.oklab-working-space`, `evidence.family-quantization`,
and `candidate.representative-strategies`.

### 4. Compress population differences and apply perceptual biases

`computeBinWeight` and `weightHistogram` combine population with lightness/chroma preferences,
attenuation of very dark low-chroma material, and conditional chromatic boosts. Occupied-bin
importance then receives logarithmic compression and normalization.

The conceptual change is substantial: a color covering 100 times more pixels need not receive
100 times more selection importance. A small colored feature can compete with a large backdrop.

Raw counts and modified importance remain different quantities. The final percentages are computed
later by assigning histogram-bin means to their nearest selected color. They are approximate color
coverage, not connected-region areas or semantic ownership.

**Transfer:** a strong standalone trial candidate. Preserve population and each weighting factor
separately so downstream mechanisms can distinguish measured support from selection preference.
Compression also promotes small irrelevant details, and bin fragmentation changes how many
candidates a large varied region supplies.

### 5. Boost chromatic groups using mean shift

When the saturation bias is sufficiently positive, `boostClusterWeights` filters chromatic
candidates, groups them by weighted mean shift in OKLab, and changes their selection weights using
group chroma and relative group weight. The deployed mean-shift radius is 0.05.

This is color-space grouping, not image segmentation. It can support a relatively underrepresented
chromatic family even when that family is spread across several nearby histogram bins. The final
candidate colors still come from bin means; this is not a k-means palette of cluster centroids.

An additional configurable preferred-hue mechanism exists, but `hueBiasStrength` defaults to zero
and the site instantiates the default extractor. Preferred hue targets are not an active default
explanation of its palettes.

**Transfer:** a competing chromatic-family discovery/reweighting mechanism. Our historical
`candidate.hue-family-supplement` addresses related availability concerns; mean-shift grouping is a
different concrete hypothesis to compare, not evidence that the earlier approach was sufficient.

### 6. Select candidates greedily using importance and repulsion

`selectColors` balances candidate weight against color-space separation from colors already picked.
It starts with a minimum OKLab distance of 0.08 and relaxes the distance when a slot cannot be filled.
There is special distance treatment for neutral pairs; extra accent-slot distinctness also gives
chromatic axes more influence.

Automatic count is a heuristic based on color-space extent and a repulsion-radius volume. The
estimated regular count is clamped to 3–8, but stopping rules, occupied-bin limits, possible extra
accent slots, and dominant-color trimming affect the final count. “Accent” here means a distinctive
extra swatch, not our UI accent role.

Explicit `numColors` disables automatic extra accent slots and some automatic stopping/trimming.
It remains a requested count, not a guarantee: insufficient distinct candidates and other rejection
rules can still produce fewer colors.

**Transfer:** a useful diverse-candidate selector to compare with population-first and other
selectors. Uniform diversity is not our final objective: a background/surface pair may legitimately
be close, while foreground needs directional contrast against the selected fields. Four slots must
be resolved with their role relationships, rather than spent solely on global color-space coverage.

### 7. Reject some low-population colors explainable as blends

By default, `resolveBlendOptions` enables blend rejection. Once at least two colors have been
selected, a candidate with less than 2% histogram share may be rejected when `isBlendOf` places it
near a mixing path between selected colors, using an OKLab tolerance of 0.035. The implementation
samples RGB mixing curves; it includes a branch intended for linear-light mixing as well.

That linear-light branch has an apparent unit mismatch: it divides byte RGB by 255 before calling
the transfer function, which itself divides by 255. Its mathematics should be independently corrected
and checked in any implementation of the idea; the ordinary RGB mixing branch is separate.

The useful hypothesis is that some extra colors are antialiasing or transition shades rather than
independent palette constituents. Color proximity alone cannot establish that explanation: a real
painted region, small title, or useful gradient stop can have the same intermediate color.

**Transfer:** initially expose possible parent colors, mixing residual, share, and spatial support
as evidence. Compare explanation-only and rejection variants. A claim of useful redundancy detection
must measure both nuisance shades removed and meaningful colors wrongly removed.

### 8. Finalize coverage, display colors, and explain the selection

`finalizeColors` returns OKLab/OKLCH color, pixel anchor, approximate population/percentage, selection
weight, and the extra-accent flag. The application converts the selected mean to display CSS and hex;
it does not automatically replace that mean with the anchor pixel's RGB.

The workbench has useful independent views:

- image markers and a pixel loupe;
- raw nearest-color coverage versus normalized selection importance, linked visually;
- a 3D debug view of sampled pixels, histogram bins, candidates, chromatic clusters, selection order,
  repulsion indicators, slot allocation, and trimmed colors;
- explicit bias controls for inspecting how selection changes.

The marker anchor is sampled with unseeded `Math.random()`. Repeated extraction can therefore have
identical colors but different output coordinates. The coordinate is a bin member, not an exact
witness for the published mean. Some debug geometry is explanatory rather than an exact rendering
of every term in the selector; any adopted visualization should expose the actual mechanism used.

Color names and automatic swatch sorting happen after extraction. The site also colors its own logo
using simple palette heuristics; that is not a four-role UI solver or a contrast contract.

## Exploratory observations

These are narrow mechanical demonstrations, not aesthetic results or cross-platform benchmarks.

| Check | Conditions | Observation |
| --- | --- | --- |
| Requested count | 20×20 solid red; worker request `numColors: 4` | One output color. |
| Two-color input | 20×20 alternating black and white; request 4 | Two output colors. |
| Exact-source fidelity | 20×20 alternating RGB `(200,0,0)` and `(210,0,0)`; request 4; both biases explicitly zero | One output mean, converting to RGB `(205,0,0)` / `#CD0000`, absent from the input. |
| Coordinate determinism | Repeat the preceding two-red input three times | Identical mean and hex; three different pixel anchors. |
| Layout information | 20×20 image with 200 black, 180 white, 20 red pixels, then reversed pixel order; request 4; biases zero | Same ordered RGB palette, different coordinates. No field/figure reasoning recovered from the changed layout. |
| Sparse chromatic support | 100×100 image with 99% RGB `(128,128,128)` and 1% red; request 4; omitted bias overrides allow internal adaptive parameters | Red retained; reported raw share 1%, final internal weight about 0.91 versus gray's 1.0. This is not an ablation identifying which weighting mechanism caused retention. |
| Site's fish example | Default automatic controls | 1,200×1,029 working canvas; six colors; debug showed 1,188 occupied bins, 33 chromatic clusters, and two trimmed colors from eight regular slots. Dominant pale color coverage was about 84.1%. |
| Same example, fixed count | Lock count and request four | Four colors: dark blue, red-orange, orange, pale cream. Distinct swatches were selected; no background/surface/foreground/accent assignment was returned. |

For the synthetic checks, image size is small enough that every pixel participates in both worker
passes. The source-fidelity and coordinate-repeat checks explicitly set `mutedSaturatedBias: 0` and
`lightDarkBias: 0`; omission of an override lets the extractor derive its own bias even when the
worker's UI-auto toggle is false.

## What we should test independently

Proposed products below are experiment-local contract sketches, not implemented or validated APIs.
Source colors must retain exact native pixel witnesses, while centers and mixing curves remain
derived measurements. Each trial needs explicit ordering, units, empty-input behavior, and
deterministic representative selection.

| Trial | Typed product handoff and credible consumer | Isolated visualization and human score | Main falsifier |
| --- | --- | --- | --- |
| Population compression alternatives | `ColorSupport[] -> CandidateImportance[]`, retaining candidate ID, raw count/share, compressed term, and separate bias terms; consumed by interchangeable candidate proposal/selection mechanisms | Source image, candidate support overlays, raw-versus-effective bars; score reviewer-accepted preservation of meaningful colors and false promotions separately | Incidental marks/noise displace meaningful candidates without a useful gain in identity-color preservation |
| Chromatic-family grouping/boosting | `SourceColorCandidates -> ChromaticFamilyEvidence[]`, with members, derived center/spread, source representatives, and mass; consumed by family supplementation and role-hypothesis mechanisms | Family colors and source masks, including excluded/merged alternatives; score grouping acceptance and useful-family availability | Important families merge or fragment, or boosted families mostly reflect incidental details |
| Blend-redundancy evidence | `(SourceColorCandidates, ColorPairs) -> BlendExplanation[]`, with parent IDs, mixing model, residual, raw share, and evidence status; consumed by candidate simplification or gradient-evidence mechanisms | Candidate source support beside proposed mixing parents; score correct nuisance identification and meaningful-color false rejection separately | Real typography, identity marks, or useful transitions are explained away as expendable blends |
| Adaptive image descriptors/bias | `NativeRaster -> ImageColorStatistics`, then separately `(Statistics, Candidates) -> CandidateImportance[]`; descriptors can be consumed by multiple competing policies | L/chroma distributions, bias response, changed candidates; score whether conditional bias preserves meaningful colors better than fixed/zero-bias controls | Similar statistics with different semantics cause systematic harmful bias, or sparse cues miss meaningful exceptions |
| Diversity-selection alternatives | `(SourceColorCandidates, Importance, Budget) -> CandidateSelection`, with retained/rejected IDs and actual distance/decision terms; consumed by competing four-role tuple constructors | Selection sequence, rejected neighbors, support masks; score useful candidate-set completeness and false exclusions | Diversity removes useful close field pairs or favors irrelevant chromatic extremes |

All human scores are currently **unmeasured**. Known-good inputs should begin with synthetic controls
and independently checked native candidate/support products. Later natural handoffs must be measured
separately. Product handoffs in the table are distinct from visualization and scoring sidecars.

For a first bounded comparison, population compression and chromatic-family handling are especially
promising. Blend explanation is a useful additional independent trial. Retain competing raw,
compressed, grouped, and ungrouped alternatives rather than importing the complete OKPalette chain.

Relevant controls include flat graphics, a tiny colored title on a neutral field, the same colored
pixels scattered as noise, monochrome images, gradients, near-identical field colors, and photos with
small irrelevant bright objects. Preserve source existence, rerun determinism, and compare changed
candidates under mild encoding perturbations. Human inspection should establish whether each
mechanism's output is informative before subsequent complete-treatment comparisons.

## Main limits for our application

1. **Spatial semantics:** the selector operates on global color statistics. Pixel coordinates mainly
   serve markers; it does not infer fields, typography, faces, coherent identity marks, or ownership.
2. **Role relationships:** perceptual separation does not guarantee readable foreground/accent or a
   useful background/surface pair. No equivalent of our pairwise/ramp contrast contract was found in
   the extraction path.
3. **Source fidelity:** input resampling, bin means, and random anchors cannot be imported as our
   exact-source publication mechanism. Choosing a nearby native pixel later would not restore
   information already lost by resampling.
4. **Parameter and sampling sensitivity:** fixed bins, cutoffs, count heuristics, and adaptive bias
   switches need independent robustness testing. Attractive demonstrations do not establish it.
5. **Selection versus evidence:** modified importance is a hypothesis about usefulness, not measured
   area or human authority. Our prior evidence already shows that rarity, population, and candidate
   availability cannot independently decide a valid complete treatment (`PROJECT.md`, section 5).

**Conclusion:** there are worthwhile mechanisms here for finding and retaining artwork colors, and
an especially useful example of making their behavior inspectable. Their value for our product must
be earned at the candidate/family/evidence level and then through typed product handoffs into
alternative four-role constructions, with complete rendered treatments reviewed jointly.
