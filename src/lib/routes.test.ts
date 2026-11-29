import { describe, expect, it } from "vitest";
import { isAuthOnlyPath, isProtectedPath } from "./routes";

// Keys only: the pages are never imported, so this stays a plain unit test.
const pageFiles = Object.keys(import.meta.glob("/src/pages/**/*.astro"));

/** `/src/pages/results/[id].astro` -> `/results/sample`, `/src/pages/index.astro` -> `/`. */
function urlOf(file: string): string {
  const url = file
    .replace("/src/pages", "")
    .replace(/\.astro$/, "")
    .replace(/\/index$/, "")
    .replace(/\[[^\]]+\]/g, "sample");
  return url === "" ? "/" : url;
}

const urls = pageFiles.map(urlOf);
// Pages that are public by design. Anything else under src/pages must be protected; add a page here only on purpose.
const isPublicByDesign = (url: string) => url === "/" || /^\/(api|auth|dev)(\/|$)/.test(url);
const appPages = urls.filter((url) => !isPublicByDesign(url));

describe("protected routes", () => {
  it("finds the known app pages, so an empty glob cannot pass", () => {
    expect(appPages).toEqual(
      expect.arrayContaining(["/dashboard", "/practice", "/mastery", "/hot-5", "/results", "/results/sample"]),
    );
    expect(urls).toContain("/");
    expect(appPages.length).toBeGreaterThanOrEqual(6);
  });

  it("protects every app page on disk", () => {
    for (const url of appPages) expect(isProtectedPath(url), url).toBe(true);
  });

  it("leaves the landing page and confirm-email reachable", () => {
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/auth/confirm-email")).toBe(false);
  });

  it("matches on a path boundary, not a string prefix", () => {
    expect(isProtectedPath("/practicex")).toBe(false);
    expect(isProtectedPath("/results/abc")).toBe(true);
  });
});

describe("auth-only routes", () => {
  it("covers signin and signup, ignoring trailing slashes", () => {
    expect(isAuthOnlyPath("/auth/signin")).toBe(true);
    expect(isAuthOnlyPath("/auth/signin/")).toBe(true);
    expect(isAuthOnlyPath("/auth/signup")).toBe(true);
  });

  it("does not cover confirm-email or the auth API", () => {
    expect(isAuthOnlyPath("/auth/confirm-email")).toBe(false);
    expect(isAuthOnlyPath("/api/auth/signin")).toBe(false);
  });
});
