import { readFile, writeFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import sharp from "sharp"

import {
	decodeNativeArtwork,
	encodedArtworkImage,
	isSupportedArtworkMediaType,
	NATIVE_ARTWORK_DECODE_MECHANISM_ID,
	NATIVE_ARTWORK_DECODE_REVISION,
	type EncodedArtworkImage,
	type NativeArtworkDecodeOptions,
} from "../src/index.ts"
import {
	DECODE_DEFECT_LABELS,
	DECODE_EVALUATION_FALSIFIER,
	DECODE_EVALUATION_QUESTION,
} from "../evaluation/human-evaluation.ts"

function escapeHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;")
}

function row(label: string, value: string): string {
	return `<div class="row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`
}

export async function renderNativeArtworkDecodeReview(
	input: EncodedArtworkImage,
	options: NativeArtworkDecodeOptions = {},
): Promise<string> {
	const result = await decodeNativeArtwork(input, options)
	const sourceDataUrl = `data:${input.encodedBytes.mediaType};base64,${Buffer.from(input.encodedBytes.data).toString("base64")}`
	let resultPanel: string
	let metadataRows: string
	let subjectId: string
	let outcome: string

	if (result.kind === "success") {
		const outputPng = await sharp(result.nativeRaster.data, {
			raw: {
				width: result.nativeRaster.width,
				height: result.nativeRaster.height,
				channels: 3,
			},
		}).png().toBuffer()
		const outputDataUrl = `data:image/png;base64,${outputPng.toString("base64")}`
		resultPanel = `
			<figure class="frame output-frame">
				<div class="frame-label">Product output</div>
				<div class="image-stage"><img src="${outputDataUrl}" alt="Decoded native opaque raster"></div>
				<figcaption>${result.nativeRaster.width} x ${result.nativeRaster.height} native RGB8</figcaption>
			</figure>`
		metadataRows = [
			row("Outcome", "success"),
			row("Native raster", result.nativeRaster.nativeRasterId),
			row("Encoded dimensions", `${result.provenance.encodedWidth} x ${result.provenance.encodedHeight}`),
			row("Output dimensions", `${result.nativeRaster.width} x ${result.nativeRaster.height}`),
			row("EXIF orientation", String(result.provenance.orientation)),
			row("Pixel SHA-256", result.provenance.output?.pixelSha256 ?? "missing"),
		].join("")
		subjectId = result.nativeRaster.nativeRasterId
		outcome = "success"
	} else if (result.kind === "alpha-refusal") {
		resultPanel = `
			<figure class="frame refusal-frame">
				<div class="frame-label">Product refusal</div>
				<div class="image-stage checker"><img src="${sourceDataUrl}" alt="Source artwork over transparency checkerboard"></div>
				<figcaption>Transparency is visible against the checkerboard. No raster was published.</figcaption>
			</figure>`
		metadataRows = [
			row("Outcome", "alpha-refusal"),
			row("Reason", result.refusal.reason),
			row("Alpha range", `${result.refusal.alphaMinimum} to ${result.refusal.alphaMaximum}`),
			row("Encoded dimensions", `${result.provenance.encodedWidth} x ${result.provenance.encodedHeight}`),
			row("EXIF orientation", String(result.provenance.orientation)),
		].join("")
		subjectId = `${result.refusal.artifactTypeId}:${input.sourceFingerprint}`
		outcome = "alpha-refusal"
	} else {
		resultPanel = `
			<section class="frame error-frame">
				<div class="frame-label">Operational error</div>
				<div class="error-code">${escapeHtml(result.error.code)}</div>
				<p>${escapeHtml(result.error.message)}</p>
			</section>`
		metadataRows = [row("Outcome", "operational-error"), row("Code", result.error.code)].join("")
		subjectId = `operational-error:${result.error.code}:${input.sourceFingerprint}`
		outcome = "operational-error"
	}

	const evaluationSeed = JSON.stringify({
		artifactTypeId: "evaluation.raster.native-artwork-decode.v1",
		mechanismId: NATIVE_ARTWORK_DECODE_MECHANISM_ID,
		mechanismRevision: NATIVE_ARTWORK_DECODE_REVISION,
		sourceImageId: input.sourceImageId,
		subjectId,
	})
	const defectControls = DECODE_DEFECT_LABELS.map((label) => `
		<label class="defect"><input type="checkbox" name="defect" value="${label}"> ${label}</label>`).join("")

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>Native artwork decode review</title>
<style>
:root { color-scheme: dark; --ink: #e9efe7; --muted: #9da99e; --line: #31443b; --acid: #c8ff62; --rust: #ff7448; --panel: #111b17; }
* { box-sizing: border-box; }
body { margin: 0; background: #09100d; color: var(--ink); font: 15px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; }
main { width: min(1180px, calc(100% - 32px)); margin: 0 auto; padding: 36px 0 72px; }
header { display: grid; grid-template-columns: 1fr auto; gap: 24px; align-items: end; border-bottom: 1px solid var(--line); padding-bottom: 20px; }
.eyebrow, .frame-label { color: var(--acid); font-size: 11px; letter-spacing: .15em; text-transform: uppercase; }
h1 { margin: 6px 0 0; font: 600 clamp(28px, 5vw, 58px)/.98 ui-sans-serif, system-ui, sans-serif; letter-spacing: -.045em; }
.outcome { border: 1px solid var(--line); padding: 7px 10px; color: var(--acid); }
.comparison { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 24px; }
.frame { min-width: 0; margin: 0; padding: 14px; border: 1px solid var(--line); background: var(--panel); }
.image-stage { min-height: 360px; margin: 12px 0; display: grid; place-items: center; overflow: hidden; background: #050806; }
.image-stage img { width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated; }
.checker { background-color: #d9d9d9; background-image: linear-gradient(45deg,#777 25%,transparent 25%),linear-gradient(-45deg,#777 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#777 75%),linear-gradient(-45deg,transparent 75%,#777 75%); background-size: 28px 28px; background-position: 0 0,0 14px,14px -14px,-14px 0; }
figcaption, .hint { color: var(--muted); font-size: 12px; }
.refusal-frame { border-color: #71452f; }
.error-frame { border-color: var(--rust); }
.error-code { color: var(--rust); font-size: 28px; margin-top: 40px; }
.lower { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: 16px; margin-top: 16px; }
.panel { border: 1px solid var(--line); background: var(--panel); padding: 18px; }
h2 { margin: 0 0 16px; font: 600 20px/1.1 ui-sans-serif, system-ui, sans-serif; }
dl { margin: 0; }
.row { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 14px; padding: 8px 0; border-top: 1px solid #23332b; }
.row dt { color: var(--muted); }
.row dd { margin: 0; overflow-wrap: anywhere; }
.protocol { border-left: 3px solid var(--acid); padding-left: 14px; }
fieldset { border: 0; padding: 0; margin: 18px 0; }
legend { margin-bottom: 8px; color: var(--muted); }
.verdicts, .defects { display: flex; flex-wrap: wrap; gap: 8px; }
.verdicts label, .defect { border: 1px solid var(--line); padding: 8px 10px; cursor: pointer; }
input[type="text"], textarea { width: 100%; border: 1px solid var(--line); background: #07100c; color: var(--ink); padding: 10px; font: inherit; }
textarea { min-height: 90px; resize: vertical; }
button { border: 0; background: var(--acid); color: #102006; padding: 11px 16px; font: 700 13px ui-monospace, monospace; cursor: pointer; }
@media (max-width: 760px) { header, .comparison, .lower { grid-template-columns: 1fr; } .image-stage { min-height: 240px; } .row { grid-template-columns: 1fr; gap: 2px; } }
</style>
</head>
<body>
<main>
	<header><div><div class="eyebrow">Mechanism review / ${NATIVE_ARTWORK_DECODE_REVISION}</div><h1>Native artwork decode</h1></div><div class="outcome">${outcome}</div></header>
	<section class="comparison">
		<figure class="frame source-frame"><div class="frame-label">Encoded source</div><div class="image-stage"><img src="${sourceDataUrl}" alt="Browser rendering of encoded source artwork"></div><figcaption>Browser preview is contextual, not the pixel oracle.</figcaption></figure>
		${resultPanel}
	</section>
	<section class="lower">
		<div class="panel"><h2>Custody trace</h2><dl>${row("Source image", input.sourceImageId)}${row("Source SHA-256", input.sourceFingerprint)}${row("Declared media", input.encodedBytes.mediaType)}${metadataRows}</dl></div>
		<form class="panel" id="evaluation"><h2>Human evaluation</h2><p class="protocol"><strong>Question:</strong> ${escapeHtml(DECODE_EVALUATION_QUESTION)}</p><p class="hint"><strong>Falsifier:</strong> ${escapeHtml(DECODE_EVALUATION_FALSIFIER)}</p><label>Reviewer ID<input required type="text" id="reviewer" autocomplete="off"></label><fieldset><legend>Verdict</legend><div class="verdicts"><label><input required type="radio" name="verdict" value="pass"> Pass</label><label><input type="radio" name="verdict" value="defect"> Defect</label><label><input type="radio" name="verdict" value="unsure"> Unsure</label></div></fieldset><fieldset><legend>Defect labels</legend><div class="defects">${defectControls}</div></fieldset><label>Notes<textarea id="notes"></textarea></label><p><button type="submit">Download evaluation JSON</button></p><div class="hint" id="form-message">Review data stays outside product computation.</div></form>
	</section>
</main>
<script>
const seed = ${evaluationSeed};
document.querySelector('#evaluation').addEventListener('submit', (event) => {
  event.preventDefault();
  const verdict = document.querySelector('input[name="verdict"]:checked')?.value;
  const defects = [...document.querySelectorAll('input[name="defect"]:checked')].map((input) => input.value);
  const message = document.querySelector('#form-message');
  if (verdict === 'defect' && defects.length === 0) { message.textContent = 'A defect verdict requires at least one defect label.'; return; }
  if (verdict !== 'defect' && defects.length !== 0) { message.textContent = 'Only a defect verdict may carry defect labels.'; return; }
  const evaluation = { ...seed, reviewerId: document.querySelector('#reviewer').value.trim(), verdict, defectLabels: defects, notes: document.querySelector('#notes').value.trim() };
  const blob = new Blob([JSON.stringify(evaluation, null, 2) + '\\n'], { type: 'application/json' });
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'native-artwork-decode-evaluation.json'; link.click(); URL.revokeObjectURL(link.href);
  message.textContent = 'Evaluation downloaded. It has not entered product computation.';
});
</script>
</body>
</html>`
}

async function main(): Promise<void> {
	const [inputPath, outputPath, sourceImageId, mediaType] = process.argv.slice(2)
	if (inputPath === undefined || outputPath === undefined || sourceImageId === undefined || mediaType === undefined) {
		throw new Error("Usage: render-review.ts <input-image> <output-html> <source-image-id> <media-type>")
	}
	if (!isSupportedArtworkMediaType(mediaType)) throw new Error(`Unsupported media type ${mediaType}`)
	const input = encodedArtworkImage(sourceImageId, await readFile(inputPath), mediaType)
	await writeFile(outputPath, await renderNativeArtworkDecodeReview(input), "utf8")
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main()
}
