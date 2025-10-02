# Content and Moderation System Implementation

## Overview

This document describes the implementation of the content and moderation system for quiz packs, including QA mini-linter, difficulty balancing, and moderation workflow.

## Features Implemented

### 1. QA Mini-Linter ✅

**Location**: `server/src/services/qa-linter.ts`

**Features**:
- **Duplicate Detection**: Identifies potential duplicate questions using text similarity
- **Bad Link Detection**: Validates URLs in question content
- **Locale Mismatch Detection**: Checks if content language matches locale setting
- **Missing Content Validation**: Ensures required fields are present based on question type
- **Invalid Payload Detection**: Validates payload structure

**API Endpoints**:
- `POST /api/admin/qa/analyze-question/:questionId` - Analyze single question
- `POST /api/admin/qa/analyze-pack/:packId` - Analyze entire pack

**Example Usage**:
```typescript
const qaLinter = new QALinter();
const result = await qaLinter.analyzeQuestion(question);
// Returns: { questionId, issues, score, passed }
```

### 2. Difficulty Balancing System ✅

**Location**: `server/src/services/difficulty-balancer.ts`

**Features**:
- **Multiple Strategies**: Balanced, Beginner, Advanced, Tournament
- **Auto-Balance**: Automatically adjusts question difficulties
- **Balance Analysis**: Analyzes current vs target distribution
- **Recommendations**: Suggests improvements for better balance

**Strategies**:
- **Balanced**: 30% easy, 50% medium, 20% hard
- **Beginner**: 50% easy, 40% medium, 10% hard
- **Advanced**: 10% easy, 40% medium, 50% hard
- **Tournament**: 20% easy, 60% medium, 20% hard

**API Endpoints**:
- `GET /api/admin/difficulty/strategies` - Get available strategies
- `GET /api/admin/difficulty/analyze-pack/:packId` - Analyze pack balance
- `POST /api/admin/difficulty/auto-balance/:packId` - Auto-balance pack
- `GET /api/admin/difficulty/analyze-all-packs` - Analyze all packs
- `GET /api/admin/difficulty/suggestions/:packId` - Get improvement suggestions

### 3. Moderation System ✅

**Location**: `server/src/services/moderation.ts`

**Features**:
- **Status Management**: DRAFT, APPROVED, ARCHIVED
- **Moderation Tracking**: Who/when approved
- **Bulk Operations**: Moderate multiple questions at once
- **Pack Moderation**: Moderate entire packs
- **Dashboard**: Overview of moderation statistics

**API Endpoints**:
- `GET /api/admin/moderation/dashboard` - Get moderation dashboard
- `GET /api/admin/moderation/questions/:status` - Get questions by status
- `POST /api/admin/moderation/moderate` - Moderate single question
- `POST /api/admin/moderation/moderate-pack/:packId` - Moderate pack
- `POST /api/admin/moderation/bulk-moderate` - Bulk moderate
- `GET /api/admin/moderation/pack-stats/:packId` - Get pack statistics

### 4. Database Schema Updates ✅

**Location**: `server/prisma/schema.prisma`

**New Fields Added to Question Model**:
```prisma
model Question {
  // ... existing fields ...
  
  // Moderation fields
  status     QuestionStatus @default(DRAFT)
  moderatedBy String?
  moderatedAt DateTime?
  qaIssues   String[]       @default([])
  packId     String?
  packName   String?
}

enum QuestionStatus {
  DRAFT
  APPROVED
  ARCHIVED
}
```

### 5. Sample Quiz Packs ✅

**Location**: `server/data/`

**Files Created**:
- `sample-pack-ru.json` - Russian educational pack (10 questions)
- `sample-pack-en.json` - English educational pack (10 questions)

**Pack Format**:
```json
{
  "packId": "sample-pack-ru-001",
  "packName": "Образовательный пакет RU",
  "description": "Образовательные вопросы на русском языке",
  "questions": [
    {
      "type": "BLITZ",
      "locale": "ru",
      "category": "География",
      "difficulty": 2,
      "payload": { /* question data */ },
      "tags": ["география", "столицы", "Россия"]
    }
  ]
}
```

### 6. Admin Interface Updates ✅

**Location**: `src/pages/admin/`

**Files Updated**:
- `Import.vue` - Updated to support pack import format
- `Moderation.vue` - New moderation dashboard component

**Features**:
- Pack import with metadata
- Moderation dashboard with statistics
- QA analysis interface
- Difficulty balancing controls
- Bulk moderation operations

### 7. Test Script ✅

**Location**: `server/scripts/test-qa-moderation.js`

**Features**:
- Import sample packs
- Run QA analysis
- Test difficulty balancing
- Test moderation workflow
- Generate comprehensive test report

## API Documentation

### QA Linter API

#### Analyze Question
```http
POST /api/admin/qa/analyze-question/:questionId
```

**Response**:
```json
{
  "questionId": "string",
  "issues": [
    {
      "type": "duplicate|bad_link|locale_mismatch|missing_content|invalid_payload",
      "severity": "error|warning|info",
      "message": "string",
      "field": "string",
      "suggestion": "string"
    }
  ],
  "score": 85,
  "passed": true
}
```

#### Analyze Pack
```http
POST /api/admin/qa/analyze-pack/:packId
```

