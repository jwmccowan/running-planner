// The app's default thresholds, based on common rules of thumb (not medical or coaching advice).
// UI text reads these values rather than repeating them, so they can later become per-plan or per-user settings.
export const config = {
  chronicWeeks: 4,
  acuteRangeLow: 0.8,
  acuteRangeHigh: 1.3,
  easyTargetPercent: 80,
  // A run is flagged when it's longer than the longest run in the previous weeks by more than these percentages,
  // and by more than longRunMinFlaggedKm, so small steps on short runs aren't flagged
  longRunLookbackWeeks: 6,
  longRunWarningPercent: 10,
  longRunAlertPercent: 15,
  longRunMinFlaggedKm: 1,
  // Generating a week: the suggested target is the bigger of the last two weeks plus this much
  generatedIncreasePercent: 7.5,
} as const;
