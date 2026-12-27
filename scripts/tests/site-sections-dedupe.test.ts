/**
 * One row per place in the navbar (owner, 2026-12-27: "why things not under
 * folders in LHS navbar", "too processes in navbar.. needs cleanup").
 */
import { describe, expect, test } from "bun:test";
import { placeKey, siteSections, type NavItem } from "../lib/navbar.ts";

const R = "@fa-rail-to-root@";
const documentsRow: NavItem = {
  label: "Documents",
  href: `${R}/`,
  children: [
    { label: "The Paper", depth: 1, href: `${R}/en/paper/index.html` },
    { label: "QOU Visualizer", depth: 1, href: `${R}/en/visualizer/index.html` },
  ],
};
const pages: NavItem[] = [
  documentsRow,
  { label: "Bibliography", href: `${R}/en/bib/`, children: [{ label: "library", depth: 1, href: `${R}/en/bib/library/` }] },
  { label: "The Paper", href: `${R}/zh/paper/` },
  { label: "QOU Visualizer", href: `${R}/en/visualizer/` },
  { label: "Tools", href: `${R}/en/cat-harness/tools/` },
  { label: "Tools — qou", href: `${R}/en/cat-harness/tools/qou/` },
];
const folders: NavItem[] = [
  { label: "Bibliography", kind: true, href: `${R}/en/bib/references/` },
  { label: "Processes", kind: true, href: `${R}/en/cat-harness/processes/qou/` },
  { label: "Tools", kind: true, href: `${R}/en/cat-harness/tools/qou/` },
  { label: "Schemas", kind: true, href: `${R}/en/cat-harness/schemas/` },
];

describe("siteSections", () => {
  const s = siteSections(pages, folders);
  test("a translated copy of a document is not listed again", () => {
    expect(s.documents.map((d) => d.label)).toEqual(["The Paper"]);
    expect(s.folders.some((f) => f.label === "The Paper")).toBe(false);
  });
  test("a visualiser joins the Folders, once", () => {
    expect(s.folders.filter((f) => f.label === "QOU Visualizer")).toHaveLength(1);
  });
  test("a page beside a folder row of the same name folds into it", () => {
    const bib = s.folders.filter((f) => f.label === "Bibliography");
    expect(bib).toHaveLength(1);
    expect(bib[0]!.kind).toBe(true);
    expect(bib[0]!.href).toBe(`${R}/en/bib/`);
    expect(bib[0]!.children?.map((c) => c.label)).toEqual(["library"]);
  });
  test("process and tool rows are in Processes only, once each", () => {
    expect(s.folders.some((f) => /^(Processes|Tools)/.test(f.label))).toBe(false);
    expect(s.processes.map((p) => p.label)).toEqual(["Processes", "Tools"]);
  });
  test("folders are sorted by label", () => {
    expect(s.folders.map((f) => f.label)).toEqual(["Bibliography", "QOU Visualizer", "Schemas"]);
  });
  test("placeKey ignores the language, index.html and the fragment", () => {
    expect(placeKey({ label: "a", href: `${R}/zh/paper/` })).toBe(placeKey({ label: "b", href: `${R}/en/paper/index.html#x` }));
    expect(placeKey({ label: "a", href: `${R}/en/cat-harness/qa/qou/` })).toBe(`${R}/cat-harness/qa/qou/`);
  });
});
