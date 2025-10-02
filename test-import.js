const fs = require('fs');
const path = require('path');

// Read the sample pack
const samplePack = JSON.parse(fs.readFileSync('server/data/sample-pack-001.json', 'utf8'));

console.log('Sample pack loaded:');
console.log('- ID:', samplePack.id);
console.log('- Name:', samplePack.name);
console.log('- Questions count:', samplePack.questions.length);
console.log('- Questions types:', samplePack.questions.map(q => q.type));

// Test the pack schema validation
try {
  const { PackSchema } = require('./server/schemas/pack.schema.js');
  const { QuestionSchema } = require('./server/schemas/question.schema.js');
  
  console.log('\nValidating pack schema...');
  const packResult = PackSchema.safeParse(samplePack);
  if (packResult.success) {
    console.log('✅ Pack schema validation passed');
  } else {
    console.log('❌ Pack schema validation failed:');
    console.log(JSON.stringify(packResult.error.flatten(), null, 2));
  }
  
  console.log('\nValidating individual questions...');
  for (let i = 0; i < samplePack.questions.length; i++) {
    const question = samplePack.questions[i];
    const questionResult = QuestionSchema.safeParse(question);
    if (questionResult.success) {
      console.log(`✅ Question ${i + 1} (${question.type}) validation passed`);
    } else {
      console.log(`❌ Question ${i + 1} (${question.type}) validation failed:`);
      console.log(JSON.stringify(questionResult.error.flatten(), null, 2));
    }
  }
  
} catch (error) {
  console.error('Error during validation:', error.message);
}
