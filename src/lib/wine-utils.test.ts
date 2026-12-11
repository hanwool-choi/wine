import { describe, expect, it } from "vitest";
import { averageRating, formatCount, formatScore, guessType, mergeInsights, scoreFraction, snapRating, splitVintage } from "./wine-utils";
import type { Insights, Wine } from "./types";

describe("scoreFraction", () => {
  it("normalises 5-point scales", () => expect(scoreFraction({ rating: 4, scale: 5 })).toBe(0.8));
  it("stretches 100-point critic scores from 80", () => expect(scoreFraction({ rating: 95, scale: 100 })).toBe(0.75));
  it("returns null without a rating", () => expect(scoreFraction({ rating: null, scale: 5 })).toBeNull());
  it("clamps low critic scores to zero", () => expect(scoreFraction({ rating: 70, scale: 100 })).toBe(0));
});

describe("formatting", () => {
  it("formats scores", () => {
    expect(formatScore({ rating: 4.23, scale: 5 })).toBe("4.2 / 5");
    expect(formatScore({ rating: 93, scale: 100 })).toBe("93점");
  });
  it("formats counts in Korean units", () => {
    expect(formatCount(530)).toBe("530명");
    expect(formatCount(2000)).toBe("2천 명");
    expect(formatCount(25300)).toBe("2.5만 명");
    expect(formatCount(null)).toBeNull();
  });
});

describe("ratings", () => {
  it("snaps to half steps within 0..5", () => {
    expect(snapRating(3.74)).toBe(3.5);
    expect(snapRating(3.76)).toBe(4);
    expect(snapRating(7)).toBe(5);
    expect(snapRating(-1)).toBe(0);
  });
  it("averages only given ratings", () => {
    expect(averageRating({ ratings: { a: 4, b: 3 } })).toBe(3.5);
    expect(averageRating({ ratings: { a: 4.5 } })).toBe(4.5);
    expect(averageRating({ ratings: {} })).toBeNull();
  });
});

describe("splitVintage", () => {
  it("extracts a year", () => expect(splitVintage("Opus One 2018")).toEqual({ name: "Opus One", vintage: "2018" }));
  it("leaves names without years", () => expect(splitVintage("Cloudy Bay")).toEqual({ name: "Cloudy Bay" }));
});

describe("guessType", () => {
  it("detects styles", () => {
    expect(guessType("Veuve Clicquot Brut")).toBe("sparkling");
    expect(guessType("Cloudy Bay Sauvignon Blanc")).toBe("white");
    expect(guessType("Penfolds Shiraz")).toBe("red");
    expect(guessType("Whispering Angel Rosé")).toBe("rose");
    expect(guessType("Something")).toBe("other");
  });
});

describe("mergeInsights", () => {
  const base: Wine = { id: "1", name: "X", type: "other", ratings: {}, notes: {}, createdAt: 0, updatedAt: 0, region: "Mine" };
  const ins = {
    summary: "", type: "red", producer: "P", country: "France", region: "Theirs", grapes: ["Merlot"], abv: null, priceRange: null,
    imageUrl: "https://img", platforms: [], taste: { body: null, tannin: null, sweetness: null, acidity: null },
    flavors: [], reviews: [], pairing: [], sources: [],
  } satisfies Insights;
  it("fills blanks but keeps user-entered values", () => {
    const m = mergeInsights(base, ins);
    expect(m.region).toBe("Mine");
    expect(m.country).toBe("France");
    expect(m.type).toBe("red");
    expect(m.imageUrl).toBe("https://img");
    expect(m.insights).toBe(ins);
  });
});

describe("mergeInsights image priority", () => {
  const ins = { imageUrl: "https://bottle" } as Insights;
  const w: Wine = { id: "1", name: "X", type: "red", ratings: {}, notes: {}, createdAt: 0, updatedAt: 0 };
  it("replaces an encyclopedia estate photo with a bottle image", () => {
    expect(mergeInsights({ ...w, imageUrl: "https://estate", imageGuess: true }, { ...ins, grapes: [] }).imageUrl).toBe("https://bottle");
  });
  it("keeps an image the couple chose", () => {
    expect(mergeInsights({ ...w, imageUrl: "https://mine" }, { ...ins, grapes: [] }).imageUrl).toBe("https://mine");
  });
});
