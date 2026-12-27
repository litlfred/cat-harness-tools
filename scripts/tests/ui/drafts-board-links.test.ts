/**
 * The drafts board is reachable from the DRAFT/staging banner and from the
 * left navbar's Folders (owner, 2026-12-27: "make sure on the DRAFT banner,
 * there is link to" the drafts, "and on the landing page and LHS navbar ..
 * I guess its a folder 'Drafts'").
 */
import { describe, expect, it } from "bun:test";

import { CLIENT, draftsBoardOf, previewRootOf } from "../../staging-banner.ts";
import { DRAFTS_ATTR, draftsBoardHref, draftsRow, navbarRegionsHtml, navFoldsScript, wireNavDrafts } from "../../lib/navbar.ts";

describe("staging banner: All drafts", () => {
  it("the board is the main site's branches/ for a branches/ preview", () => {
    expect(draftsBoardOf("/qou/branches/claude-x/")).toBe("/qou/branches/");
    expect(draftsBoardOf(previewRootOf("/qou/branches/claude-x/en/a/index.html")!)).toBe("/qou/branches/");
  });
  it("a legacy STAGING/ preview has no board", () => {
    expect(draftsBoardOf("/r/STAGING/x/")).toBeNull();
  });
  it("the client carries the same expression and the link", () => {
    expect(CLIENT).toContain("function board(r){var m=String(r).match(/^(.*\\/branches\\/)[^/]+\\/$/)");
    expect(CLIENT).toContain("All drafts");
  });
});

describe("navbar: the Drafts folder", () => {
  const base = { instance: "qou", hrefs: "resolved" as const, openControl: "input" as const };
  it("is the last Folders row, hidden until its board answers", () => {
    const html = navbarRegionsHtml({ ...base, drafts: { href: "../branches/" } });
    expect(html).toContain(">Drafts<");
    expect(html).toMatch(new RegExp(`<a href="\\.\\./branches/"[^>]*${DRAFTS_ATTR} hidden>`));
  });
  it("is absent when the model names no board", () => {
    expect(navbarRegionsHtml(base)).not.toContain(DRAFTS_ATTR);
  });
  it("points at the main site's board from inside a preview", () => {
    expect(draftsBoardHref("/qou/branches/claude-x/en/index.html", "../../branches/")).toBe("/qou/branches/");
    expect(draftsBoardHref("/qou/en/index.html", "../branches/")).toBe("../branches/");
  });
  it("is wired by the inline rail script", () => {
    expect(navFoldsScript()).toContain(wireNavDrafts.toString().slice(0, 40));
    expect(draftsRow("x").drafts).toBe(true);
  });
  it("shows the row and rewrites its href when the board answers", async () => {
    const attrs = new Map<string, string>([["href", "../../branches/"], ["hidden", ""]]);
    const a = {
      getAttribute: (k: string) => attrs.get(k) ?? null,
      setAttribute: (k: string, v: string) => void attrs.set(k, v),
      removeAttribute: (k: string) => void attrs.delete(k),
    };
    const doc = { querySelectorAll: () => [a], location: { pathname: "/qou/branches/s/en/x.html", href: "https://o.github.io/qou/branches/s/en/x.html" } };
    const seen: string[] = [];
    const g = globalThis as unknown as { fetch: unknown; sessionStorage: unknown };
    const oldFetch = g.fetch;
    g.fetch = (u: string) => (seen.push(u), Promise.resolve({ ok: true }));
    g.sessionStorage = { getItem: () => null, setItem: () => undefined };
    try {
      wireNavDrafts(doc as unknown as Document);
      await new Promise((r) => setTimeout(r, 0));
    } finally {
      g.fetch = oldFetch;
    }
    expect(seen).toEqual(["/qou/branches/index.jsonld"]);
    expect(attrs.get("href")).toBe("/qou/branches/");
    expect(attrs.has("hidden")).toBe(false);
  });
});
