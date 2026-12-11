"use client";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { compareTaste, yearReport, yearsOf } from "@/lib/report";
import { useSettings } from "@/lib/settings";
import type { Person, Wine } from "@/lib/types";
import { WINE_TYPES } from "@/lib/types";
import { BottleImage } from "./bottle-image";
import { CountUp } from "./count-up";
import { Card, CardTitle } from "./ui";

const typeLabel = (t: string | null | undefined) => WINE_TYPES.find((x) => x.id === t)?.label ?? t ?? "-";

export function ReportView({ wines, onOpen }: { wines: Wine[]; onOpen: (id: string) => void }) {
  const years = useMemo(() => yearsOf(wines), [wines]);
  const [year, setYear] = useState(() => years[0] ?? String(new Date().getFullYear()));

  if (years.length === 0) {
    return (
      <Card className="px-6 py-10 text-center">
        <h2 className="text-[20px] font-bold tracking-[-0.02em]">아직 리포트가 비어 있어요</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-g600">와인을 기록하고 별점을 매기면 한 해 기록과 두 사람의 취향을 정리해 드려요.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <YearCard wines={wines} year={year} years={years} onYear={setYear} onOpen={onOpen} />
      <TasteCard wines={wines} onOpen={onOpen} />
    </div>
  );
}

function YearCard({ wines, year, years, onYear, onOpen }: { wines: Wine[]; year: string; years: string[]; onYear: (y: string) => void; onOpen: (id: string) => void }) {
  const r = useMemo(() => yearReport(wines, year), [wines, year]);
  return (
    <Card className="overflow-hidden">
      <div className="bg-accent px-5 pt-5 pb-6 text-white">
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-semibold opacity-85">{year}년 우리의 와인</p>
          {years.length > 1 && (
            <select
              value={year}
              onChange={(e) => onYear(e.target.value)}
              aria-label="연도"
              className="rounded-full bg-white/15 px-3 py-1 text-[14px] font-semibold text-white outline-none"
            >
              {years.map((y) => (
                <option key={y} value={y} className="text-g900">
                  {y}년
                </option>
              ))}
            </select>
          )}
        </div>
        <p className="mt-3 text-[40px] leading-none font-bold tracking-tight">
          <CountUp value={r.count} />
          <span className="ml-1 text-[22px]">병</span>
        </p>
        <p className="mt-2 text-[15px] opacity-85">
          함께 마셨어요{r.avg != null && <> · 평균 별점 {r.avg.toFixed(1)}</>}
        </p>
      </div>

      <MonthBars months={r.months} />

      <dl className="grid grid-cols-2 border-t border-g200">
        <div className="border-r border-g200 px-5 py-4">
          <dt className="text-[13px] text-g500">가장 많이 마신 나라</dt>
          <dd className="mt-1 text-[17px] font-bold text-g900">{r.country ? `${r.country.value} ${r.country.count}병` : "-"}</dd>
        </div>
        <div className="px-5 py-4">
          <dt className="text-[13px] text-g500">가장 많이 마신 종류</dt>
          <dd className="mt-1 text-[17px] font-bold text-g900">{r.type ? `${typeLabel(r.type.value)} ${r.type.count}병` : "-"}</dd>
        </div>
      </dl>

      {r.best && (
        <button type="button" onClick={() => onOpen(r.best!.wine.id)} className="press-row flex w-full items-center gap-4 border-t border-g200 px-5 py-4 text-left">
          <BottleImage src={r.best.wine.photo ?? r.best.wine.imageUrl} type={r.best.wine.type} alt="" className="h-[60px] w-[46px] shrink-0 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-g500">올해의 와인</span>
            <span className="mt-0.5 block truncate text-[16px] font-semibold text-g900">{r.best.wine.name}</span>
          </span>
          <span className="num text-[20px] font-bold text-wine">{r.best.avg.toFixed(1)}</span>
        </button>
      )}
    </Card>
  );
}

/** Bottles per month: one series, so one hue, no legend; tap a bar for its value. */
function MonthBars({ months }: { months: number[] }) {
  const max = Math.max(1, ...months);
  const peak = months.indexOf(Math.max(...months));
  const [active, setActive] = useState<number | null>(null);
  const shown = active ?? (months[peak] > 0 ? peak : null);
  return (
    <figure className="px-5 pt-5 pb-4">
      <figcaption className="flex items-baseline justify-between text-[14px]">
        <span className="font-semibold text-g800">달별로 마신 병</span>
        <span className="num text-g600">{shown != null ? `${shown + 1}월 · ${months[shown]}병` : ""}</span>
      </figcaption>
      <div className="mt-3 flex h-28 items-end gap-[2px] border-b border-g200" onPointerLeave={() => setActive(null)}>
        {months.map((n, m) => (
          <button
            key={m}
            type="button"
            aria-label={`${m + 1}월 ${n}병`}
            onPointerEnter={() => setActive(m)}
            onFocus={() => setActive(m)}
            onClick={() => setActive(m)}
            className="flex h-full flex-1 items-end justify-center"
          >
            <motion.span
              className={`block w-full max-w-[18px] rounded-t-[4px] ${m === shown ? "bg-accent" : "bg-accent/55"}`}
              initial={{ height: 0 }}
              animate={{ height: n ? `${(n / max) * 100}%` : 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 24, delay: m * 0.03 }}
            />
          </button>
        ))}
      </div>
      <div className="num mt-1.5 flex text-[11px] text-g500" aria-hidden>
        {months.map((_, m) => (
          <span key={m} className="flex-1 text-center">
            {m % 3 === 0 ? `${m + 1}월` : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>달별로 마신 병</caption>
        <tbody>
          {months.map((n, m) => (
            <tr key={m}>
              <th scope="row">{m + 1}월</th>
              <td>{n}병</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function TasteCard({ wines, onOpen }: { wines: Wine[]; onOpen: (id: string) => void }) {
  const { names } = useSettings();
  const c = useMemo(() => compareTaste(wines), [wines]);
  return (
    <Card className="overflow-hidden pb-2">
      <CardTitle>둘의 취향</CardTitle>
      <p className="px-5 text-[14px] text-g500">둘 다 별점을 매긴 와인 {c.both}병 기준</p>
      <div className="mt-4 grid grid-cols-2">
        {(["a", "b"] as Person[]).map((who, i) => {
          const p = c[who];
          return (
            <div key={who} className={`px-5 pb-4 ${i ? "border-l border-g200" : ""}`}>
              <p className="text-[15px] font-semibold text-g700">{names[who]}</p>
              <p className="num mt-1 text-[28px] leading-none font-bold text-wine">{p.avg != null ? p.avg.toFixed(1) : "-"}</p>
              <p className="mt-1 text-[13px] text-g500">평균 별점 · {p.rated}병</p>
              <dl className="mt-3 space-y-1.5 text-[14px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-g500">최애 종류</dt>
                  <dd className="font-semibold text-g800">{typeLabel(p.favType)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-g500">최애 나라</dt>
                  <dd className="truncate font-semibold text-g800">{p.favCountry ?? "-"}</dd>
                </div>
              </dl>
              {p.notes.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {p.notes.map((t) => (
                    <span key={t} className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <WineGroup title="둘 다 좋아한 와인" empty="둘 다 4점 이상 준 와인이 아직 없어요" wines={c.loved} onOpen={onOpen} names={names} />
      <WineGroup title="취향이 갈린 와인" empty="별점 차이가 1.5점 넘게 난 와인이 없어요" wines={c.split} onOpen={onOpen} names={names} />
    </Card>
  );
}

function WineGroup({ title, empty, wines, onOpen, names }: { title: string; empty: string; wines: Wine[]; onOpen: (id: string) => void; names: Record<Person, string> }) {
  return (
    <section className="border-t border-g200 pt-4">
      <h3 className="px-5 text-[15px] font-semibold text-g800">{title}</h3>
      {wines.length === 0 ? (
        <p className="px-5 pt-1 pb-4 text-[14px] text-g500">{empty}</p>
      ) : (
        <ul className="pt-1 pb-2">
          {wines.map((w) => (
            <li key={w.id}>
              <button type="button" onClick={() => onOpen(w.id)} className="press-row flex w-full items-center gap-3 px-5 py-2.5 text-left">
                <BottleImage src={w.photo ?? w.imageUrl} type={w.type} alt="" className="h-11 w-[34px] shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-g900">{w.name}</span>
                <span className="num shrink-0 text-[14px] text-g600">
                  {names.a} <b className="text-g900">{w.ratings.a?.toFixed(1)}</b> · {names.b} <b className="text-g900">{w.ratings.b?.toFixed(1)}</b>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

