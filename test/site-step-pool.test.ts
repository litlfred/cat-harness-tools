/** cat-harness-tools#2773: site steps beside the render, their fragments and timings. */
import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { besideRenderLanes, LanePool, mergeTree, poolSize, readLaneLog, runLane, StageClock } from "../scripts/lib/site-step-pool.ts";

const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;

describe("besideRenderLanes", () => {
  test("a bare name is a lane of one; a list is one lane", () => {
    expect(besideRenderLanes(["a", ["b", "c"]], ["a", "b", "c", "d"])).toEqual([["a"], ["b", "c"]]);
  });
  test("refuses a name that is not a site step, a name twice, an empty lane", () => {
    expect(() => besideRenderLanes(["x"], ["a"])).toThrow(/not one of the site steps/);
    expect(() => besideRenderLanes(["a", ["a"]], ["a"])).toThrow(/twice/);
    expect(() => besideRenderLanes([[]], ["a"])).toThrow(/empty lane/);
  });
});

describe("poolSize", () => {
  test("SITE_STEP_JOBS wins, 0 turns the pool off, junk is refused", () => {
    expect(poolSize({ SITE_STEP_JOBS: "3" })).toBe(3);
    expect(poolSize({ SITE_STEP_JOBS: "0" })).toBe(0);
    expect(() => poolSize({ SITE_STEP_JOBS: "-1" })).toThrow();
    expect(poolSize({})).toBeGreaterThanOrEqual(1);
  });
});

describe("mergeTree", () => {
  test("moves new trees whole, merges shared directories, replaces a file of the same path", () => {
    const d = mkdtempSync(join(tmpdir(), "merge-"));
    const site = join(d, "site");
    const frag = join(d, "frag");
    mkdirSync(join(site, "en", "paper"), { recursive: true });
    writeFileSync(join(site, "en", "paper", "index.html"), "rendered");
    writeFileSync(join(site, "en", "x.html"), "rendered");
    mkdirSync(join(frag, "en", "accuracy"), { recursive: true });
    writeFileSync(join(frag, "en", "accuracy", "index.html"), "acc");
    writeFileSync(join(frag, "en", "x.html"), "step");
    const r = mergeTree(frag, site);
    expect(r.files).toBe(2);
    expect(r.replaced).toEqual(["en/x.html"]);
    expect(readFileSync(join(site, "en", "x.html"), "utf-8")).toBe("step");
    expect(readFileSync(join(site, "en", "accuracy", "index.html"), "utf-8")).toBe("acc");
    expect(readFileSync(join(site, "en", "paper", "index.html"), "utf-8")).toBe("rendered");
    expect(existsSync(frag)).toBe(false);
  });
});

describe("runLane", () => {
  test("runs a lane's steps in order in one fragment, a later step seeing the earlier one's output", async () => {
    const d = mkdtempSync(join(tmpdir(), "lane-"));
    const clock = new StageClock();
    const cmds: Record<string, string> = {
      one: `bash -c 'mkdir -p "$1/en/lean" && echo hi > "$1/en/lean/a"; echo from-one' _`,
      two: `bash -c 'cat "$1/en/lean/a" > "$1/b"; [ "$SITE_DIR" = "$1" ]' _`,
    };
    const r = await runLane(["one", "two"], (n) => cmds[n], join(d, "fragment-0"), d, {}, clock, q);
    expect(r.failed).toBeUndefined();
    expect(readFileSync(join(d, "fragment-0", "b"), "utf-8")).toBe("hi\n");
    expect(clock.stages.map((s) => [s.label, s.ok, s.beside])).toEqual([["site: one", true, true], ["site: two", true, true]]);
  });
  test("stops at the first failing step and names it", async () => {
    const d = mkdtempSync(join(tmpdir(), "lane-"));
    const clock = new StageClock();
    const r = await runLane(["a", "b"], (n) => (n === "a" ? "exit 4 ||" : "true"), join(d, "f"), d, {}, clock, q);
    expect(r.failed).toEqual({ step: "a", status: 4 });
    expect(clock.stages.map((s) => s.label)).toEqual(["site: a"]);
  });
  test("lanes run concurrently in the pool", async () => {
    const d = mkdtempSync(join(tmpdir(), "pool-"));
    const clock = new StageClock();
    const pool = new LanePool(2);
    const t = Date.now();
    for (const [i, n] of ["x", "y"].entries()) pool.add([n], () => runLane([n], () => "sleep 1; true", join(d, `f${i}`), d, {}, clock, q));
    await pool.laneOf("x");
    await pool.laneOf("y");
    expect(Date.now() - t).toBeLessThan(1900);
  });
});

describe("readLaneLog", () => {
  test("reads step markers into timings and tags output", () => {
    const clock = new StageClock();
    const r = readLaneLog("@@lane:start s\nhello\n@@lane:end s 0 1500\n", clock);
    expect([...r.ended]).toEqual(["s"]);
    expect(clock.stages[0]).toMatchObject({ label: "site: s", ms: 1500, ok: true, beside: true });
    expect(clock.profile()[0]).toContain("profile");
  });
});
