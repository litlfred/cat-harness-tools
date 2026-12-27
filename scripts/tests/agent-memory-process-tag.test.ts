import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { entriesWithoutProcess, processTagWarning, readMemoryNodes } from "../agent-memory.ts";

// Owner, 2026-12-27: "QA warn if processes tag not populated."
function node(id: string, extra = ""): string {
  return `---\n$schema: folio-memory/v1\nid: ${id}\nlabel: trap\nsummary: "${id}"\ncreatedAt: 2026-12-27\n${extra}---\nBody.\n`;
}

describe("entriesWithoutProcess", () => {
  test("warns on untagged live entries only", () => {
    const dir = mkdtempSync(join(tmpdir(), "mem-proc-"));
    try {
      writeFileSync(join(dir, "a.md"), node("a"));
      writeFileSync(join(dir, "b.md"), node("b", "processes:\n  - Process_PrepareMerge\n"));
      writeFileSync(join(dir, "c.md"), node("c", "tasks:\n  - process: Process_PrepareMerge\n    task: A_Rebase\n"));
      writeFileSync(join(dir, "d.md"), node("d", "archived: true\n"));
      const nodes = readMemoryNodes(dir);
      expect(nodes.find((n) => n.id === "b")?.tags.processes).toEqual(["Process_PrepareMerge"]);
      expect(nodes.find((n) => n.id === "c")?.tags.tasks).toEqual([{ process: "Process_PrepareMerge", task: "A_Rebase" }]);
      expect(entriesWithoutProcess(nodes)).toEqual(["a"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("the warning names the entries and says it is a warning", () => {
    const w = processTagWarning("memory/", ["x", "y"]);
    expect(w).toContain("2 memory entries name no process");
    expect(w).toContain("x, y");
    expect(w).toContain("Warning only");
    expect(processTagWarning("memory/", ["x"])).toContain("1 memory entry names no process");
  });
});
