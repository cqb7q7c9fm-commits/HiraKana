import { describe, expect, it } from "vitest";
import { KANA, KANA_GROUPS } from "./kana";
import { buildGroupMastery, strengthOf, type Strength } from "./mastery";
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

/** Stat from correct and total answers. */
const withCorrect = (correct: number, answers: number): CharStat => ({
  romaji: "a",
  answers,
  errors: answers - correct,
});

/** Random stats for about 70% of the kana, in shuffled order; answers 0..6, errors 0..answers. */
function randomStats(random: () => number): CharStat[] {
  const stats: CharStat[] = [];
  for (const entry of KANA) {
    if (random() < 0.3) continue;
    const answers = Math.floor(random() * 7);
    stats.push({ romaji: entry.romaji, answers, errors: Math.floor(random() * (answers + 1)) });
  }
  for (let i = stats.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [stats[i], stats[j]] = [stats[j], stats[i]];
  }
  return stats;
}

/** Independent group rule. */
function expectedGroupStrength(strengths: readonly Strength[]): Strength {
  if (strengths.includes("weak")) return "weak";
  if (strengths.includes("medium")) return "medium";
  if (strengths.includes("new")) return "new";
  return "strong";
}

describe("strengthOf", () => {
  it("is new without a stat", () => {
    expect(strengthOf(undefined)).toBe("new");
    expect(strengthOf()).toBe("new");
  });

  it("is new below 3 answers, whatever the correct share", () => {
    expect(strengthOf(withCorrect(0, 0))).toBe("new");
    expect(strengthOf(withCorrect(2, 2))).toBe("new");
    expect(strengthOf(withCorrect(0, 2))).toBe("new");
  });

  it("is strong at 80% correct and above", () => {
    expect(strengthOf(withCorrect(3, 3))).toBe("strong");
    expect(strengthOf(withCorrect(4, 5))).toBe("strong");
    expect(strengthOf(withCorrect(8, 10))).toBe("strong");
    expect(strengthOf(withCorrect(79, 100))).toBe("medium");
  });

  it("is medium from 40% up to below 80%", () => {
    expect(strengthOf(withCorrect(3, 4))).toBe("medium");
    expect(strengthOf(withCorrect(2, 5))).toBe("medium");
    expect(strengthOf(withCorrect(4, 10))).toBe("medium");
    expect(strengthOf(withCorrect(39, 100))).toBe("weak");
  });

  it("is weak below 40%", () => {
    expect(strengthOf(withCorrect(1, 3))).toBe("weak");
    expect(strengthOf(withCorrect(0, 3))).toBe("weak");
    expect(strengthOf(withCorrect(1, 5))).toBe("weak");
  });
});

describe("buildGroupMastery", () => {
  it("returns one entry per group, in order", () => {
    const result = buildGroupMastery([]);
    expect(result.map((g) => g.id)).toEqual(KANA_GROUPS.map((g) => g.id));
    expect(result.map((g) => g.label)).toEqual(KANA_GROUPS.map((g) => g.label));
  });

  it("treats every group as new without stats", () => {
    for (const group of buildGroupMastery([])) {
      expect(group.strength).toBe("new");
      expect(group.mastered).toBe(false);
      expect(group.strongCount).toBe(0);
    }
  });

  it("attributes each stat only to its own character and group", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const stats = randomStats(seeded(seed));
      const byRomaji = new Map(stats.map((s) => [s.romaji, s]));
      const result = buildGroupMastery(stats);

      expect(result).toHaveLength(KANA_GROUPS.length);
      result.forEach((group, index) => {
        const members = KANA.filter((e) => e.group === KANA_GROUPS[index].id);
        expect(
          group.chars.map((c) => c.romaji),
          `seed ${seed} ${group.id}`,
        ).toEqual(members.map((e) => e.romaji));
        const strengths = group.chars.map((c) => c.strength);
        group.chars.forEach((c) => {
          expect(c.strength, `seed ${seed} ${c.romaji}`).toBe(strengthOf(byRomaji.get(c.romaji)));
        });
        const expected = expectedGroupStrength(strengths);
        expect(group.strength, `seed ${seed} ${group.id}`).toBe(expected);
        expect(group.mastered).toBe(expected === "strong");
        expect(group.strongCount).toBe(strengths.filter((s) => s === "strong").length);
        expect(group.total).toBe(members.length);
      });
    }
  });

  it("changing one romaji's stat affects only that character", () => {
    const base = buildGroupMastery([]);
    const changed = buildGroupMastery([{ romaji: "ka", answers: 5, errors: 5 }]);
    for (const group of changed) {
      for (const c of group.chars) {
        const before = base.find((g) => g.id === group.id)?.chars.find((x) => x.romaji === c.romaji);
        expect(c.strength).toBe(c.romaji === "ka" ? "weak" : before?.strength);
      }
    }
  });

  it("gives identical results for a different stat array order", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const stats = randomStats(seeded(seed));
      expect(buildGroupMastery([...stats].reverse()), `seed ${seed}`).toEqual(buildGroupMastery(stats));
    }
  });
});
