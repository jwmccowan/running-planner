// Scrolls a week's row (or card) to just below the sticky header and weekday row
export const scrollToWeek = (weekStart: string | undefined) => {
  if (!weekStart) return;
  const target = [...document.querySelectorAll(`[data-week-start="${weekStart}"], [data-mobile-week="${weekStart}"]`)].find(
    (el) => el.getClientRects().length > 0
  );
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const header = document.querySelector("[data-plan-header]")?.parentElement;
  const weekdays = document.querySelector("[data-weekdays]");
  const covered = [header, weekdays]
    .filter((el): el is Element => !!el && el.getClientRects().length > 0 && getComputedStyle(el).position === "sticky")
    .reduce((sum, el) => sum + (el as HTMLElement).offsetHeight, 0);
  // Already in view (e.g. the first weeks, under the chart): leave the page where it is
  if (rect.top >= covered && rect.bottom <= window.innerHeight) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: rect.top + window.scrollY - covered - 8, behavior: reduceMotion ? "auto" : "smooth" });
};
