/**
 * The "Data Models" folder of the rail's Folders section and the landing page.
 *
 * Owner, 2026-12-27: *"under the LHS navbar we need to make sure under Folders
 * there is a "Data Models" which show all the harnessed ones -- also make sure
 * interested well with FHIR/smart guideliens"*.
 *
 * A layer's `schemas` graph typology was a row named "Schemas" that opened the
 * schema graph scoped to that one layer. The schema viewer (`gen-schema-viz.ts`)
 * writes, in one pass, the whole graph at `<route>/` and one page per layer at
 * `<route>/<layer>/`, so the data models of every harness the site is built on
 * are already published. This turns that row into a folder:
 *
 * - **Data Models** opens the whole graph, every harness at once;
 * - beneath it, one row per harness page the site holds, the reader's own
 *   layer first;
 * - and, where a FHIR IG is rendered on the site with an artifacts page,
 *   a **FHIR logical models** row to that page's logical-models section. A
 *   SMART Guidelines DAK's logical models are FHIR `StructureDefinition`s of
 *   kind `logical`; `schema-graph.ts` already reads them into the graph from
 *   the IG's artefact index, and this row gives the IG's own list beside it.
 *
 * Decided from the FINISHED site, never from a list here: a row is drawn only
 * for a page the site holds, so a layer with no schema pages and no IG render
 * keeps its rows unchanged.
 *
 * @module scripts/lib/data-models-folder
 */

import { existsSync, readdirSync } from "fs";
import { join } from "path";

import { IG_RENDER_GLYPH, IG_RENDER_TONE, igRenderDir } from "./ig-render-row.ts";
import type { NavItem } from "./navbar.js";

/** The folder's label, as the owner wrote it. */
export const DATA_MODELS_LABEL = "Data Models";

/** The FHIR row's label. */
export const FHIR_LOGICAL_MODELS_LABEL = "FHIR logical models";

/** The section of an IG publisher's `artifacts.html` that lists logical models. */
export const FHIR_LOGICAL_MODELS_ANCHOR = "structures-logical-models";

/** The folder's mark: three linked boxes, a class diagram. */
/**
 * What the navbar calls the typologies row inside the folder (owner card
 * 2026-12-27, "Folder kinds"): "Graph typologies" told a reader nothing. Only
 * the navbar label; the kind and its page keep their names.
 */
export const FOLDER_KINDS_LABEL = "Folder kinds";

export const DATA_MODELS_GLYPH = "M3 4h7v5H3zM14 4h7v5h-7zM8.5 15h7v5h-7zM6.5 9v3h11V9M12 12v3";

export interface DataModelsOptions {
  /** The finished site's root directory. Absent, nothing is read and the rows are returned unchanged. */
  siteAbs?: string;
  /** The calling page's path back to the site root, as every row's href starts. */
  toRoot: string;
  /** The layer the rail belongs to: its own harness page is listed first. */
  owner: string;
  /** The row of the layer's `schemas` graph typology, when it has one: the very object in the rows. */
  schemasRow?: NavItem;
  /**
   * The row of the layer's `typologies` graph (the folder kinds it declares),
   * when it has one. A typology is a data model of a folder, so it is listed
   * under Data Models rather than beside it (owner, 2026-12-27: *"why not
   * under data models?"*), with one row per layer whose typologies the site
   * publishes.
   */
  typologiesRow?: NavItem;
}

/** A site path (`a/b/`) with the page at it, or `undefined` when the site holds no page there. */
function held(siteAbs: string, rel: string): boolean {
  return existsSync(join(siteAbs, rel, "index.html"));
}

/**
 * The schema viewer's route and the layer pages under it, from the layer's
 * own schema page (`<toRoot>/<route>/<layer>/`). `undefined` when the href is
 * not a page under a whole-graph page this site holds.
 */
export function schemaPagesOf(siteAbs: string, toRoot: string, href: string): { route: string; layers: string[] } | undefined {
  const prefix = `${toRoot}/`;
  if (!href.startsWith(prefix)) return undefined;
  const rel = href.slice(prefix.length).split(/[?#]/)[0]!.replace(/index\.html$/, "").replace(/\/?$/, "/");
  const parts = rel.split("/").filter(Boolean);
  // The layer's own page is one level under the whole graph; a page AT the
  // whole graph (a layer with no subject page) is its own route.
  const candidates = parts.length > 1 ? [parts.slice(0, -1).join("/") + "/", rel] : [rel];
  for (const route of candidates) {
    if (!held(siteAbs, route)) continue;
    let layers: string[] = [];
    try {
      layers = readdirSync(join(siteAbs, route), { withFileTypes: true })
        .filter((d) => d.isDirectory() && held(siteAbs, `${route}${d.name}/`))
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b));
    } catch {
      layers = [];
    }
    return { route, layers };
  }
  return undefined;
}

