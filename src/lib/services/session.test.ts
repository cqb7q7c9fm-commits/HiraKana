import { describe, expect, it } from "vitest";
import { KANA, KANA_GROUPS } from "../kana";
import type { Alphabet, CharStat, Direction, KanaEntry, Question } from "../../types";
import { buildSession, OPTION_COUNT } from "./session";

// PRD FR-005: a session has 10-15 questions and one character repeats at most 3 times.
const MIN_QUESTIONS = 10;
const MAX_QUESTIONS = 15;
const MAX_REPEATS_PER_CHAR = 3;
// Plain (error-free) cap derives from the 10-question base session: ceil(10 / pool size).
const BASE_LENGTH = 10;

const ALPHABETS: readonly Alphabet[] = ["hiragana", "katakana"];
const DIRECTIONS: readonly Direction[] = ["kana-to-romaji", "romaji-to-kana"];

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

/** Random error history: about half the pool gets a stat, answers 0..5, errors 0..answers. */
function randomStats(pool: readonly KanaEntry[], random: () => number): Map<string, CharStat> {
  const stats = new Map<string, CharStat>();
  for (const entry of pool) {
    if (random() < 0.5) continue;
    const answers = Math.floor(random() * 6);
    const errors = Math.floor(random() * (answers + 1));
    stats.set(entry.romaji, { romaji: entry.romaji, answers, errors });
  }
  return stats;
}

function countByRomaji(session: readonly Question[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const q of session) counts.set(q.entry.romaji, (counts.get(q.entry.romaji) ?? 0) + 1);
  return counts;
}

function expectedAnswer(entry: KanaEntry, alphabet: Alphabet, direction: Direction): string {
  return direction === "kana-to-romaji" ? entry.romaji : entry[alphabet];
}

/** Scopes: the whole alphabet (group null) and every group. */
const SCOPES: readonly { name: string; group: string | null; pool: readonly KanaEntry[] }[] = [
  { name: "all", group: null, pool: KANA },
  ...KANA_GROUPS.map((g) => ({ name: g.id, group: g.id, pool: KANA.filter((e) => e.group === g.id) })),
];

describe("buildSession composition", () => {
  it("keeps length, repeat caps and answer integrity over many seeds and error histories", () => {
    const RUNS = 12;
    for (const scope of SCOPES) {
      const plainCap = Math.ceil(BASE_LENGTH / scope.pool.length);
      for (const alphabet of ALPHABETS) {
        for (const direction of DIRECTIONS) {
          for (let seed = 1; seed <= RUNS; seed++) {
            const ctx = `${scope.name}/${alphabet}/${direction}#${String(seed)}`;
            const random = seeded(seed * 7919 + scope.pool.length);
            const stats = randomStats(scope.pool, random);
            const session = buildSession(KANA, alphabet, direction, random, stats, scope.group);

            expect(session.length, `${ctx}: length`).toBeGreaterThanOrEqual(MIN_QUESTIONS);
            expect(session.length, `${ctx}: length`).toBeLessThanOrEqual(MAX_QUESTIONS);

            for (const [romaji, count] of countByRomaji(session)) {
              expect(count, `${ctx}: "${romaji}" repeats`).toBeLessThanOrEqual(MAX_REPEATS_PER_CHAR);
              const stat = stats.get(romaji);
              if (!stat || stat.errors === 0) {
                expect(count, `${ctx}: error-free "${romaji}" exceeds its own cap`).toBeLessThanOrEqual(plainCap);
              }
            }

            for (const q of session) {
              expect(scope.pool, `${ctx}: target outside the scope`).toContain(q.entry);
              expect(q.options, `${ctx}: option count`).toHaveLength(OPTION_COUNT);
              expect(new Set(q.options).size, `${ctx}: options unique`).toBe(OPTION_COUNT);
              expect(q.options[q.correctIndex], `${ctx}: correct answer`).toBe(
                expectedAnswer(q.entry, alphabet, direction),
              );
            }
          }
        }
      }
    }
  });

  it("throws for an unknown group", () => {
    expect(() => buildSession(KANA, "hiragana", "kana-to-romaji", seeded(1), new Map(), "nope")).toThrow();
  });

  it("throws for a pool with fewer than 4 entries", () => {
    expect(() => buildSession(KANA.slice(0, OPTION_COUNT - 1), "hiragana", "kana-to-romaji", seeded(1))).toThrow();
  });
});

describe("buildSession error weighting", () => {
  /** Mean occurrences per session of an errored vs an otherwise identical mastered character. */
  function meanOccurrences(group: string | null, pool: readonly KanaEntry[], errors: number, runs: number) {
    const errored = pool[0].romaji;
    const mastered = pool[1].romaji;
    const stats = new Map<string, CharStat>([
      [errored, { romaji: errored, answers: 5, errors }],
      [mastered, { romaji: mastered, answers: 5, errors: 0 }],
    ]);
    let erroredTotal = 0;
    let masteredTotal = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const counts = countByRomaji(buildSession(KANA, "hiragana", "kana-to-romaji", seeded(seed), stats, group));
      erroredTotal += counts.get(errored) ?? 0;
      masteredTotal += counts.get(mastered) ?? 0;
    }
    return { errored: erroredTotal / runs, mastered: masteredTotal / runs };
  }

  const groupPool = KANA.filter((e) => e.group === KANA_GROUPS[0].id);

  const cases = [
    { name: "group-sized pool", group: KANA_GROUPS[0].id, pool: groupPool, runs: 400 },
    { name: "whole alphabet", group: null, pool: KANA, runs: 2000 },
  ];

  for (const { name, group, pool, runs } of cases) {
    for (const errors of [1, 3, 5]) {
      it(`errored character (${String(errors)}/5) appears more often than a mastered one: ${name}`, () => {
        const mean = meanOccurrences(group, pool, errors, runs);
        expect(mean.errored).toBeGreaterThan(mean.mastered);
      });
    }
  }
});
