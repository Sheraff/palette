/**
 * Pigment population lost by bounded discovery: native build vs 640 and 1024 discovery, on covers
 * with a native long edge ≥ 1000. Matching = same rule as `churn.ts` (nearest under the regional bar).
 *     B_DISCOVERY_MAX_EDGE is set per run by this tool via child processes.
 */
import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
const covers = process.argv.slice(3)
const out = process.argv[2]
const runner = resolve(import.meta.dirname, "run-one.ts")
const rows: unknown[] = []
for (const cover of covers) {
	const at = (edge: string) => JSON.parse(execFileSync("node", ["--experimental-strip-types", runner, cover], { env: { ...process.env, NODE_NO_WARNINGS: "1", B_DISCOVERY_MAX_EDGE: edge }, maxBuffer: 1 << 26 }).toString())
	const native = at("100000")
	const row: Record<string, unknown> = { cover, native: { pigments: native.pigments, roles: native.roles, ms: native.timings, form: native.field.form, violations: native.violations } }
	for (const edge of ["640", "1024"]) {
		const d = at(edge)
		row[edge] = { pigments: d.pigments, roles: d.roles, form: d.field.form, violations: d.violations, ms: d.timings, rolesSame: JSON.stringify(d.roles) === JSON.stringify(native.roles) }
	}
	rows.push(row)
	process.stderr.write(".")
}
writeFileSync(out, JSON.stringify(rows, null, 1))
console.log(JSON.stringify(rows.map((r: any) => ({ cover: r.cover.slice(-20), native: r.native.pigments, e640: r["640"].pigments, e1024: r["1024"].pigments, same640: r["640"].rolesSame, same1024: r["1024"].rolesSame, viol: [r.native.violations, r["640"].violations, r["1024"].violations], sec: [Object.values(r.native.ms as Record<string, number>).reduce((a, b) => a + b, 0), Object.values(r["640"].ms as Record<string, number>).reduce((a, b) => a + b, 0), Object.values(r["1024"].ms as Record<string, number>).reduce((a, b) => a + b, 0)].map((v) => Math.round(v / 100) / 10) }))))
