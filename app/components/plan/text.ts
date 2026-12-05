// Small pieces of copy shared by the tabs

// "week 3", "weeks 3 and 4", "weeks 3, 4 and 5"
export function listWeeks(weeks: number[]): string {
  if (weeks.length === 0) return "";
  if (weeks.length === 1) return `week ${weeks[0]}`;
  return `weeks ${weeks.slice(0, -1).join(", ")} and ${weeks[weeks.length - 1]}`;
}

// "3 weeks", "1 week"
export function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}
