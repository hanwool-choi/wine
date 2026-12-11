/** Common cup-note words, grouped the way tasting wheels group them, in everyday Korean. */
export const NOTE_GROUPS: { group: string; notes: string[] }[] = [
  { group: "붉은 과일", notes: ["체리", "딸기", "라즈베리", "크랜베리", "석류"] },
  { group: "검은 과일", notes: ["블랙베리", "블랙커런트", "자두", "블루베리", "건포도"] },
  { group: "흰 과일 · 시트러스", notes: ["사과", "배", "복숭아", "살구", "레몬", "자몽", "열대과일"] },
  { group: "꽃 · 허브", notes: ["장미", "제비꽃", "흰 꽃", "허브", "민트", "피망"] },
  { group: "오크 · 숙성", notes: ["바닐라", "오크", "토스트", "초콜릿", "커피", "버터", "견과류", "꿀"] },
  { group: "향신료 · 흙", notes: ["후추", "계피", "감초", "가죽", "담배", "흙", "버섯", "미네랄"] },
  { group: "느낌", notes: ["가벼움", "묵직함", "부드러움", "떫음", "상큼함", "달콤함", "드라이", "여운이 김"] },
];

export const PRESET_NOTES = new Set(NOTE_GROUPS.flatMap((g) => g.notes));

/** Trims, collapses spaces and drops duplicates while keeping the order picked. */
export function cleanTags(tags: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const t = raw.replace(/\s+/g, " ").trim().slice(0, 20);
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out.slice(0, 30);
}