**Response**:
```json
{
  "packId": "string",
  "packName": "string",
  "totalQuestions": 50,
  "passedQuestions": 45,
  "failedQuestions": 5,
  "averageScore": 87.5,
  "issues": [...],
  "difficultyBalance": {
    "easy": 30,
    "medium": 50,
    "hard": 20
  },
  "recommendations": ["string"]
}
```

### Moderation API

#### Moderation Dashboard
```http
GET /api/admin/moderation/dashboard
```

**Response**:
```json
{
  "totalQuestions": 1000,
  "draftQuestions": 150,
  "approvedQuestions": 800,
  "archivedQuestions": 50,
  "pendingReview": 150,
  "recentActivity": [...],
  "qualityMetrics": {
    "averageScore": 85,
    "errorRate": 5,
    "duplicateRate": 2
  }
}
```

#### Moderate Question
```http
POST /api/admin/moderation/moderate
```

**Request Body**:
```json
{
  "questionId": "string",
  "action": "approve|reject|archive|request_changes",
  "moderatorId": "string",
  "comment": "string",
  "qaIssues": ["string"]
}
```

### Difficulty Balancing API

#### Analyze Pack Balance
```http
GET /api/admin/difficulty/analyze-pack/:packId?strategy=balanced
```

**Response**:
```json
{
  "packId": "string",
  "packName": "string",
  "currentDistribution": {
    "easy": 25,
    "medium": 60,
    "hard": 15
  },
  "targetDistribution": {
    "easy": 30,
    "medium": 50,
    "hard": 20
  },
  "isBalanced": false,
  "recommendations": ["string"],
  "questionsToAdjust": [
    {
      "questionId": "string",
      "currentDifficulty": 8,
      "suggestedDifficulty": 5,
      "reason": "string"
    }
  ]
}
```

## Usage Examples

### 1. Import Quiz Pack

```bash
curl -X POST http://localhost:3000/api/admin/questions/import \
  -H "Content-Type: application/json" \
  -d '{
    "questions": [...],
    "packId": "my-pack-001",
    "packName": "My Quiz Pack"
  }'
```

### 2. Run QA Analysis

```bash
curl -X POST http://localhost:3000/api/admin/qa/analyze-pack/my-pack-001
```

### 3. Moderate Pack

```bash
curl -X POST http://localhost:3000/api/admin/moderation/moderate-pack/my-pack-001 \
  -H "Content-Type: application/json" \
  -d '{
    "action": "approve",
    "moderatorId": "admin-user"
  }'
```

### 4. Auto-Balance Pack

```bash
curl -X POST http://localhost:3000/api/admin/difficulty/auto-balance/my-pack-001 \
  -H "Content-Type: application/json" \
  -d '{
    "strategy": "balanced",
    "dryRun": true
  }'
```

## Testing

### Run Test Script

```bash
cd server
node scripts/test-qa-moderation.js
```

**Expected Output**:
- Import sample packs (RU/EN)
- Run QA analysis on both packs
- Test difficulty balancing
- Test moderation workflow
- Generate comprehensive report

### Manual Testing

1. **Import Pack**: Use admin interface to import sample packs
2. **QA Analysis**: Run QA analysis on imported questions
3. **Moderation**: Test approval/rejection workflow
4. **Difficulty Balancing**: Test auto-balance functionality

## Configuration

### QA Linter Settings

```typescript
// Adjust similarity threshold for duplicate detection
const SIMILARITY_THRESHOLD = 0.8;

// Adjust scoring weights
const SCORE_WEIGHTS = {
  error: -20,
  warning: -10,
  info: -5
};
```

### Difficulty Balancing Strategies

```typescript
const STRATEGIES = [
  {
    name: 'balanced',
    targetDistribution: { easy: 30, medium: 50, hard: 20 }
  },
  {
    name: 'beginner',
    targetDistribution: { easy: 50, medium: 40, hard: 10 }
  }
  // ... more strategies
];
```

## Performance Considerations

- **QA Analysis**: O(n²) for duplicate detection, consider indexing for large datasets
- **Difficulty Balancing**: O(n) for analysis, O(n) for auto-balance
- **Moderation**: O(1) for single operations, O(n) for bulk operations

## Security Considerations

- All moderation actions are logged with moderator ID
- QA analysis results are stored for audit trail
- Pack import requires proper validation
- API endpoints are rate-limited

## Future Enhancements

1. **Machine Learning**: AI-powered duplicate detection
2. **Advanced Analytics**: Detailed quality metrics and trends
3. **Workflow Automation**: Auto-approval based on quality scores
4. **Collaborative Moderation**: Multiple moderators, review queues
5. **A/B Testing**: Test different difficulty distributions

## Troubleshooting

### Common Issues

1. **QA Analysis Fails**: Check question payload structure
2. **Difficulty Balancing Issues**: Verify question difficulty values (1-10)
3. **Moderation Errors**: Ensure moderator ID is provided
4. **Import Failures**: Validate JSON format and required fields

### Debug Mode

Enable debug logging:
```bash
DEBUG=qa-linter,moderation,difficulty-balancer npm start
```

## Conclusion

The content and moderation system provides comprehensive tools for managing quiz content quality, including automated QA analysis, difficulty balancing, and moderation workflows. The system is designed to be scalable, maintainable, and user-friendly for content moderators and administrators.
