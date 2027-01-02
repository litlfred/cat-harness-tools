import { describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractManifestLeanRef } from "./qa-utils.ts";
import { fileDeclaresName } from "./lean-lexer.ts";

describe("extractManifestLeanRef (qou-ghia)", () => {
  it("preserves primed Lean identifiers inside double quotes", () => {
    const cases: Array<[string, string]> = [
      [
        `export default conjecture({ lean: { ref: "qou:QOU.AppendixSurreals.VacuumEpsilon'", validation: "stub" } });`,
        "qou:QOU.AppendixSurreals.VacuumEpsilon'",
      ],
      [
        `export default definition({ lean: { ref: "leitner2005:Leitner2005.Thesis.IsStrictlyNoncommutative'", validation: "leanok" } });`,
        "leitner2005:Leitner2005.Thesis.IsStrictlyNoncommutative'",
      ],
      [
        `export default proposition({\n  lean: {\n    validation: "leanok",\n    ref: "qou:QOU.AetherParameterAlgebra.aether_parameter_unique'",\n  },\n});`,
        "qou:QOU.AetherParameterAlgebra.aether_parameter_unique'",
      ],
    ];
    for (const [src, want] of cases) {
      expect(extractManifestLeanRef(src)).toBe(want);
    }
  });

  it("handles single quotes, backticks, and JSON manifests", () => {
    expect(
      extractManifestLeanRef(
        `export default proposition({ lean: { ref: 'qou:QOU.Foo.bar', validation: 'leanok' } });`,
      ),
    ).toBe("qou:QOU.Foo.bar");
    expect(
      extractManifestLeanRef(
        "export default lemma({ lean: { ref: `qou:QOU.Foo.bar'`, validation: 'leanok' } });",
      ),
    ).toBe("qou:QOU.Foo.bar'");
    expect(
      extractManifestLeanRef(
        `{ "label": "conj:vacuum-epsilon", "lean": { "ref": "qou:QOU.AppendixSurreals.VacuumEpsilon'" } }`,
      ),
    ).toBe("qou:QOU.AppendixSurreals.VacuumEpsilon'");
  });

  it("ignores decoy ref fields outside the lean object", () => {
    expect(
      extractManifestLeanRef(
        `export default remark({ authorNotes: [{ body: 'ref: "qou:Decoy.outsideLean"' }] });`,
      ),
    ).toBeUndefined();
  });
});

describe("fileDeclaresName primed & universe-polymorphic declarations (qou-ghia)", () => {
  it("matches primed and .{u} declarations without false prefix matches", () => {
    const dir = mkdtempSync(join(tmpdir(), "lean-lexer-ghia-"));
    try {
      const f = join(dir, "Sample.lean");
      writeFileSync(
        f,
        [
          "def VacuumEpsilon' : Prop := True",
          "theorem aether_parameter_unique' (x : Nat) : x = x := rfl",
          "theorem formal_borel_divided_power_basis.{u} (α : Type u) : α → α := id",
        ].join("\n") + "\n",
      );
      expect(fileDeclaresName(f, "QOU.AppendixSurreals.VacuumEpsilon'")).toBe(true);
      expect(fileDeclaresName(f, "QOU.AetherParameterAlgebra.aether_parameter_unique'")).toBe(true);
      expect(fileDeclaresName(f, "QOU.FormalBorel.formal_borel_divided_power_basis")).toBe(true);
      // Unprimed name must not falsely match primed declaration
      expect(fileDeclaresName(f, "QOU.AppendixSurreals.VacuumEpsilon")).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
