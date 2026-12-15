#!/usr/bin/env bun
/**
 * search-offload — move a built site's search indexes off the site and onto
 * the layer's declared branch store, and point the manifest at them.
 *
 * @module scripts/search-offload
 *
 * GitHub Pages refuses a deploy artifact over 1 GB, and the search indexes
 * were the largest part of one folio's site: the whole index at 96 MB and the
 * scopes and prebuilt indexes at about 0.4 GB (2026-12-15). Owner, the same
 * day: *"search-data should be [off the site] … have site pull from repo
 * branch (via raw GitHub?)"*, and then *"use existing infra"*.
 *
 * ## The existing infrastructure it uses
 *
 * - **Where:** a ROUTE-keyed directory the layer declares
 *   (`storage: { branch, keyedBy: "route" }`), written by
 *   {@link publishRoute} — one generator, replaced wholesale, a page it stops
 *   emitting deleted. The same store as the site itself.
 * - **How it is read:** `raw.githubusercontent.com`, as the beans board and
 *   the QA page already read their branches. It answers cross-origin reads
 *   (`Access-Control-Allow-Origin: *`); a GitHub Release asset does not, so a
 *   browser could not fetch one (the artifact store's `github-release` kind is
 *   for downloads, not for a page's own data).
 * - **Which copy:** the manifest's `base` names the COMMIT the publish
 *   pushed, never the branch, so the site and its index change together: a
 *   reader of the previous deploy keeps reading the previous index, and a
 *   cache in front of raw cannot serve a stale scope under a new manifest.
 *
 * ## What it never does
 *
 * - Publish a manifest that points at nothing. If the push is refused or
 *   fails, the files go back into the site and the manifest is left as the
 *   split wrote it: search keeps working from the site, and the run says why.
 * - Choose a store. A layer that declares no such directory keeps its search
 *   in the site, and the run says so (the artifact store's rule: no
 *   declaration is no store, never a default host).
 *
 * Usage:
 *   bun run cat-harness-tools/scripts/search-offload.ts --dir <built site> --repo <checkout> [--id search-index] [--dry-run]
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { originUrl, publishRoute, resolveTipLocation, type TipLocation } from "./branch-store.ts";
import { SCOPES_DIR, SOURCE_PATH, type SearchManifest } from "./search-split.ts";

/** The directory id a layer declares for its search store, unless told otherwise. */
export const SEARCH_STORE_ID = "search-index";
export const MANIFEST_PATH = `${SCOPES_DIR}/manifest.json`;

/** GitHub refuses a file over 100 MiB (GH001); a little under, so the push is never the first to find out. */
export const MAX_FILE_BYTES = 95 * 1024 * 1024;

/** Every file the manifest names that is in the site: the whole index, each scope and each prebuilt index. */
export function offloadedPaths(manifest: SearchManifest): string[] {
  const out = [manifest.source.path];
  for (const s of manifest.scopes) {
    out.push(s.path);
    if (s.index) out.push(s.index.path);
  }
  return [...new Set(out)];
}

