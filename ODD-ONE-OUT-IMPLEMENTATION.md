# Odd One Out Implementation

## Overview
Complete implementation of the Odd One Out round type for the Erudit Battle game. This round type challenges players to identify the item that doesn't belong in a group of options.

## Files Created/Modified

### 1. Frontend Components
- **`src/components/rounds/OddOneOut.vue`** - Main UI component
- **`src/components/rounds/OddOneOutExample.vue`** - Example/demo component

### 2. Backend Schemas
- **`server/schemas/oddOneOut.ts`** - Zod schemas for validation

### 3. Backend Services
- **`server/src/services/oddOneOutScoring.ts`** - Scoring logic service
- **`server/src/services/__tests__/oddOneOutScoring.test.ts`** - Unit tests
- **`server/src/services/__tests__/oddOneOutIntegration.test.ts`** - Integration tests

### 4. Backend Integration
- **`server/src/scoring.ts`** - Updated main scoring system
- **`server/src/ws/rounds.ts`** - Updated WebSocket validation

## Features Implemented

### 🎯 Core Functionality
- **Interactive UI** with option selection
- **Multiple content types** (text, image, audio)
- **Real-time timer** with visual feedback
- **Answer submission** with validation
- **Results display** with scoring feedback

### 🏆 Scoring System
- **Base score** calculation with difficulty multiplier
- **Time bonus** for quick correct answers
- **Confidence bonus** for high-confidence answers
- **Penalty system** for incorrect answers
- **Configurable scoring** parameters

### 🔧 Technical Features
- **Type-safe** schemas with Zod validation
- **Comprehensive testing** (unit + integration)
- **Error handling** and edge case management
- **Performance optimization** for large option sets
- **Accessibility** considerations

## Component Architecture

### OddOneOut.vue
```vue
<template>
  <!-- Round header with timer -->
  <!-- Question display -->
  <!-- Interactive options grid -->
  <!-- Submit button -->
  <!-- Results display -->
</template>

<script setup lang="ts">
// Props: question, timeRemaining, isSubmitting, showResults, etc.
// Emits: submit, selectOption
// Methods: selectOption, submitAnswer, formatTime, playAudio
</script>
```

### Key Features
- **Responsive design** for mobile and desktop
- **Visual feedback** for selections and results
- **Audio support** with play/pause controls
- **Image error handling** with fallbacks
- **Loading states** and animations

## Schema Validation

### Question Schema
```typescript
{
  question: string;           // Question text
  options: Array<{
    type: 'text' | 'image' | 'audio';
    value: string;            // Content (text, URL, etc.)
    isCorrect: boolean;       // Exactly one must be true
  }>;
  explanation?: string;       // Optional explanation
  category?: string;          // Question category
  difficulty?: number;        // 1-5 difficulty level
  tags?: string[];           // Search tags
}
```

### Answer Schema
```typescript
{
  selectedOption: number;     // 0-based index
  clientTime: number;         // Timestamp
  responseTime?: number;      // Time taken
  confidence?: number;        // 1-5 confidence level
}
```

## Scoring Logic

### Base Score Calculation
```typescript
baseScore = DEFAULT_BASE_SCORE * difficultyMultiplier
difficultyMultiplier = 0.8 + (difficulty - 1) * 0.125
```

### Time Bonus
```typescript
timeBonus = timeRatio * MAX_BONUS * multiplier
timeRatio = max(0, 1 - (responseTime / totalTime))
```

### Confidence Bonus
```typescript
confidenceBonus = (confidence - 3) * 10  // For confidence 4-5
```

### Final Score
```typescript
scoreDelta = correct ? 
  baseScore + timeBonus + confidenceBonus : 
  -penalty
```

## API Integration

### WebSocket Events
- **`round:start`** - Round begins with question data
- **`round:tick`** - Timer updates
- **`answer:submit`** - Submit answer with validation
- **`round:result`** - Show results and scoring

### Validation
- **Question structure** validation
- **Answer format** validation
- **Option index** bounds checking
- **Type safety** with Zod schemas

## Testing

### Unit Tests
- **Scoring logic** with various scenarios
- **Schema validation** with valid/invalid data
- **Edge cases** and error handling
- **Performance** with large datasets

### Integration Tests
- **Main scoring system** integration
- **WebSocket validation** testing
- **Round payload** handling
- **Error scenarios** and recovery

### Test Coverage
- ✅ Scoring calculations
- ✅ Schema validation
- ✅ Error handling
- ✅ Edge cases
- ✅ Performance
- ✅ Integration points

## Usage Examples

### Basic Usage
```vue
<template>
  <OddOneOut
    :question="question"
    :time-remaining="timeRemaining"
    :is-submitting="isSubmitting"
    :show-results="showResults"
    :is-correct="isCorrect"
    :result-message="resultMessage"
    :score-delta="scoreDelta"
    @submit="handleSubmit"
    @select-option="handleSelectOption"
  />
</template>
```

### Question Creation
```typescript
const question = {
  question: "Which one doesn't belong?",
  options: [
    { type: 'text', value: 'Apple', isCorrect: false },
    { type: 'text', value: 'Banana', isCorrect: false },
    { type: 'text', value: 'Carrot', isCorrect: true },
    { type: 'text', value: 'Orange', isCorrect: false }
  ],
  explanation: "Carrot is a vegetable, while the others are fruits.",
  category: "food",
  difficulty: 2
};
```

### Scoring Configuration
```typescript
const scoringConfig = {
  baseScore: 100,
  timeBonus: true,
  timeBonusMultiplier: 1,
  penalty: 0
};
```

## Performance Considerations

### Optimization Strategies
- **Lazy loading** for images and audio
- **Debounced** option selection
- **Efficient** timer updates
- **Memory cleanup** on component unmount

### Scalability
- **Configurable** option limits (2-8 options)
- **Efficient** scoring calculations
- **Minimal** DOM updates
- **Optimized** re-renders

## Accessibility Features

### Keyboard Navigation
- **Tab** navigation between options
- **Enter/Space** to select options
- **Escape** to deselect

### Screen Reader Support
- **ARIA labels** for all interactive elements
- **Semantic HTML** structure
- **Alt text** for images
- **Audio descriptions** for audio content

### Visual Accessibility
- **High contrast** color schemes
- **Large touch targets** for mobile
- **Clear visual feedback** for selections
- **Readable fonts** and sizing

## Future Enhancements

### Potential Improvements
- **Multi-media** questions (mixed content types)
- **Progressive difficulty** adjustment
- **Hint system** for difficult questions
- **Social features** (compare answers)
- **Analytics** and performance tracking

### Technical Debt
- **Component** refactoring for reusability
- **State management** optimization
- **Bundle size** reduction
- **Performance** profiling and optimization

## Conclusion

The Odd One Out implementation provides a complete, production-ready round type with:
- ✅ **Full UI/UX** implementation
- ✅ **Robust backend** validation and scoring
- ✅ **Comprehensive testing** coverage
- ✅ **Type safety** throughout
- ✅ **Performance optimization**
- ✅ **Accessibility support**

The implementation follows best practices and is ready for integration into the main game system.
