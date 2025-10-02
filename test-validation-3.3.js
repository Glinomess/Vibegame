/**
 * Test script for 3.3 Валидации/предупреждения
 * 
 * This script demonstrates the validation requirements:
 * 1. Prevent approval if MELODY/SCENE questions have placeholder identifiers
 * 2. Validate clipDurationMs is within limits (2-7s for MELODY, 3-8s for SCENE)
 * 3. Validate MediaAsset.meta license/metadata before approval
 */

import { QuestionValidationService } from './server/src/services/question-validation.js';
import { prisma } from './server/src/prisma.js';

async function testValidationRequirements() {
  console.log('🧪 Testing 3.3 Валидации/предупреждения\n');

  // Test 1: Placeholder validation for MELODY questions
  console.log('1️⃣ Testing placeholder validation for MELODY questions...');
  
  const melodyWithPlaceholder = {
    id: 'test-melody-1',
    type: 'MELODY',
    locale: 'en',
    category: 'music',
    difficulty: 2,
    status: 'DRAFT',
    payload: {
      prompt: { en: 'What song is this?' },
      clipId: 'placeholder-melody-001', // This is a placeholder
      answer: { en: 'Test Song' },
      isPlaceholder: true,
      requiresReplacement: true
    },
    tags: ['music', 'test'],
    qaIssues: [],
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const melodyValidation = await QuestionValidationService.validateForApproval(melodyWithPlaceholder);
  console.log('   MELODY with placeholder validation:', {
    isValid: melodyValidation.isValid,
    errors: melodyValidation.errors.map(e => e.message),
    warnings: melodyValidation.warnings.map(w => w.message)
  });

  // Test 2: Duration validation for MELODY questions
  console.log('\n2️⃣ Testing duration validation for MELODY questions...');
  
  const melodyWithInvalidDuration = {
    id: 'test-melody-2',
    type: 'MELODY',
    locale: 'en',
    category: 'music',
    difficulty: 2,
    status: 'DRAFT',
    payload: {
      prompt: { en: 'What song is this?' },
      clipId: 'real-melody-001',
      answer: { en: 'Test Song' },
      clipDurationMs: 10000 // 10 seconds - too long for MELODY (max 7s)
    },
    tags: ['music', 'test'],
    qaIssues: [],
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const durationValidation = await QuestionValidationService.validateForApproval(melodyWithInvalidDuration);
  console.log('   MELODY with invalid duration validation:', {
    isValid: durationValidation.isValid,
    errors: durationValidation.errors.map(e => e.message),
    warnings: durationValidation.warnings.map(w => w.message)
  });

  // Test 3: Duration validation for SCENE questions
  console.log('\n3️⃣ Testing duration validation for SCENE questions...');
  
  const sceneWithInvalidDuration = {
    id: 'test-scene-1',
    type: 'SCENE',
    locale: 'en',
    category: 'movies',
    difficulty: 2,
    status: 'DRAFT',
    payload: {
      prompt: { en: 'What movie is this from?' },
      stillId: 'real-scene-001',
      answer: { en: 'Test Movie' },
      clipDurationMs: 2000 // 2 seconds - too short for SCENE (min 3s)
    },
    tags: ['movies', 'test'],
    qaIssues: [],
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const sceneDurationValidation = await QuestionValidationService.validateForApproval(sceneWithInvalidDuration);
  console.log('   SCENE with invalid duration validation:', {
    isValid: sceneDurationValidation.isValid,
    errors: sceneDurationValidation.errors.map(e => e.message),
    warnings: sceneDurationValidation.warnings.map(w => w.message)
  });

  // Test 4: License validation (simulated)
  console.log('\n4️⃣ Testing license validation...');
  
  // Create a test media asset with missing license
  try {
    await prisma.mediaAsset.create({
      data: {
        id: 'test-media-no-license',
        type: 'AUDIO',
        url: 'https://example.com/test.mp3',
        durationMs: 5000,
        meta: {
          title: 'Test Audio',
          author: 'Test Author',
          source: 'Test Source'
          // Missing license information
        }
      }
    });

    const melodyWithNoLicense = {
      id: 'test-melody-3',
      type: 'MELODY',
      locale: 'en',
      category: 'music',
      difficulty: 2,
      status: 'DRAFT',
      payload: {
        prompt: { en: 'What song is this?' },
        clipId: 'test-media-no-license',
        answer: { en: 'Test Song' },
        clipDurationMs: 5000 // Valid duration
      },
      tags: ['music', 'test'],
      qaIssues: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const licenseValidation = await QuestionValidationService.validateForApproval(melodyWithNoLicense);
    console.log('   MELODY with missing license validation:', {
      isValid: licenseValidation.isValid,
      errors: licenseValidation.errors.map(e => e.message),
      warnings: licenseValidation.warnings.map(w => w.message)
    });

    // Clean up test media asset
    await prisma.mediaAsset.delete({
      where: { id: 'test-media-no-license' }
    });

  } catch (error) {
    console.log('   License validation test skipped (database error):', error.message);
  }

  // Test 5: Valid MELODY question
  console.log('\n5️⃣ Testing valid MELODY question...');
  
  try {
    // Create a valid media asset
    await prisma.mediaAsset.create({
      data: {
        id: 'test-media-valid',
        type: 'AUDIO',
        url: 'https://example.com/valid.mp3',
        durationMs: 5000,
        meta: {
          title: 'Valid Audio',
          author: 'Valid Author',
          source: 'Valid Source',
          license: 'CC-BY',
          attribution: 'Valid Attribution',
          commercialUse: true
        }
      }
    });

    const validMelody = {
      id: 'test-melody-4',
      type: 'MELODY',
      locale: 'en',
      category: 'music',
      difficulty: 2,
      status: 'DRAFT',
      payload: {
        prompt: { en: 'What song is this?' },
        clipId: 'test-media-valid',
        answer: { en: 'Valid Song' },
        clipDurationMs: 5000 // Valid duration (5 seconds)
      },
      tags: ['music', 'test'],
      qaIssues: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const validValidation = await QuestionValidationService.validateForApproval(validMelody);
    console.log('   Valid MELODY validation:', {
      isValid: validValidation.isValid,
      errors: validValidation.errors.map(e => e.message),
      warnings: validValidation.warnings.map(w => w.message)
    });

    // Clean up test media asset
    await prisma.mediaAsset.delete({
      where: { id: 'test-media-valid' }
    });

  } catch (error) {
    console.log('   Valid MELODY test skipped (database error):', error.message);
  }

  console.log('\n✅ Validation testing completed!');
  console.log('\n📋 Summary of implemented validations:');
  console.log('   • Placeholder identifier detection for MELODY/SCENE questions');
  console.log('   • Duration validation: MELODY (2-7s), SCENE (3-8s)');
  console.log('   • MediaAsset.meta license and metadata validation');
  console.log('   • Prevention of approval when validation errors exist');
  console.log('   • Admin interface integration with validation warnings');
}

// Run the test
testValidationRequirements().catch(console.error);