/** `https://raw.githubusercontent.com/<owner>/<repo>/<commit>/<path>/`, or undefined for a remote not on github.com. */
export function rawBase(origin: string, commit: string, path: string): string | undefined {
  const m = origin.trim().match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (!m || !/^[0-9a-f]{40}$/.test(commit)) return undefined;
  const dir = path.replace(/^\/+|\/+$/g, "");
  return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${commit}/${dir ? `${dir}/` : ""}`;
}

export type OffloadResult =
  | { state: "offloaded"; base: string; files: number; bytes: number; pushed: boolean }
  | { state: "kept"; reason: string };

export interface OffloadOptions {
  id?: string;
  dryRun?: boolean;
  /** For tests: what publishes the route and where the tip is read. */
  publish?: typeof publishRoute;
  tipOf?: (loc: TipLocation, repo: string) => string | undefined;
  /** The origin the raw URL is composed from. Default: the checkout's configured `origin`. */
  origin?: string;
  log?: (line: string) => void;
}

/** The branch's tip commit on origin, or undefined when it cannot be read. */
function remoteTip(loc: TipLocation, repo: string): string | undefined {
  const r = spawnSync("git", ["ls-remote", "origin", `refs/heads/${loc.branch}`], { cwd: repo, encoding: "utf-8" });
  const sha = r.status === 0 ? r.stdout.split(/\s/)[0] : undefined;
  return sha && /^[0-9a-f]{40}$/.test(sha) ? sha : undefined;
}

/**
 * Move the split's files from `site` into the declared store directory of
 * the checkout at `repo`, publish it, and write the manifest's `base`.
 */
export function offloadSearch(site: string, repo: string, opts: OffloadOptions = {}): OffloadResult {
  const log = opts.log ?? ((l: string) => console.log(l));
  const id = opts.id ?? SEARCH_STORE_ID;
  const mp = join(site, MANIFEST_PATH);
  if (!existsSync(mp)) return { state: "kept", reason: `no ${MANIFEST_PATH} in the site: nothing was split, so nothing to move` };
  const manifest = JSON.parse(readFileSync(mp, "utf-8")) as SearchManifest;
  if (manifest.base) return { state: "kept", reason: `the manifest already reads from ${manifest.base}` };

  let loc: TipLocation;
  try {
    loc = resolveTipLocation(id, repo, "route");
  } catch (e) {
    return { state: "kept", reason: `the layer declares no route-keyed directory \`${id}\` (${(e as Error).message}): search stays in the site` };
  }

  const paths = offloadedPaths(manifest).filter((p) => existsSync(join(site, p)));
  const big = paths.filter((p) => readFileSync(join(site, p)).length > MAX_FILE_BYTES);
  if (big.length > 0) return { state: "kept", reason: `${big.join(", ")} over ${MAX_FILE_BYTES} bytes, which GitHub refuses: narrow what is indexed first` };

  // Wholesale: the directory holds exactly this split, as `publishRoute` expects.
  // A `.gitkeep` stays: the declared directory must exist for the declaration to
  // resolve it (`resolveDirectories` is existence-filtered).
  const store = join(repo, loc.path);
  for (const name of existsSync(store) ? readdirSync(store) : []) if (name !== ".gitkeep") rmSync(join(store, name), { recursive: true, force: true });
  let bytes = 0;
  for (const p of paths) {
    const to = join(store, p);
    mkdirSync(dirname(to), { recursive: true });
    bytes += readFileSync(join(site, p)).length;
    renameSync(join(site, p), to);
  }
  const putBack = () => {
    for (const p of paths) if (existsSync(join(store, p))) renameSync(join(store, p), join(site, p));
  };
  if (opts.dryRun) {
    putBack();
    return { state: "kept", reason: `dry run: would move ${paths.length} file(s), ${(bytes / 1e6).toFixed(1)} MB, to ${loc.branch}:${loc.path}` };
  }

  const r = (opts.publish ?? publishRoute)(id, `Search index for ${manifest.source.sha256.slice(0, 12)}`, { repoRoot: repo });
  if (r.state !== "pushed" && r.state !== "unchanged") {
    putBack();
    return { state: "kept", reason: `${loc.branch}: ${r.state}: ${r.reason}; search stays in the site` };
  }
  const commit = ("commit" in r && r.commit) || (opts.tipOf ?? remoteTip)(loc, repo);
  const base = commit ? rawBase(opts.origin ?? originUrl(repo), commit, loc.path) : undefined;
  if (!base) {
    putBack();
    return { state: "kept", reason: `could not name the pushed commit of ${loc.branch} on a github.com origin; search stays in the site` };
  }
  writeFileSync(mp, JSON.stringify({ ...manifest, base }, null, 2) + "\n");
  log(`search offload: ${paths.length} file(s), ${(bytes / 1e6).toFixed(1)} MB → ${base}`);
  return { state: "offloaded", base, files: paths.length, bytes, pushed: r.state === "pushed" };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (n: string) => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const dir = flag("--dir");
  if (!dir) {
    console.error("usage: search-offload.ts --dir <built site> [--repo <checkout>] [--id search-index] [--dry-run]");
    process.exit(2);
  }
  const r = offloadSearch(resolve(dir), resolve(flag("--repo") ?? "."), { ...(flag("--id") ? { id: flag("--id")! } : {}), dryRun: args.includes("--dry-run") });
  console.log(r.state === "offloaded" ? `offloaded to ${r.base}` : `kept in the site: ${r.reason}`);
}
