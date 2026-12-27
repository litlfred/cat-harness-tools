// A stale agent fail/warn is marked needs_agent by the sweep (bean qou-vstf).
import { describe, expect, test } from "bun:test";
import { markStaleAgentVerdict } from "../../pipeline/qa-utils.ts";
import type { QaCriterionEntry } from "../../schemas/sdlc/block-qa.ts";

const agent = (result: QaCriterionEntry["result"], md: string): QaCriterionEntry => ({
  field_hash: { md },
  result,
  reviewer: { kind: "agent", id: "reviewer" } as QaCriterionEntry["reviewer"],
});
const freshIf = (md: string) => (e: QaCriterionEntry) => e.field_hash?.md === md;

describe("markStaleAgentVerdict", () => {
  test("marks a stale agent fail and keeps its verdict", () => {
    const entries = [agent("fail", "old")];
    expect(markStaleAgentVerdict(entries, freshIf("new"))).toBe(true);
    expect(entries[0].needs_agent).toBe(true);
    expect(entries[0].result).toBe("fail");
  });

  test("marks a stale agent warn", () => {
    const entries = [agent("warn", "old")];
    expect(markStaleAgentVerdict(entries, freshIf("new"))).toBe(true);
  });

  test("leaves a fresh agent fail alone", () => {
    const entries = [agent("fail", "new")];
    expect(markStaleAgentVerdict(entries, freshIf("new"))).toBe(false);
    expect(entries[0].needs_agent).toBeUndefined();
  });

  test("leaves a stale agent pass alone", () => {
    const entries = [agent("pass", "old")];
    expect(markStaleAgentVerdict(entries, freshIf("new"))).toBe(false);
  });

  test("is idempotent: a second sweep reports no change", () => {
    const entries = [agent("fail", "old")];
    markStaleAgentVerdict(entries, freshIf("new"));
    expect(markStaleAgentVerdict(entries, freshIf("new"))).toBe(false);
  });

  test("only the latest agent entry counts", () => {
    const entries = [agent("fail", "old"), agent("pass", "new")];
    expect(markStaleAgentVerdict(entries, freshIf("new"))).toBe(false);
    expect(entries[0].needs_agent).toBeUndefined();
  });

  test("ignores script and human entries", () => {
    const script = { ...agent("fail", "old"), reviewer: { kind: "script", id: "x" } } as QaCriterionEntry;
    expect(markStaleAgentVerdict([script], freshIf("new"))).toBe(false);
  });
});
