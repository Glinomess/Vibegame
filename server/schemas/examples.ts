import { z } from 'zod';
import { 
  PackSchema, 
  QuestionSchema, 
  BlitzPayloadSchema, 
  GeoMapPayloadSchema, 
  OddOneOutPayloadSchema,
  MelodyPayloadSchema,
  ScenePayloadSchema,
  validatePack,
  validateQuestion,
  hasPlaceholderMedia,
  getMediaRequirements
} from './index';

/**
 * Example usage of the validation schemas
 * This file demonstrates how to use the Zod schemas for validation
 */

// Example 1: BLITZ Question
const blitzQuestionExample = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  type: "BLITZ" as const,
  locale: "ru" as const,
  category: "history",
  difficulty: 2,
  payload: {
    prompt: {
      ru: "В каком году произошла Октябрьская революция?",
      en: "In what year did the October Revolution occur?"
    },
    options: {
      ru: ["1917", "1918", "1916", "1919"],
      en: ["1917", "1918", "1916", "1919"]
    },
    answerIndex: 0,
    explanation: {
      ru: "Октябрьская революция произошла в 1917 году.",
      en: "The October Revolution occurred in 1917."
    },
    timeLimit: 15000
  },
  source: "history-textbook",
  tags: ["revolution", "russia", "1917"]
};

// Example 2: GEOMAP Question
const geoMapQuestionExample = {
  id: "550e8400-e29b-41d4-a716-446655440001",
  type: "GEOMAP" as const,
  locale: "en" as const,
  category: "geography",
  difficulty: 1,
  payload: {
    prompt: {
      en: "Where is the Eiffel Tower located?"
    },
    answer: {
      lat: 48.8584,
      lng: 2.2945
    },
    toleranceKm: 5,
    explanation: {
      en: "The Eiffel Tower is located in Paris, France."
    }
  },
  tags: ["landmarks", "france", "paris"]
};

// Example 3: ODD_ONE_OUT Question
const oddOneOutQuestionExample = {
  id: "550e8400-e29b-41d4-a716-446655440002",
  type: "ODD_ONE_OUT" as const,
  locale: "ru" as const,
  category: "animals",
  difficulty: 1,
  payload: {
    prompt: {
      ru: "Найдите лишнее слово:",
      en: "Find the odd one out:"
    },
    options: {
      ru: ["Собака", "Кошка", "Птица", "Морковь"],
      en: ["Dog", "Cat", "Bird", "Carrot"]
    },
    oddIndex: 3,
    explanation: {
      ru: "Морковь - это овощ, а остальные - животные.",
      en: "Carrot is a vegetable, while the others are animals."
    }
  },
  tags: ["animals", "vegetables", "classification"]
};

// Example 4: MELODY Question with placeholder
const melodyQuestionExample = {
  id: "550e8400-e29b-41d4-a716-446655440003",
  type: "MELODY" as const,
  locale: "en" as const,
  category: "music",
  difficulty: 2,
  payload: {
    prompt: {
      en: "What song is this melody from?"
    },
    clipId: "placeholder-melody-001", // This is a placeholder that needs replacement
    answer: {
      en: "Bohemian Rhapsody"
    },
    synonyms: {
      en: ["Queen - Bohemian Rhapsody", "Bohemian Rhapsody by Queen"]
    },
    explanation: {
      en: "This is the famous opening melody from Queen's Bohemian Rhapsody."
    },
    isPlaceholder: true,
    requiresReplacement: true
  },
  tags: ["music", "queen", "classic-rock"]
};

// Example 5: SCENE Question with placeholder
const sceneQuestionExample = {
  id: "550e8400-e29b-41d4-a716-446655440004",
  type: "SCENE" as const,
  locale: "en" as const,
  category: "movies",
  difficulty: 3,
  payload: {
    prompt: {
      en: "What movie is this scene from?"
    },
    stillId: "placeholder-scene-001", // This is a placeholder that needs replacement
    answer: {
      en: "The Matrix"
    },
    synonyms: {
      en: ["Matrix", "The Matrix (1999)"]
    },
    explanation: {
      en: "This is the famous 'bullet time' scene from The Matrix."
    },
    isPlaceholder: true,
    requiresReplacement: true
  },
  tags: ["movies", "matrix", "sci-fi", "action"]
};

