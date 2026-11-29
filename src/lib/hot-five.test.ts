import { describe, expect, it } from "vitest";
import { KANA } from "./kana";
import { rankHotFive } from "./hot-five";
import type { CharStat } from "../types";

/** mulberry32: small deterministic PRNG. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stat = (romaji: string, errors: number, answers: number): CharStat => ({ romaji, answers, errors });

/** Random stat list: unique romaji in shuffled order, answers 1..8, errors 0..answers. */
function randomStats(random: () => number): CharStat[] {
  const romaji = KANA.map((e) => e.romaji).filter(() => random() < 0.6);
  for (let i = romaji.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [romaji[i], romaji[j]] = [romaji[j], romaji[i]];
  }
  return romaji.map((r) => {
    const answers = 1 + Math.floor(random() * 8);
    return stat(r, Math.floor(random() * (answers + 1)), answers);
  });
}

/** Independent reference: float rate, written separately from the source comparator. */
function reference(stats: readonly CharStat[], limit: number): CharStat[] {
  const withErrors = stats.filter((s) => s.errors > 0);
  const ordered = [...withErrors].sort((a, b) => {
    const rateA = a.errors / a.answers;
    const rateB = b.errors / b.answers;
    if (rateA > rateB) return -1;
    if (rateA < rateB) return 1;
    if (a.errors !== b.errors) return a.errors > b.errors ? -1 : 1;
    return a.romaji.localeCompare(b.romaji, "en");
  });
  return ordered.slice(0, limit);
}

describe("rankHotFive", () => {
  it("returns an empty list for empty input", () => {
    expect(rankHotFive([])).toEqual([]);
  });

  it("excludes characters with 0 errors", () => {
    expect(rankHotFive([stat("a", 0, 5), stat("i", 0, 1)])).toEqual([]);
    expect(rankHotFive([stat("a", 0, 5), stat("i", 1, 5)]).map((s) => s.romaji)).toEqual(["i"]);
  });

  it("ranks 2/2 wrong above 3/5 wrong", () => {
    const result = rankHotFive([stat("ka", 3, 5), stat("ki", 2, 2)]);
    expect(result.map((s) => s.romaji)).toEqual(["ki", "ka"]);
  });

  it("orders equal rates (2/4 vs 1/2) by error count", () => {
    expect(rankHotFive([stat("ka", 1, 2), stat("ki", 2, 4)]).map((s) => s.romaji)).toEqual(["ki", "ka"]);
    expect(rankHotFive([stat("ki", 2, 4), stat("ka", 1, 2)]).map((s) => s.romaji)).toEqual(["ki", "ka"]);
  });

  it("orders a full tie by romaji ascending", () => {
    const result = rankHotFive([stat("so", 2, 4), stat("sa", 2, 4), stat("shi", 2, 4)]);
    expect(result.map((s) => s.romaji)).toEqual(["sa", "shi", "so"]);
  });

  it("returns at most 5 by default and respects limit", () => {
    const stats = ["a", "i", "u", "e", "o", "ka", "ki"].map((r) => stat(r, 1, 2));
    expect(rankHotFive(stats)).toHaveLength(5);
    expect(rankHotFive(stats, 2).map((s) => s.romaji)).toEqual(["a", "e"]);
    expect(rankHotFive(stats, 0)).toEqual([]);
    expect(rankHotFive(stats, 20)).toHaveLength(7);
  });

  it("matches an independent reference on generated stat lists", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const stats = randomStats(seeded(seed));
      expect(rankHotFive(stats), `seed ${seed}`).toEqual(reference(stats, 5));
      expect(rankHotFive(stats, 3), `seed ${seed} limit 3`).toEqual(reference(stats, 3));
    }
  });
});
