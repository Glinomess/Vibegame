/**
 * Text normalization service for Common Link questions
 * Handles case normalization, whitespace normalization, and synonym matching
 */

export interface NormalizationOptions {
  removePunctuation?: boolean;
  removeArticles?: boolean;
  normalizeWhitespace?: boolean;
  caseSensitive?: boolean;
}

const DEFAULT_OPTIONS: Required<NormalizationOptions> = {
  removePunctuation: true,
  removeArticles: true,
  normalizeWhitespace: true,
  caseSensitive: false,
};

/**
 * Normalizes a string for comparison purposes
 * @param str - The string to normalize
 * @param options - Normalization options
 * @returns Normalized string
 */
export function normalizeString(str: string, options: NormalizationOptions = {}): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let normalized = str;

  // Convert to lowercase if not case sensitive
  if (!opts.caseSensitive) {
    normalized = normalized.toLowerCase();
  }

  // Trim whitespace
  normalized = normalized.trim();

  // Normalize whitespace (replace multiple spaces with single space)
  if (opts.normalizeWhitespace) {
    normalized = normalized.replace(/\s+/g, ' ');
  }

  // Remove punctuation (supports Unicode)
  if (opts.removePunctuation) {
    normalized = normalized.replace(/[^\p{L}\p{N}\s]/gu, '');
  }

  // Remove common articles and conjunctions
  if (opts.removeArticles) {
    // Russian and English articles/conjunctions
    normalized = normalized.replace(/(^|\s)(а|the|и|and|или|or|в|in|на|on|с|with|от|from|для|for|по|by|о|about|об|about|про|about)(\s|$)/gi, ' ');
    // Clean up multiple spaces that might result from article removal
    normalized = normalized.replace(/\s+/g, ' ').trim();
  }

  // Final trim
  return normalized.trim();
}

/**
 * Checks if a user answer matches the correct answer or any of its synonyms
 * @param userAnswer - The user's submitted answer
 * @param correctAnswer - The correct answer
 * @param synonyms - Array of acceptable synonyms
 * @param options - Normalization options
 * @returns True if the answer matches
 */
export function isAnswerCorrect(
  userAnswer: string,
  correctAnswer: string,
  synonyms: string[] = [],
  options: NormalizationOptions = {}
): boolean {
  // Normalize all strings
  const normalizedUserAnswer = normalizeString(userAnswer, options);
  const normalizedCorrectAnswer = normalizeString(correctAnswer, options);
  const normalizedSynonyms = synonyms.map(synonym => normalizeString(synonym, options));

  // Check if answer is empty
  if (normalizedUserAnswer.length === 0) {
    return false;
  }

  // Check if answer matches correct answer or any synonym
  return normalizedUserAnswer === normalizedCorrectAnswer || 
         normalizedSynonyms.includes(normalizedUserAnswer);
}

/**
 * Finds the best matching synonym for a user answer
 * @param userAnswer - The user's submitted answer
 * @param synonyms - Array of possible synonyms
 * @param options - Normalization options
 * @returns The best matching synonym or null if no match found
 */
export function findBestMatch(
  userAnswer: string,
  synonyms: string[],
  options: NormalizationOptions = {}
): string | null {
  const normalizedUserAnswer = normalizeString(userAnswer, options);
  
  if (normalizedUserAnswer.length === 0) {
    return null;
  }

  // Find exact matches first
  for (const synonym of synonyms) {
    const normalizedSynonym = normalizeString(synonym, options);
    if (normalizedUserAnswer === normalizedSynonym) {
      return synonym;
    }
  }

  // Find partial matches (contains or is contained)
  for (const synonym of synonyms) {
    const normalizedSynonym = normalizeString(synonym, options);
    if (normalizedUserAnswer.includes(normalizedSynonym) || 
        normalizedSynonym.includes(normalizedUserAnswer)) {
      return synonym;
    }
  }

  return null;
}

/**
 * Calculates similarity score between two strings (0-1)
 * @param str1 - First string
 * @param str2 - Second string
 * @param options - Normalization options
 * @returns Similarity score between 0 and 1
 */
export function calculateSimilarity(
  str1: string,
  str2: string,
  options: NormalizationOptions = {}
): number {
  const normalized1 = normalizeString(str1, options);
  const normalized2 = normalizeString(str2, options);

  if (normalized1 === normalized2) {
    return 1.0;
  }

  if (normalized1.length === 0 || normalized2.length === 0) {
    return 0.0;
  }

  // Simple Levenshtein distance-based similarity
  const distance = levenshteinDistance(normalized1, normalized2);
  const maxLength = Math.max(normalized1.length, normalized2.length);
  
  return 1 - (distance / maxLength);
}

/**
 * Calculates Levenshtein distance between two strings
 * @param str1 - First string
 * @param str2 - Second string
 * @returns Edit distance
 */
function levenshteinDistance(str1: string, str2: string): number {
  const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

  for (let i = 0; i <= str1.length; i++) {
    matrix[0][i] = i;
  }

  for (let j = 0; j <= str2.length; j++) {
    matrix[j][0] = j;
  }

  for (let j = 1; j <= str2.length; j++) {
    for (let i = 1; i <= str1.length; i++) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1,     // deletion
        matrix[j - 1][i] + 1,     // insertion
        matrix[j - 1][i - 1] + indicator // substitution
      );
    }
  }

  return matrix[str2.length][str1.length];
}

/**
 * Common Russian and English synonyms for various categories
 */
export const COMMON_SYNONYMS = {
  // Colors
  colors: {
    'красный': ['red', 'алый', 'багровый', 'пурпурный'],
    'синий': ['blue', 'голубой', 'лазурный', 'небесный'],
    'зеленый': ['green', 'изумрудный', 'салатовый'],
    'желтый': ['yellow', 'золотой', 'лимонный'],
    'черный': ['black', 'темный', 'мрачный'],
    'белый': ['white', 'светлый', 'белоснежный'],
  },
  
  // Animals
  animals: {
    'собака': ['dog', 'пес', 'пёс', 'собачка'],
    'кошка': ['cat', 'кот', 'кошка', 'котенок'],
    'лошадь': ['horse', 'конь', 'скакун'],
    'корова': ['cow', 'бык', 'теленок'],
  },
  
  // Professions
  professions: {
    'врач': ['doctor', 'доктор', 'медик', 'лекарь'],
    'учитель': ['teacher', 'педагог', 'преподаватель'],
    'повар': ['cook', 'chef', 'кулинар'],
    'полицейский': ['police', 'cop', 'милиционер', 'страж порядка'],
  },
  
  // Emotions
  emotions: {
    'счастье': ['happiness', 'joy', 'радость', 'веселье'],
    'грусть': ['sadness', 'печаль', 'тоска'],
    'злость': ['anger', 'гнев', 'ярость'],
    'страх': ['fear', 'боязнь', 'ужас'],
  },
};

/**
 * Gets synonyms for a given word from common categories
 * @param word - The word to find synonyms for
 * @returns Array of synonyms
 */
export function getSynonymsForWord(word: string): string[] {
  const normalizedWord = normalizeString(word);
  const synonyms: string[] = [];

  for (const category of Object.values(COMMON_SYNONYMS)) {
    for (const [key, values] of Object.entries(category)) {
      if (normalizeString(key) === normalizedWord) {
        synonyms.push(...values);
      }
      // Also check if any of the values match
      for (const value of values) {
        if (normalizeString(value) === normalizedWord) {
          synonyms.push(key, ...values.filter(v => v !== value));
        }
      }
    }
  }

  return [...new Set(synonyms)]; // Remove duplicates
}
