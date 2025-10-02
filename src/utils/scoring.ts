export interface BlitzArgs {
  correct: boolean;
  timeLeftMs: number;
  maxMs: number;
}

export interface FactMythArgs {
  correct: boolean;
  explained: boolean;
}

export interface TimelineArgs {
  positionsRight: number;
  fullCorrect: boolean;
}

export interface OddOneOutArgs {
  correct: boolean;
  goodReason: boolean;
}

export interface CommonLinkArgs {
  correct: boolean;
  usedHint: boolean;
}

export interface GeoMapArgs {
  distanceKm: number;
}

export interface FinalArgs {
  correct: boolean;
  wager: number;
}

export interface MelodyArgs {
  correct: boolean;
  earlyBonus: number;
}

export interface SceneArgs {
  correct: boolean;
  speedBonus: number;
  wrongPenalty: number;
}

export const scoring = {
  BLITZ({ correct, timeLeftMs, maxMs }: BlitzArgs): number {
    if (!correct) return 0;
    const normalized = maxMs > 0 ? Math.min(1, Math.max(0, timeLeftMs / maxMs)) : 0;
    return 10 + Math.round(5 * normalized);
  },
  FACT_MYTH({ correct, explained }: FactMythArgs): number {
    if (!correct) return 0;
    return 10 + (explained ? 5 : 0);
  },
  TIMELINE({ positionsRight, fullCorrect }: TimelineArgs): number {
    const positionScore = Math.max(0, positionsRight) * 5;
    return positionScore + (fullCorrect ? 10 : 0);
  },
  ODD_ONE_OUT({ correct, goodReason }: OddOneOutArgs): number {
    if (!correct) return 0;
    return 10 + (goodReason ? 5 : 0);
  },
  COMMON_LINK({ correct, usedHint }: CommonLinkArgs): number {
    if (!correct) return usedHint ? -5 : 0;
    return 15 + (usedHint ? -5 : 0);
  },
  GEOMAP({ distanceKm }: GeoMapArgs): number {
    if (distanceKm <= 5) return 15;
    if (distanceKm <= 25) return 12;
    if (distanceKm <= 100) return 9;
    if (distanceKm <= 300) return 6;
    if (distanceKm <= 1000) return 3;
    return 0;
  },
  FINAL({ correct, wager }: FinalArgs): number {
    return correct ? wager : -wager;
  },
  MELODY({ correct, earlyBonus }: MelodyArgs): number {
    if (!correct) return earlyBonus; // Return earlyBonus even for incorrect answers
    return 10 + clampBonus(earlyBonus, 0, 5);
  },
  SCENE({ correct, speedBonus, wrongPenalty }: SceneArgs): number {
    if (correct) {
      return 10 + speedBonus; // Don't clamp speedBonus for correct answers
    }
    return -wrongPenalty; // Don't clamp wrongPenalty for incorrect answers
  },
};

function clampBonus(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}
