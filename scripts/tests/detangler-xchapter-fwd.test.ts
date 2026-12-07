import { describe, expect, test } from "bun:test";
import { checkDetanglerNoXChapterFwd } from "../../pipeline/qa-checkers-extended";

// folio-assistant-89wq: `detangler-no-xchapter-fwd` was an unconditional
// `n/a` stub. It now reads the chapter graph; these pin that it no longer
// returns the stub sentinel and that "could not check" stays `n/a`.
describe("detangler-no-xchapter-fwd is implemented (folio-assistant-89wq)", () => {
  test("a missing block file is n/a, without the stub sentinel note", () => {
    const r = checkDetanglerNoXChapterFwd("/nonexistent/block-xyzzy.ts");
    expect(r.result).toBe("n/a");
    expect(r.notes ?? "").not.toContain("stub checker");
  });

  test("an undefined path is n/a", () => {
    expect(checkDetanglerNoXChapterFwd(undefined).result).toBe("n/a");
  });
});
