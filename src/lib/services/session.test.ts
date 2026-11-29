import { describe, expect, it } from "vitest";
import { KANA } from "../kana";
import { buildSession } from "./session";

describe("buildSession", () => {
  it("builds a session from the kana table", () => {
    expect(buildSession(KANA, "hiragana", "kana-to-romaji").length).toBeGreaterThan(0);
  });
});
