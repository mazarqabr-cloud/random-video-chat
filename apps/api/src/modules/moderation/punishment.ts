export interface LadderStep {
  punishment: 'suspension' | 'ban';
  hours?: number;
}

export const DEFAULT_LADDER: LadderStep[] = [
  { punishment: 'suspension', hours: 24 },
  { punishment: 'suspension', hours: 48 },
  { punishment: 'suspension', hours: 720 },
  { punishment: 'ban' },
];

/**
 * Selects the step for the nth confirmed violation (1-based). Past the end of
 * the ladder the final step repeats. Defaults are recovered as proposed, not
 * user-approved, and are editable in app settings.
 */
export function stepFor(sequenceNumber: number, ladder: LadderStep[] = DEFAULT_LADDER): LadderStep {
  if (sequenceNumber < 1) throw new Error('sequenceNumber must be >= 1');
  const steps = ladder.length > 0 ? ladder : DEFAULT_LADDER;
  return steps[Math.min(sequenceNumber, steps.length) - 1];
}
