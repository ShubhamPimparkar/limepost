"use client";

import { useState } from "react";
import { Clock, Play, Pause, Sparkles } from "lucide-react";
import { type Category, topicColor } from "@/lib/categories";
import {
  DEFAULT_TOPIC_INTERVAL,
  TOPIC_INTERVAL_OPTIONS,
  currentTimestamp,
  isTopicDue,
  topicRemainingMinutes,
} from "@/lib/news/auto/schedule";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TopicStat = {
  lastDraftedAt: string | null;
  countToday: number;
};

type Props = {
  categories: readonly Category[];
  initialSelectedSlugs: string[];
  initialIntervals: Record<string, number>;
  topicStats: Record<string, TopicStat>;
};

const inputStyle =
  "border-border bg-background h-10 rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent";

export function TopicSchedule({
  categories,
  initialSelectedSlugs,
  initialIntervals,
  topicStats,
}: Props) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialSelectedSlugs));
  const [intervals, setIntervals] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const c of categories) {
      map[c.slug] = initialIntervals[c.slug] ?? DEFAULT_TOPIC_INTERVAL;
    }
    return map;
  });

  const toggleCategory = (slug: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) {
        next.delete(slug);
      } else {
        next.add(slug);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(categories.map((c) => c.slug)));
  };

  const clearAll = () => {
    setSelected(new Set());
  };

  const applyIntervalToAll = (hours: number) => {
    const next: Record<string, number> = {};
    for (const c of categories) {
      next[c.slug] = hours;
    }
    setIntervals(next);
  };

  const setCategoryInterval = (slug: string, hours: number) => {
    setIntervals((prev) => ({ ...prev, [slug]: hours }));
  };

  const nowMs = currentTimestamp();

  return (
    <fieldset className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <legend className="font-semibold">Topics & Run Frequency</legend>
          <p className="text-muted text-xs">
            Choose how often the automated desk drafts or publishes stories for each topic (e.g.
            every 1 or 2 hours). The scheduler runs every 30 minutes and writes stories for topics
            that are due.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={selectAll}
              className="text-muted hover:text-foreground underline underline-offset-2"
            >
              Select all
            </button>
            <span className="text-muted">·</span>
            <button
              type="button"
              onClick={clearAll}
              className="text-muted hover:text-foreground underline underline-offset-2"
            >
              Deselect all
            </button>
          </div>
        </div>
      </div>

      {/* Quick Interval Presets */}
      <div className="border-border/80 bg-surface-2/40 flex flex-wrap items-center gap-1.5 rounded-xl border p-2 text-xs">
        <span className="text-muted flex items-center gap-1 px-1 font-medium">
          <Sparkles className="text-accent-ink size-3.5" />
          Quick set all:
        </span>
        {[1, 2, 3, 4, 6, 8, 12].map((hrs) => (
          <button
            key={hrs}
            type="button"
            onClick={() => applyIntervalToAll(hrs)}
            className="border-border bg-background hover:bg-surface-2 rounded-lg border px-2.5 py-1 font-medium transition-colors"
          >
            {hrs}h
          </button>
        ))}
      </div>

      {/* Topic Grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        {categories.map((c) => {
          const isSelected = selected.has(c.slug);
          const currentInterval = intervals[c.slug] ?? DEFAULT_TOPIC_INTERVAL;
          const stat = topicStats[c.slug];
          const isDue = isTopicDue(stat?.lastDraftedAt, currentInterval, nowMs);
          const remainingMinutes = topicRemainingMinutes(
            stat?.lastDraftedAt,
            currentInterval,
            nowMs,
          );

          return (
            <div
              key={c.slug}
              className={cn(
                "flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-all",
                isSelected
                  ? "border-border bg-background/80 shadow-xs"
                  : "border-border/60 bg-surface/40 opacity-70",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    name="categories"
                    value={c.slug}
                    checked={isSelected}
                    onChange={() => toggleCategory(c.slug)}
                    className="accent-accent size-4 cursor-pointer rounded"
                  />
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: topicColor(c.slug) }}
                    aria-hidden
                  />
                  <span className="text-sm font-semibold">{c.name}</span>
                </label>

                {/* Interval dropdown */}
                <div className="flex items-center gap-1.5">
                  <select
                    name={`interval_${c.slug}`}
                    value={currentInterval}
                    onChange={(e) => setCategoryInterval(c.slug, Number(e.target.value))}
                    className={cn(inputStyle, "h-9 cursor-pointer py-1 text-xs font-medium")}
                  >
                    {TOPIC_INTERVAL_OPTIONS.map((opt) => (
                      <option key={opt.hours} value={opt.hours}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status footer for this topic */}
              <div className="border-border/50 flex items-center justify-between border-t pt-1 text-xs">
                <div>
                  {!isSelected ? (
                    <span className="text-muted flex items-center gap-1">
                      <Pause className="size-3" /> Paused
                    </span>
                  ) : isDue ? (
                    <span className="text-accent-ink flex items-center gap-1 font-medium">
                      <Play className="size-3" /> Due now
                    </span>
                  ) : (
                    <span className="text-muted flex items-center gap-1">
                      <Clock className="size-3" /> Next due in ~
                      {remainingMinutes < 60
                        ? `${remainingMinutes}m`
                        : `${Math.round(remainingMinutes / 60)}h`}
                    </span>
                  )}
                </div>

                <div className="text-muted text-[11px]">
                  {stat?.lastDraftedAt ? (
                    <span>Last: {formatRelative(stat.lastDraftedAt)}</span>
                  ) : (
                    <span>No stories today</span>
                  )}
                  {stat && stat.countToday > 0 ? (
                    <span className="text-foreground ml-1.5 font-medium">
                      ({stat.countToday} today)
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
