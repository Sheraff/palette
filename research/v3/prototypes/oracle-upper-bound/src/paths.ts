/** Absolute roots, derived from this file's own location, so a tool runs from any cwd. */
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

/** `<worktree>/research/v3/prototypes/oracle-upper-bound/src` */
const HERE = dirname(fileURLToPath(import.meta.url))
/** `<worktree>/research/v3` */
export const V3_ROOT = resolve(HERE, "../../..")
/** `<worktree>` — where the corpus shards (`00/`…`15/`, `music-artworks/`, `images/`) are linked. */
export const REPO_ROOT = resolve(V3_ROOT, "../..")

/** Resolve a corpus-relative image path (`00/…`, `music-artworks/…`, `images/…`). */
export function imagePathOf(relative: string): string {
	return resolve(REPO_ROOT, relative)
}
