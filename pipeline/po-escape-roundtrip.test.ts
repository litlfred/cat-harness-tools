/**
 * A msgid written by `formatPot` reads back unchanged through `parsePo`.
 *
 * The falsifier is LaTeX: `\nu`, `\theta`, `\tau` and `\times` start with the
 * letter of a PO escape. Unescaped as a chain of replacements, the escaped
 * backslash in `\\nu` was read as `\n`, so the msgid came back holding a
 * newline, matched no translation, and its block read as untranslated.
 */
import { describe, it, expect } from "bun:test";
import { formatPot, type PotEntry } from "./pot-extract.ts";
import { parsePo, unescapePo } from "./po-inject.ts";

const MSGIDS = [
  "For finite measures $\\mu, \\nu$, the divergence $\\mathrm{KL}(\\mu\\,\\|\\,\\nu)$.",
  "$\\theta \\times \\tau$ and a literal \\n in text",
  'A "quoted" word, a tab\there, and a backslash \\ alone.',
];

function translated(msgids: string[]): string {
  const entries: PotEntry[] = msgids.map((msgid, i) => ({ source: "x.md", line: i + 1, msgid, kind: "paragraph" }) as PotEntry);
  // Fill each msgstr with its own msgid, escaped exactly as formatPot escaped it.
  return formatPot(entries).replace(/^(msgid (".*"))\nmsgstr ""$/gm, (_, id, lit) => `${id}\nmsgstr ${lit}`);
}

describe("PO escapes round-trip", () => {
  it("parsePo returns every msgid formatPot wrote, unchanged", () => {
    const po = parsePo(translated(MSGIDS));
    for (const id of MSGIDS) expect(po.get(id)).toBe(id);
  });

  it("an escaped backslash before a letter is a backslash, not an escape", () => {
    expect(unescapePo("\\\\nu")).toBe("\\nu");
    expect(unescapePo("\\\\theta")).toBe("\\theta");
    expect(unescapePo("a\\nb")).toBe("a\nb");
    expect(unescapePo('\\"q\\"')).toBe('"q"');
  });
});
