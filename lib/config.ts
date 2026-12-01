// The app's default thresholds, based on common rules of thumb (not medical or coaching advice).
// UI text reads these values rather than repeating them, so they can later become per-plan or per-user settings.
export const config = {
  chronicWeeks: 4,
  acuteRangeLow: 0.8,
  acuteRangeHigh: 1.3,
  easyTargetPercent: 80,
  // A run is flagged when it's longer than the longest run in the previous weeks by more than these percentages
  longRunLookbackWeeks: 6,
  longRunWarningPercent: 10,
  longRunAlertPercent: 15,
  // Generating a week: the suggested target is chronic distance × this, and the workout's intense part is this % of the target
  generatedWeekMultiplier: 1.15,
  generatedIntensePercent: 10,
  // A generated long run grows by at most longRunWarningPercent over the previous longest, kept within these km
  generatedLongRunMinIncrease: 0.5,
  generatedLongRunMaxIncrease: 2,
} as const;