/**
 * The FHIR logical-models row for the owner's IG render, when the site holds
 * one with an `artifacts.html` beside its `index.html` and `toc.html`.
 */
export function fhirLogicalModelsRow(siteAbs: string, toRoot: string, owner: string): NavItem | undefined {
  const dir = igRenderDir(siteAbs, owner, false) ?? igRenderDir(siteAbs, owner, true);
  if (dir === undefined) return undefined;
  const at = dir === "" ? siteAbs : join(siteAbs, dir);
  if (!existsSync(join(at, "artifacts.html"))) return undefined;
  return {
    label: FHIR_LOGICAL_MODELS_LABEL,
    href: `${toRoot}/${dir}artifacts.html#${FHIR_LOGICAL_MODELS_ANCHOR}`,
    glyphPath: IG_RENDER_GLYPH,
    tone: IG_RENDER_TONE,
    description: "the FHIR logical models of the IG rendered on this site",
  };
}

/**
 * The Data Models folder row, or `undefined` when the site holds neither a
 * schema graph for the layer nor an IG with logical models.
 *
 * `schemasRow` is the layer's `schemas` row as `declaredGraphs` drew it; its
 * mark and description carry over, its label becomes {@link DATA_MODELS_LABEL}.
 */
export function dataModelsRow(o: DataModelsOptions): NavItem | undefined {
  if (o.siteAbs === undefined) return undefined;
  const fhir = fhirLogicalModelsRow(o.siteAbs, o.toRoot, o.owner);
  const href = o.schemasRow?.href;
  const pages = href ? schemaPagesOf(o.siteAbs, o.toRoot, href) : undefined;
  if (pages === undefined && fhir === undefined) return undefined;
  const ordered = pages ? [...pages.layers.filter((l) => l === o.owner), ...pages.layers.filter((l) => l !== o.owner)] : [];
  const children: NavItem[] = ordered.map((layer) => ({ label: layer, href: `${o.toRoot}/${pages!.route}${layer}/`, depth: 1 }));
  if (fhir) children.push({ ...fhir, depth: 1 });
  const typ = o.typologiesRow?.href ? typologiesChild(o.siteAbs, o.toRoot, o.owner, o.typologiesRow) : undefined;
  if (typ) children.push(typ);
  const base: NavItem = o.schemasRow ? { ...o.schemasRow } : { label: DATA_MODELS_LABEL, glyphPath: DATA_MODELS_GLYPH };
  delete base.note;
  return {
    ...base,
    label: DATA_MODELS_LABEL,
    description: "the data models of every harness this site is built on" + (fhir ? ", with the FHIR logical models" : ""),
    href: pages ? `${o.toRoot}/${pages.route}` : fhir!.href!,
    ...(children.length ? { children, fold: children.length === 1 ? "1 data model" : `${children.length} data models` } : {}),
  };
}

/**
 * The graph-typologies row as a child of the folder: its whole-graph page when
 * the site holds one, with a row per layer published under it, own layer first.
 */
function typologiesChild(siteAbs: string, toRoot: string, owner: string, row: NavItem): NavItem {
  const pages = schemaPagesOf(siteAbs, toRoot, row.href!);
  const { note: _note, children: _kids, fold: _fold, ...rest } = row;
  if (pages === undefined) return { ...rest, label: FOLDER_KINDS_LABEL, depth: 1 };
  const layers = [...pages.layers.filter((l) => l === owner), ...pages.layers.filter((l) => l !== owner)];
  return {
    ...rest,
    label: FOLDER_KINDS_LABEL,
    depth: 1,
    href: `${toRoot}/${pages.route}`,
    ...(layers.length > 1
      ? { children: layers.map((l) => ({ label: l, href: `${toRoot}/${pages.route}${l}/`, depth: 2 })), fold: `${layers.length} layers` }
      : {}),
  };
}

/**
 * The rows with the Data Models folder in place of the layer's `schemas` row
 * (or added, when only an IG render supplies it), sorted as `declaredGraphs`
 * sorts. Unchanged when {@link dataModelsRow} finds nothing.
 */
export function withDataModelsFolder(rows: readonly NavItem[], o: DataModelsOptions): NavItem[] {
  const at = o.schemasRow === undefined ? -1 : rows.indexOf(o.schemasRow);
  const typAt = o.typologiesRow === undefined ? -1 : rows.indexOf(o.typologiesRow);
  const row = dataModelsRow(o);
  if (row === undefined) return [...rows];
  const out = rows.filter((_, i) => i !== at && i !== typAt && rows[i]!.label !== DATA_MODELS_LABEL);
  out.push(row);
  return out.sort((a, b) => a.label.localeCompare(b.label));
}
