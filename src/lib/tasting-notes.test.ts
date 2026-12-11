import { describe, expect, it } from "vitest";
import { cleanTags, NOTE_GROUPS, PRESET_NOTES } from "./tasting-notes";

describe("cleanTags", () => {
  it("trims, collapses spaces and removes duplicates in order", () => {
    expect(cleanTags([" 체리 ", "체리", "흰  꽃", "", "  "])).toEqual(["체리", "흰 꽃"]);
  });
  it("caps length of each tag", () => {
    expect(cleanTags(["가".repeat(40)])[0]).toHaveLength(20);
  });
});

describe("NOTE_GROUPS", () => {
  it("has no duplicate preset words", () => {
    const all = NOTE_GROUPS.flatMap((g) => g.notes);
    expect(PRESET_NOTES.size).toBe(all.length);
  });
});
