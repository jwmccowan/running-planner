// A point on the long run line: where it is, and whether its week is still to come. null for a week with no runs
export type LongRunPoint = { x: number; y: number; future: boolean } | null;

export type LongRunSegment = { points: string; future: boolean };

// The long run line in pieces: a week with no runs breaks it, and it turns grey where the weeks to come begin,
// joined to the last point run so the line doesn't jump
export const longRunSegments = (points: LongRunPoint[]): LongRunSegment[] => {
  const segments: { points: string[]; future: boolean }[] = [];
  for (const point of points) {
    if (point === null) {
      segments.push({ points: [], future: false });
      continue;
    }
    const at = `${point.x},${point.y}`;
    const last = segments[segments.length - 1];
    if (!last || last.points.length === 0 || last.future !== point.future) {
      const joined = last && last.points.length > 0 ? [last.points[last.points.length - 1], at] : [at];
      segments.push({ points: joined, future: point.future });
    } else {
      last.points.push(at);
    }
  }
  return segments.filter((s) => s.points.length > 1).map((s) => ({ points: s.points.join(" "), future: s.future }));
};
