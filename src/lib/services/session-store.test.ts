import { describe, expect, it } from "vitest";
import { NOTE_LIMIT } from "../../components/hooks/useResultRowActions";
import { NOTE_MAX_LENGTH, noteSchema } from "./session-store";

describe("noteSchema", () => {
  it("accepts exactly 100 characters", () => {
    expect(noteSchema.safeParse("a".repeat(100)).success).toBe(true);
  });

  it("rejects 101 characters", () => {
    expect(noteSchema.safeParse("a".repeat(101)).success).toBe(false);
  });

  it("trims surrounding whitespace before counting", () => {
    const result = noteSchema.safeParse(`  ${"a".repeat(100)}  `);
    expect(result.success).toBe(true);
    expect(result.data).toBe("a".repeat(100));
  });

  it("turns a whitespace-only note into an empty one", () => {
    const result = noteSchema.safeParse("   \n\t ");
    expect(result.success).toBe(true);
    expect(result.data).toBe("");
  });

  it("rejects a non-string", () => {
    expect(noteSchema.safeParse(42).success).toBe(false);
    expect(noteSchema.safeParse(null).success).toBe(false);
    expect(noteSchema.safeParse(undefined).success).toBe(false);
  });
});

describe("note limit", () => {
  it("is the same in the client and the server (the database check says 100 too)", () => {
    expect(NOTE_LIMIT).toBe(NOTE_MAX_LENGTH);
    expect(NOTE_MAX_LENGTH).toBe(100);
  });
});
