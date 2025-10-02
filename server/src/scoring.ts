import { isAnswerCorrect } from './services/normalize.js';
import { processFinalSubmission } from './services/finalScoring.js';

const BLITZ_BASE = 10;
const SPEED_BONUS_MAX = 5;
const FACT_MYTH_BONUS = 5;
const TIMELINE_PER_ITEM = 5;
const TIMELINE_PERFECT_BONUS = 10;
const ODD_ONE_OUT_BASE = 10;
const ODD_ONE_OUT_EXPLANATION_BONUS = 5;
const COMMON_LINK_BASE = 15;
const COMMON_LINK_HINT_PENALTY = 5;
const MEDIA_BASE = 10;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const speedBonus = (elapsedMs: number, totalMs: number) => {
  if (totalMs <= 0) return 0;
  const ratio = clamp(1 - elapsedMs / totalMs, 0, 1);
  return Math.round(ratio * SPEED_BONUS_MAX);
};

type MaybeRecord = Record<string, unknown> | null | undefined;

const toStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item));
};

const coerceNumber = (value: unknown, fallback = 0) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const coerceBoolean = (value: unknown): boolean | null => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const lower = value.toLowerCase();
    if (['true', 'fact', 'yes', '1'].includes(lower)) return true;
    if (['false', 'myth', 'no', '0'].includes(lower)) return false;
  }
  return null;
};

export type ScoreAnswerResult = {
  correct: boolean;
  scoreDelta: number;
};

export type SubmissionPayload = Record<string, unknown>;