// Example 6: Complete Pack
const packExample = {
  id: "550e8400-e29b-41d4-a716-446655440005",
  name: "Russian History Quiz",
  description: "A comprehensive quiz about Russian history",
  locale: "ru" as const,
  version: "1.0.0",
  author: "History Department",
  category: "history",
  tags: ["russia", "history", "revolution", "culture"],
  difficulty: 2,
  questions: [
    blitzQuestionExample,
    geoMapQuestionExample,
    oddOneOutQuestionExample
  ],
  config: {
    rounds: [
      { type: "BLITZ" as const, count: 5, order: 1 },
      { type: "GEOMAP" as const, count: 3, order: 2 },
      { type: "ODD_ONE_OUT" as const, count: 4, order: 3 }
    ],
    scoring: {
      baseScore: 10,
      timeBonus: true,
      difficultyMultiplier: true
    },
    timing: {
      blitzDuration: 15000,
      geomapDuration: 120000,
      oddOneOutDuration: 45000
    }
  },
  media: {
    required: [],
    optional: [],
    placeholders: ["placeholder-melody-001", "placeholder-scene-001"]
  },
  validation: {
    lastValidated: new Date(),
    isValid: true,
    errors: [],
    warnings: []
  },
  createdAt: new Date(),
  updatedAt: new Date()
};

/**
 * Validation examples
 */
export function demonstrateValidation() {
  console.log("=== Validation Examples ===\n");

  // Validate individual questions
  console.log("1. Validating BLITZ question:");
  const blitzResult = validateQuestion(blitzQuestionExample);
  console.log("Valid:", blitzResult.success);
  if (!blitzResult.success) {
    console.log("Errors:", blitzResult.error.issues);
  }

  console.log("\n2. Validating GEOMAP question:");
  const geoMapResult = validateQuestion(geoMapQuestionExample);
  console.log("Valid:", geoMapResult.success);
  if (!geoMapResult.success) {
    console.log("Errors:", geoMapResult.error.issues);
  }

  console.log("\n3. Validating MELODY question with placeholder:");
  const melodyResult = validateQuestion(melodyQuestionExample);
  console.log("Valid:", melodyResult.success);
  if (!melodyResult.success) {
    console.log("Errors:", melodyResult.error.issues);
  }

  // Check for placeholder media
  console.log("\n4. Checking for placeholder media:");
  console.log("Melody question has placeholder:", hasPlaceholderMedia(melodyQuestionExample as any));
  console.log("Scene question has placeholder:", hasPlaceholderMedia(sceneQuestionExample as any));
  console.log("Blitz question has placeholder:", hasPlaceholderMedia(blitzQuestionExample as any));

  // Get media requirements
  console.log("\n5. Getting media requirements:");
  console.log("Melody media requirements:", getMediaRequirements(melodyQuestionExample as any));
  console.log("Scene media requirements:", getMediaRequirements(sceneQuestionExample as any));
  console.log("Blitz media requirements:", getMediaRequirements(blitzQuestionExample as any));

  // Validate complete pack
  console.log("\n6. Validating complete pack:");
  const packResult = validatePack(packExample);
  console.log("Valid:", packResult.success);
  if (!packResult.success) {
    console.log("Errors:", packResult.error.issues);
  }

  return {
    blitzResult,
    geoMapResult,
    melodyResult,
    packResult
  };
}

/**
 * Example of creating a question programmatically
 */
export function createQuestionExample() {
  // Create a BLITZ question
  const newBlitzQuestion = {
    id: crypto.randomUUID(),
    type: "BLITZ" as const,
    locale: "en" as const,
    category: "science",
    difficulty: 1,
    payload: {
      prompt: {
        en: "What is the chemical symbol for water?"
      },
      options: {
        en: ["H2O", "CO2", "NaCl", "O2"]
      },
      answerIndex: 0,
      explanation: {
        en: "Water is composed of two hydrogen atoms and one oxygen atom, hence H2O."
      }
    },
    tags: ["chemistry", "water", "molecules"]
  };

  // Validate the new question
  const validation = validateQuestion(newBlitzQuestion);
  console.log("New question validation:", validation.success);
  
  return { question: newBlitzQuestion, validation };
}

/**
 * Example of handling validation errors
 */
export function handleValidationErrors() {
  // Create an invalid question (missing required fields)
  const invalidQuestion = {
    id: "invalid-id", // Not a valid UUID
    type: "BLITZ",
    locale: "ru",
    // Missing category and payload
  };

  const result = validateQuestion(invalidQuestion);
  
  if (!result.success) {
    console.log("Validation failed with errors:");
    result.error.issues.forEach((issue, index) => {
      console.log(`${index + 1}. Path: ${issue.path.join('.')}`);
      console.log(`   Message: ${issue.message}`);
      console.log(`   Code: ${issue.code || 'N/A'}\n`);
    });
  }
  
  return result;
}

// Export examples for use in other files
export {
  blitzQuestionExample,
  geoMapQuestionExample,
  oddOneOutQuestionExample,
  melodyQuestionExample,
  sceneQuestionExample,
  packExample
};
