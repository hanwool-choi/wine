import { describe, expect, it } from "vitest";
import { hasTaste, tasteProfile } from "./recommend";
import { compareTaste, yearReport, yearsOf } from "./report";
import type { Wine } from "./types";

const w = (id: string, p: Partial<Wine>): Wine => ({ id, name: id, type: "red", ratings: {}, notes: {}, createdAt: 0, updatedAt: 0, ...p });

const wines = [
  w("a", { drankAt: "2026-03-02", country: "칠레", ratings: { a: 4.5, b: 4 }, tags: { a: ["체리"], b: ["체리", "오크"] } }),
  w("b", { drankAt: "2026-03-20", country: "칠레", ratings: { a: 2, b: 4.5 } }),
  w("c", { drankAt: "2025-12-24", country: "프랑스", type: "sparkling", ratings: { a: 5, b: 5 } }),
  w("d", { wish: true, country: "이탈리아" }),
];

describe("yearReport", () => {
  it("counts only tasted bottles in that year, by month", () => {
    const r = yearReport(wines, "2026");
    expect(r.count).toBe(2);
    expect(r.months[2]).toBe(2);
    expect(r.country).toEqual({ value: "칠레", count: 2 });
    expect(r.best?.wine.id).toBe("a");
  });
  it("lists years newest first, skipping the wish list", () => {
    expect(yearsOf(wines)).toEqual(["2026", "2025"]);
  });
});

describe("compareTaste", () => {
  it("finds wines you both loved and ones you split on", () => {
    const c = compareTaste(wines);
    expect(c.both).toBe(3);
    expect(c.loved.map((x) => x.id)).toEqual(["c", "a"]);
    expect(c.split.map((x) => x.id)).toEqual(["b"]);
    expect(c.b.notes[0]).toBe("체리");
    expect(c.a.favCountry).toBe("프랑스");
  });
});

describe("tasteProfile", () => {
  it("summarises liked and disliked bottles and common notes", () => {
    const t = tasteProfile(wines);
    expect(t.liked).toHaveLength(2);
    expect(t.disliked).toHaveLength(0);
    expect(t.notes[0]).toBe("체리");
    expect(hasTaste(t)).toBe(true);
    expect(hasTaste(tasteProfile([]))).toBe(false);
  });
});

describe("wishFromPick", () => {
  it("saves a pick as a to-drink bottle with where and why", async () => {
    const { wishFromPick } = await import("./recommend");
    const w = wishFromPick({ name: "Alpha Cabernet Sauvignon", producer: "Montes", price: "29,900원", why: "" }, "이마트", "고기와 함께");
    expect(w.wish).toBe(true);
    expect(w.wishNote).toBe("이마트 · 29,900원 · 고기와 함께");
    expect(w.drankAt).toBeUndefined();
  });
});
