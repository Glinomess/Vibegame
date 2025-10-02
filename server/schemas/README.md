# Validation Schemas

This directory contains Zod validation schemas for the Erudit Battle question and pack system.

## Overview

The validation system is built using [Zod](https://zod.dev/) and provides comprehensive type-safe validation for:

- **Pack Schema** (`pack.schema.ts`) - Root validation for question packs
- **Question Schema** (`question.schema.ts`) - Base and type-specific question validation
- **Examples** (`examples.ts`) - Usage examples and validation demonstrations

## Quick Start

```typescript
import { validatePack, validateQuestion, Pack, Question } from './schemas';

// Validate a question
const questionResult = validateQuestion(questionData);
if (questionResult.success) {
  const question: Question = questionResult.data;
  // Use the validated question
}

// Validate a pack
const packResult = validatePack(packData);
if (packResult.success) {
  const pack: Pack = packResult.data;
  // Use the validated pack
}
```

## Question Types

The system supports 9 question types, each with specific payload schemas:

### 1. BLITZ
Multiple choice questions with time pressure.

```typescript
const blitzPayload = {
  prompt: { ru: "Вопрос?", en: "Question?" },
  options: { ru: ["A", "B", "C", "D"], en: ["A", "B", "C", "D"] },
  answerIndex: 0,
  explanation: { ru: "Объяснение", en: "Explanation" },
  timeLimit: 15000
};
```

### 2. FACT_MYTH
True/false questions about factual statements.

```typescript
const factMythPayload = {
  statement: { ru: "Утверждение", en: "Statement" },
  isFact: true,
  explanation: { ru: "Объяснение", en: "Explanation" }
};
```

### 3. TIMELINE
Questions about chronological ordering.

```typescript
const timelinePayload = {
  items: [
    { label: { ru: "Событие 1", en: "Event 1" }, year: 1917 },
    { label: { ru: "Событие 2", en: "Event 2" }, year: 1945 }
  ]
};
```

### 4. ODD_ONE_OUT
Find the item that doesn't belong.

```typescript
const oddOneOutPayload = {
  options: { ru: ["A", "B", "C", "D"], en: ["A", "B", "C", "D"] },
  oddIndex: 2,
  explanation: { ru: "Объяснение", en: "Explanation" }
};
```

### 5. COMMON_LINK
Find what connects the given items.

```typescript
const commonLinkPayload = {
  options: { ru: ["A", "B", "C"], en: ["A", "B", "C"] },
  answer: { ru: "Связь", en: "Link" },
  synonyms: { ru: ["Синоним"], en: ["Synonym"] }
};
```

### 6. GEOMAP
Questions about geographical locations.

```typescript
const geoMapPayload = {
  prompt: { en: "Where is this located?" },
  answer: { lat: 48.8584, lng: 2.2945 },
  toleranceKm: 5
};
```

### 7. FINAL
Final round questions with betting mechanics.

```typescript
const finalPayload = {
  questionType: "blitz",
  prompt: { ru: "Финальный вопрос", en: "Final question" },
  options: { ru: ["A", "B"], en: ["A", "B"] },
  answerIndex: 0,
  betting: { minPercentage: 0.1, maxPercentage: 0.5 }
};
```

### 8. MELODY
Questions about music/melody recognition.

```typescript
const melodyPayload = {
  prompt: { en: "What song is this?" },
  clipId: "audio-clip-123", // Can be placeholder
  answer: { en: "Song Title" },
  isPlaceholder: false
};
```

### 9. SCENE
Questions about movie/TV scene recognition.

```typescript
const scenePayload = {
  prompt: { en: "What movie is this from?" },
  stillId: "image-still-123", // Can be placeholder
  answer: { en: "Movie Title" },
  isPlaceholder: false
};
```

## Media Handling

### Placeholder Media
MELODY and SCENE questions can have placeholder media IDs that need replacement:

```typescript
// Check if question has placeholder media
import { hasPlaceholderMedia } from './schemas';

if (hasPlaceholderMedia(question)) {
  console.log("This question needs media replacement");
}

// Get media requirements
import { getMediaRequirements } from './schemas';

const media = getMediaRequirements(question);
// { clipId?: string, stillId?: string }
```

### Media Validation
The pack schema tracks media requirements:

```typescript
const pack = {
  // ... other fields
  media: {
    required: ["clip-123", "still-456"],
    optional: ["clip-789"],
    placeholders: ["placeholder-001", "placeholder-002"]
  }
};
```

## Validation Functions

### Question Validation
```typescript
import { validateQuestion, validateBlitzPayload } from './schemas';

// Validate complete question
const result = validateQuestion(questionData);

// Validate specific payload type
const blitzResult = validateBlitzPayload(payloadData);
```

### Pack Validation
```typescript
import { validatePack, hasRequiredMedia } from './schemas';

// Validate complete pack
const packResult = validatePack(packData);

// Check media requirements
if (hasRequiredMedia(pack)) {
  console.log("All required media is available");
}
```

## Error Handling

All validation functions return a `SafeParseResult`:

```typescript
const result = validateQuestion(data);

if (result.success) {
  // Data is valid
  const question: Question = result.data;
} else {
  // Handle validation errors
  result.error.issues.forEach(issue => {
    console.log(`Error at ${issue.path.join('.')}: ${issue.message}`);
  });
}
```

## Type Safety

All schemas provide full TypeScript type safety:

```typescript
import { Question, Pack, BlitzPayload } from './schemas';

function processQuestion(question: Question) {
  // TypeScript knows the exact structure
  if (question.type === 'BLITZ') {
    const payload = question.payload as BlitzPayload;
    // TypeScript knows payload has prompt, options, etc.
  }
}
```

## Examples

See `examples.ts` for comprehensive usage examples including:
- Creating questions programmatically
- Validating different question types
- Handling validation errors
- Working with placeholder media
- Complete pack validation

## Migration from AJV

If migrating from the existing AJV schemas in `src/schemas/`, the new Zod schemas provide:
- Better TypeScript integration
- More descriptive error messages
- Easier custom validation rules
- Better performance
- More intuitive API

The schemas are designed to be backward compatible with existing data structures while providing enhanced validation capabilities.
