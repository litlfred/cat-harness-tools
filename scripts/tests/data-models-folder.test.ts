/**
 * The "Data Models" folder: the `schemas` row becomes a folder over the data
 * models of every harness on the site, with the FHIR logical models of an IG
 * rendered there (owner, 2026-12-27).
 *
 * @module scripts/tests/data-models-folder.test
 */
import { describe, expect, it } from "bun:test";

import { mkdirSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import {
  DATA_MODELS_LABEL,
  FHIR_LOGICAL_MODELS_ANCHOR,
  FHIR_LOGICAL_MODELS_LABEL,
  FOLDER_KINDS_LABEL,
  dataModelsRow,
  schemaPagesOf,
  withDataModelsFolder,
} from "../lib/data-models-folder.ts";
import { IG_RENDER_GLYPH } from "../lib/ig-render-row.ts";
import { navbarHtml, type NavItem } from "../lib/navbar.ts";

function site(files: string[]): string {
  const root = mkdtempSync(join(tmpdir(), "data-models-"));
  for (const f of files) {
    mkdirSync(join(root, f, ".."), { recursive: true });
    writeFileSync(join(root, f), "<html></html>");
  }
  return root;
}

const SCHEMA_PAGES = [
  "en/cat-harness/schemas/index.html",
  "en/cat-harness/schemas/bootstrap/index.html",
  "en/cat-harness/schemas/cat-harness/index.html",
  "en/cat-harness/schemas/qou/index.html",
];

const schemas: NavItem = { label: "Schemas", href: "../en/cat-harness/schemas/qou/", kind: true, glyphPath: "M0 0", tone: 3 };
const other: NavItem = { label: "Bibliography", href: "../bib/" };

describe("the schema pages the site holds", () => {
  it("the whole graph is the parent of the layer's own page, and every layer page under it is listed", () => {
    expect(schemaPagesOf(site(SCHEMA_PAGES), "..", "../en/cat-harness/schemas/qou/")).toEqual({
      route: "en/cat-harness/schemas/",
      layers: ["bootstrap", "cat-harness", "qou"],
    });
  });

  it("a layer page with no whole graph above it is its own route", () => {
    expect(schemaPagesOf(site(["s/index.html", "s/a/index.html"]), ".", "./s/")?.route).toBe("s/");
  });

  it("nothing when the site holds no page at the href", () => {
    expect(schemaPagesOf(site([]), "..", "../en/cat-harness/schemas/qou/")).toBeUndefined();
  });
});

describe("the Data Models folder", () => {
  it("replaces the Schemas row: opens the whole graph, one row per harness, the own layer first", () => {
    const rows = withDataModelsFolder([schemas, other], { siteAbs: site(SCHEMA_PAGES), toRoot: "..", owner: "qou", schemasRow: schemas });
    expect(rows.map((r) => r.label)).toEqual(["Bibliography", DATA_MODELS_LABEL]);
    const dm = rows[1]!;
    expect(dm.href).toBe("../en/cat-harness/schemas/");
    expect(dm.kind).toBe(true);
    expect(dm.glyphPath).toBe("M0 0");
    expect(dm.children?.map((c) => c.label)).toEqual(["qou", "bootstrap", "cat-harness"]);
    expect(dm.children?.[0]?.href).toBe("../en/cat-harness/schemas/qou/");
    expect(dm.fold).toBe("3 data models");
  });

  it("adds the FHIR logical models of an IG rendered on the site", () => {
    const abs = site([...SCHEMA_PAGES, "ig/index.html", "ig/toc.html", "ig/artifacts.html"]);
    const dm = dataModelsRow({ siteAbs: abs, toRoot: "..", owner: "smart-base", schemasRow: schemas })!;
    const fhir = dm.children?.at(-1);
    expect(fhir?.label).toBe(FHIR_LOGICAL_MODELS_LABEL);
    expect(fhir?.href).toBe(`../ig/artifacts.html#${FHIR_LOGICAL_MODELS_ANCHOR}`);
    expect(fhir?.glyphPath).toBe(IG_RENDER_GLYPH);
  });

  it("an IG with no artifacts page gets no FHIR row, since it would be a 404", () => {
    const abs = site([...SCHEMA_PAGES, "ig/index.html", "ig/toc.html"]);
    const dm = dataModelsRow({ siteAbs: abs, toRoot: "..", owner: "acme", schemasRow: schemas })!;
    expect(dm.children?.some((c) => c.label === FHIR_LOGICAL_MODELS_LABEL)).toBe(false);
  });

  it("a layer with no schemas kind, on an IG site, still gets the folder, opening the logical models", () => {
    const abs = site(["index.html", "toc.html", "artifacts.html"]);
    const rows = withDataModelsFolder([other], { siteAbs: abs, toRoot: ".", owner: "fhir-harness" });
    const dm = rows.find((r) => r.label === DATA_MODELS_LABEL)!;
    expect(dm.href).toBe(`./artifacts.html#${FHIR_LOGICAL_MODELS_ANCHOR}`);
  });

  it("unchanged when the site holds neither schema pages nor an IG", () => {
    const rows = [schemas, other];
    expect(withDataModelsFolder(rows, { siteAbs: site([]), toRoot: "..", owner: "qou", schemasRow: schemas })).toEqual(rows);
  });

  it("the rail draws the folder with its harness rows under a fold", () => {
    const rows = withDataModelsFolder([schemas], { siteAbs: site(SCHEMA_PAGES), toRoot: "..", owner: "qou", schemasRow: schemas });
    const html = navbarHtml({ instance: "qou", graphs: { label: "Folders", items: rows } });
    expect(html).toContain(DATA_MODELS_LABEL);
    expect(html).toContain("fa-nav-twisty");
    expect(html).toContain('href="../en/cat-harness/schemas/bootstrap/"');
  });
});

describe("graph typologies are a data model", () => {
  const typologies: NavItem = { label: "Graph typologies", href: "../en/cat-harness/graph-typologies/qou/", kind: true };
  const pages = [...SCHEMA_PAGES, "en/cat-harness/graph-typologies/index.html", "en/cat-harness/graph-typologies/qou/index.html", "en/cat-harness/graph-typologies/cat-harness/index.html"];

  it("the typologies row moves under Data Models, with every layer published, own layer first", () => {
    const rows = withDataModelsFolder([other, schemas, typologies], { siteAbs: site(pages), toRoot: "..", owner: "qou", schemasRow: schemas, typologiesRow: typologies });
    expect(rows.map((r) => r.label)).toEqual(["Bibliography", DATA_MODELS_LABEL]);
    const typ = rows[1]!.children!.find((c) => c.label === FOLDER_KINDS_LABEL)!;
    expect(typ.href).toBe("../en/cat-harness/graph-typologies/");
    expect(typ.children!.map((c) => c.label)).toEqual(["qou", "cat-harness"]);
  });

  it("one layer: a plain row to the whole-graph page", () => {
    const one = pages.filter((p) => !p.includes("graph-typologies/cat-harness"));
    const rows = withDataModelsFolder([schemas, typologies], { siteAbs: site(one), toRoot: "..", owner: "qou", schemasRow: schemas, typologiesRow: typologies });
    const typ = rows[0]!.children!.find((c) => c.label === FOLDER_KINDS_LABEL)!;
    expect(typ.children).toBeUndefined();
  });
});

describe("the folder-kinds hub lists the shared kinds", () => {
  it("every registered kind, shared ones included", async () => {
    const { sharedKindsSection } = await import("../state-visualizer.ts");
    const html = sharedKindsSection();
    for (const k of ["folio", "uploads", "schemas", "typologies"]) expect(html).toContain(`<code>${k}</code>`);
    expect(html).toContain('id="all-kinds"');
  });
});
