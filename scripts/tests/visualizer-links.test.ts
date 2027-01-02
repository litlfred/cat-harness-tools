// Owner 2026-12-27, "make sure everything linked in this and other
// visualizers": a path, a commit or a kind a visualiser names links to its
// source, and anything that is not really there stays plain.
import { describe, expect, it } from "bun:test";
import { sourceLink } from "../gen-harness-pages.ts";
import { describeLinked as describeText, sourceCode } from "../state-visualizer.ts";

describe("visualiser links", () => {
  it("a folder path links to the layer's repository at the pinned commit", () => {
    const h = { repository: "litlfred/qou", pin: { local: false as const, sha: "a".repeat(40), repository: "litlfred/qou" } };
    expect(sourceLink(h, "computations/")).toBe(
      `<a href="https://github.com/litlfred/qou/tree/${"a".repeat(40)}/computations/" rel="noopener"><code>computations/</code></a>`,
    );
  });
  it("no repository or no commit: plain code, never a guessed ref", () => {
    expect(sourceLink({}, "x/")).toBe("<code>x/</code>");
    expect(sourceLink({ repository: "a/b", pin: { local: true } }, "x/")).toBe("<code>x/</code>");
  });
  it("a code span that is not a path that exists stays plain", () => {
    expect(sourceCode("lastCommentId")).toBe("<code>lastCommentId</code>");
    expect(sourceCode("no/such/dir/here/")).toBe("<code>no/such/dir/here/</code>");
    expect(describeText("read `<head sha>.json`")).toBe("read <code>&lt;head sha&gt;.json</code>");
  });
});
