# 3.3 Валидации/предупреждения - Implementation Summary

## Overview

This document describes the implementation of validation and warning requirements for the MELODY/SCENE question approval process. The system prevents approval of questions that don't meet specific criteria and provides clear warnings to administrators.

## Requirements Implemented

### 3.3.1 Placeholder Identifier Validation
- **Requirement**: Do not allow approval if MELODY/SCENE questions have placeholder identifiers
- **Implementation**: 
  - Detects placeholder patterns in media IDs (placeholder-, temp-, draft-, etc.)
  - Checks `isPlaceholder` and `requiresReplacement` flags
  - Prevents approval with clear error messages

### 3.3.2 Duration Validation
- **Requirement**: Validate `clipDurationMs` is within acceptable limits
- **Implementation**:
  - MELODY questions: 2-7 seconds (2000-7000ms)
  - SCENE questions: 3-8 seconds (3000-8000ms)
  - Shows specific error messages for out-of-range durations

### 3.3.3 License/Metadata Validation
- **Requirement**: Validate MediaAsset.meta license and metadata before approval
- **Implementation**:
  - Checks for required license information
  - Validates license compliance
  - Warns about commercial use restrictions
  - Ensures proper attribution for CC-BY licenses

## Files Created/Modified

### New Files
1. **`server/src/services/question-validation.ts`**
   - Main validation service
   - Implements all validation logic
   - Provides comprehensive validation results

2. **`test-validation-3.3.js`**
   - Test script demonstrating all validation scenarios
   - Shows error cases and valid cases

### Modified Files
1. **`server/src/services/moderation.ts`**
   - Integrated validation into moderation process
   - Prevents approval when validation fails
   - Added validation result to moderation response

2. **`server/src/routes/admin.ts`**
   - Added validation endpoints:
     - `GET /api/admin/validation/question/:questionId`
     - `GET /api/admin/validation/pack/:packId`

3. **`src/pages/admin/Moderation.vue`**
   - Added validation warnings display
   - Disabled approval button when validation errors exist
   - Added validation button for manual validation

## API Endpoints

### Question Validation
```http
GET /api/admin/validation/question/:questionId
```
Returns validation results for a specific question.

**Response:**
```json
{
  "isValid": false,
  "errors": [
    {
      "field": "payload.clipId",
      "message": "Cannot approve MELODY question with placeholder identifier: placeholder-melody-001",
      "severity": "error",
      "code": "PLACEHOLDER_IDENTIFIER_DETECTED"
    }
  ],
  "warnings": [
    {
      "field": "mediaAsset.meta.attribution",
      "message": "Media asset requires attribution but none provided",
      "code": "MISSING_ATTRIBUTION"
    }
  ]
}
```

### Pack Validation
```http
GET /api/admin/validation/pack/:packId
```
Returns validation results for all questions in a pack.

## Validation Rules

### Placeholder Detection
The system detects placeholder identifiers using these patterns:
- `placeholder-*`
- `temp-*`
- `draft-*`
- `sample-*`
- `example-*`
- `test-*`
- `mock-*`
- `fake-*`
- `demo-*`
- `tbd`, `todo`, `xxx`, `yyy`, `zzz`

### Duration Limits
- **MELODY**: 2-7 seconds (2000-7000ms)
- **SCENE**: 3-8 seconds (3000-8000ms)

### License Validation
Required fields in MediaAsset.meta:
- `title`: Media title
- `author`: Author information
- `source`: Source information
- `license`: Valid license type

Valid license types:
- `CC0`, `CC-BY`, `CC-BY-SA`, `CC-BY-NC`, `CC-BY-NC-SA`
- `CC-BY-ND`, `CC-BY-NC-ND`, `Public Domain`, `Fair Use`
- `All Rights Reserved`, `Unknown`, `Custom`

## Error Codes

### Placeholder Errors
- `PLACEHOLDER_MEDIA_NOT_REPLACED`: Question has placeholder flags set
- `PLACEHOLDER_IDENTIFIER_DETECTED`: Media ID matches placeholder pattern

### Duration Errors
- `INVALID_MELODY_DURATION`: MELODY duration outside 2-7s range
- `INVALID_SCENE_DURATION`: SCENE duration outside 3-8s range
- `MISSING_CLIP_DURATION`: No duration specified (warning)

### License Errors
- `MEDIA_ASSET_NOT_FOUND`: Media asset doesn't exist
- `MISSING_LICENSE_INFO`: No license information in metadata
- `INVALID_LICENSE`: Invalid license type or missing required fields

### Warnings
- `NON_COMMERCIAL_LICENSE`: Media not licensed for commercial use
- `MISSING_ATTRIBUTION`: CC-BY license requires attribution

## Usage Examples

### Checking Question Validation
```javascript
import { QuestionValidationService } from './server/src/services/question-validation.js';

const validation = await QuestionValidationService.validateForApproval(question);
if (!validation.isValid) {
  console.log('Cannot approve question:', validation.errors);
}
```

### Admin Interface Integration
The admin interface automatically:
1. Shows validation warnings for each question
2. Disables approval button when validation errors exist
3. Provides validation button for manual checking
4. Displays detailed error and warning messages

## Testing

Run the test script to verify all validation scenarios:
```bash
node test-validation-3.3.js
```

The test covers:
- Placeholder identifier detection
- Duration validation for both MELODY and SCENE
- License validation with missing/invalid data
- Valid question scenarios

## Integration with Moderation

The validation system is fully integrated with the moderation process:
1. Validation runs automatically before approval
2. Approval is blocked if validation errors exist
3. Validation results are included in moderation responses
4. Admin interface shows validation status

## Future Enhancements

Potential improvements:
1. Batch validation for multiple questions
2. Validation caching for performance
3. Custom validation rules per question type
4. Validation history tracking
5. Automated validation scheduling

## Conclusion

The validation system successfully implements all requirements from 3.3:
- ✅ Prevents approval of questions with placeholder identifiers
- ✅ Validates duration limits for MELODY/SCENE questions
- ✅ Ensures proper license/metadata validation
- ✅ Provides clear error messages and warnings
- ✅ Integrates seamlessly with existing moderation workflow