export function scoreAnswer(
  roundType: string,
  roundPayload: MaybeRecord,
  submission: SubmissionPayload,
  meta?: { elapsedMs?: number; totalMs?: number }
): ScoreAnswerResult {
  const totalMs = meta?.totalMs ?? coerceNumber((roundPayload as any)?.durationMs ?? 0, 0);
  const elapsedMs = meta?.elapsedMs ?? 0;

  switch (roundType) {
    case 'BLITZ': {
      const payload = roundPayload ?? {};
      const options = toStringArray((payload as any).options ?? (payload as any).choices ?? []);
      const answerIndex = clamp(
        coerceNumber((payload as any).answerIndex ?? (payload as any).a ?? 0, 0),
        0,
        Math.max(options.length - 1, 0),
      );
      const submittedIndex = (() => {
        if (typeof submission.optionIndex === 'number') return submission.optionIndex;
        if (typeof (submission as any).answerIndex === 'number') return (submission as any).answerIndex;
        const text = submission.option ?? submission.answer;
        if (typeof text === 'string') {
          const lowered = text.toLowerCase();
          const matchIndex = options.findIndex((option) => option.toLowerCase() === lowered);
          return matchIndex;
        }
        return -1;
      })();
      const correct = submittedIndex === answerIndex;
      return { correct, scoreDelta: correct ? BLITZ_BASE + speedBonus(elapsedMs, totalMs) : 0 };
    }
    case 'FACT_MYTH': {
      const payload = roundPayload ?? {};
      const isFact = coerceBoolean((payload as any).isFact ?? (payload as any).answer ?? (payload as any).correct) ?? true;
      const choice = coerceBoolean(submission.value ?? submission.choice ?? submission.answer ?? submission.option);
      const correct = choice !== null && choice === isFact;
      const explained = Boolean((submission as any).explained ?? (submission as any).explanation);
      const bonus = explained ? FACT_MYTH_BONUS : 0;
      return { correct, scoreDelta: correct ? BLITZ_BASE + bonus : 0 };
    }
    case 'TIMELINE': {
      const payload = (roundPayload as any) ?? {};
      const items: Array<{ id: string; year: number }> = Array.isArray(payload.items)
        ? payload.items.map((item: any) => ({ id: String(item.id ?? ''), year: coerceNumber(item.year, Number.MAX_SAFE_INTEGER) }))
        : [];
      const submittedOrder: string[] = Array.isArray(submission.order) ? submission.order.map((id) => String(id)) : [];
      const sortedIds = [...items].sort((a, b) => a.year - b.year).map((item) => item.id);
      let correctPositions = 0;
      for (let i = 0; i < Math.min(sortedIds.length, submittedOrder.length); i += 1) {
        if (submittedOrder[i] === sortedIds[i]) {
          correctPositions += 1;
        }
      }
      const perfect = sortedIds.length > 0 && correctPositions === sortedIds.length;
      const base = correctPositions * TIMELINE_PER_ITEM;
      return {
        correct: correctPositions > 0,
        scoreDelta: base + (perfect ? TIMELINE_PERFECT_BONUS : 0),
      };
    }
    case 'ODD_ONE_OUT': {
      const payload = roundPayload ?? {};
      const options = Array.isArray((payload as any).options) ? (payload as any).options : [];
      const correctIndexes = options
        .map((option: any, index: number) => option.isCorrect === true ? index : -1)
        .filter(index => index !== -1);
      
      // Handle null/undefined submission gracefully
      if (!submission) {
        return { correct: false, scoreDelta: 0 };
      }
      
      const submittedIndex = coerceNumber((submission as any).selectedOption ?? -1, -1);
      const correct = correctIndexes.includes(submittedIndex) && correctIndexes.length > 0;
      
      // Get custom scoring configuration or use defaults
      const scoring = (payload as any).scoring ?? {};
      const baseScore = coerceNumber(scoring.baseScore, ODD_ONE_OUT_BASE);
      const timeBonusEnabled = Boolean(scoring.timeBonus ?? false); // Default to false for backward compatibility
      const timeBonusMultiplier = coerceNumber(scoring.timeBonusMultiplier, 1);
      const penalty = coerceNumber(scoring.penalty, 0);
      
      let scoreDelta = 0;
      
      if (correct) {
        scoreDelta = baseScore; // Use custom base score or default
        
        // Apply time bonus if enabled
        if (timeBonusEnabled && totalMs > 0) {
          const timeBonus = speedBonus(elapsedMs, totalMs) * timeBonusMultiplier;
          scoreDelta += timeBonus;
        }
        
        // Check for explanation bonus
        const explanation = (submission as any).explanation;
        const explained = (submission as any).explained;
        const hasExplanation = Boolean(
          (explanation && explanation.trim()) || 
          explained === true
        );
        if (hasExplanation) {
          scoreDelta += ODD_ONE_OUT_EXPLANATION_BONUS; // +5 for explanation
        }
      } else if (penalty > 0) {
        scoreDelta = -penalty; // Apply penalty for incorrect answers
      }
      
      return { correct, scoreDelta };
    }
    case 'COMMON_LINK': {
      const payload = roundPayload ?? {};
      const correctAnswer = String((payload as any).answer ?? '');
      const synonyms = toStringArray((payload as any).synonyms ?? []);
      const userAnswer = String(submission.answer ?? submission.text ?? '');
      const usedHint = Boolean((submission as any).usedHint);
      
      // Use the normalization service for consistent text processing
      const isCorrect = isAnswerCorrect(userAnswer, correctAnswer, synonyms);
      
      return { 
        correct: isCorrect, 
        scoreDelta: isCorrect ? COMMON_LINK_BASE - (usedHint ? COMMON_LINK_HINT_PENALTY : 0) : 0 
      };
    }
    case 'GEOMAP': {
      const distanceKm = coerceNumber((submission as any).distanceKm, Number.POSITIVE_INFINITY);
      let score = 0;
      // Handle invalid distances (negative or infinite) as very far
      if (distanceKm < 0 || !Number.isFinite(distanceKm)) {
        return { correct: false, scoreDelta: 0 };
      }
      if (distanceKm <= 5) score = 15;
      else if (distanceKm <= 25) score = 12;
      else if (distanceKm <= 100) score = 9;
      else if (distanceKm <= 300) score = 6;
      else if (distanceKm <= 1000) score = 3;
      return { correct: score > 0, scoreDelta: score };
    }
    case 'FINAL': {
      const payload = roundPayload ?? {};
      const questionType = String((payload as any).questionType ?? 'blitz');
      
      // Use the dedicated final scoring service for better validation and error handling
      // Note: teamScore should be passed from the calling context, but we'll use a fallback
      const teamScore = 1000; // This should be passed from the calling context
      
      try {
        const result = processFinalSubmission(
          submission,
          questionType,
          payload,
          teamScore,
          0.1, // 10% minimum
          0.5  // 50% maximum
        );
        
        if (result.success && result.result) {
          return { 
            correct: result.result.correct, 
            scoreDelta: result.result.scoreDelta 
          };
        } else {
          // Fallback to original logic if new service fails
          const wager = Math.max(0, Math.round(coerceNumber((submission as any).wager, 0)));
          let correct = false;
          
          if (submission.phase === 'bet') {
            return { correct: true, scoreDelta: 0 };
          }
          
          if (submission.phase === 'answer') {
            if (questionType === 'blitz') {
              const options = toStringArray((payload as any).options ?? []);
              const answerIndex = clamp(
                coerceNumber((payload as any).answerIndex ?? 0, 0),
                0,
                Math.max(options.length - 1, 0),
              );
              const submittedIndex = coerceNumber((submission as any).optionIndex ?? -1, -1);
              correct = submittedIndex === answerIndex;
            } else if (questionType === 'factmyth') {
              const isFact = coerceBoolean((payload as any).isFact ?? true) ?? true;
              const choice = coerceBoolean(submission.value ?? submission.choice);
              correct = choice !== null && choice === isFact;
            } else if (questionType === 'text') {
              const correctAnswer = String((payload as any).answer ?? '');
              const synonyms = toStringArray((payload as any).synonyms ?? []);
              const userAnswer = String(submission.answer ?? submission.text ?? '');
              
              correct = isAnswerCorrect(userAnswer, correctAnswer, synonyms);
            }
          }
          
          return { correct, scoreDelta: correct ? wager : -wager };
        }
      } catch (error) {
        // Fallback to original logic on any error
        const wager = Math.max(0, Math.round(coerceNumber((submission as any).wager, 0)));
        return { correct: false, scoreDelta: -wager };
      }
    }
    case 'MELODY':
    case 'SCENE': {
      const correct = coerceBoolean(submission.correct) === true;
      return { correct, scoreDelta: correct ? MEDIA_BASE + speedBonus(elapsedMs, totalMs) : 0 };
    }
    default:
      return { correct: false, scoreDelta: 0 };
  }
}
