/**
 * Splits time-series points into contiguous year segments so charts explicitly break
 * across missing years instead of drawing misleading bridges or zero values (H-4).
 */

export type TimedPoint = {
  year: number;
  value: number;
  isForecast?: boolean;
};

export type SegmentedSeries = {
  segments: TimedPoint[][];
  missingYears: number[];
  hasGaps: boolean;
};

export function splitSeriesByYearGaps(points: TimedPoint[]): SegmentedSeries {
  const valid = points
    .filter((p) => Number.isFinite(p.year) && Number.isFinite(p.value))
    .sort((a, b) => a.year - b.year);

  if (valid.length === 0) {
    return { segments: [], missingYears: [], hasGaps: false };
  }

  const segments: TimedPoint[][] = [];
  const missingYears: number[] = [];
  let current: TimedPoint[] = [valid[0]];

  for (let i = 1; i < valid.length; i++) {
    const prev = valid[i - 1];
    const curr = valid[i];
    if (curr.year === prev.year) {
      current[current.length - 1] = curr;
      continue;
    }
    const diff = curr.year - prev.year;
    if (diff > 1) {
      for (let y = prev.year + 1; y < curr.year; y++) {
        missingYears.push(y);
      }
      segments.push(current);
      current = [curr];
    } else {
      current.push(curr);
    }
  }
  if (current.length > 0) {
    segments.push(current);
  }

  return {
    segments,
    missingYears,
    hasGaps: missingYears.length > 0,
  };
}
