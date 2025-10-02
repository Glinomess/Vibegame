const { validateQuestion } = require('./server/dist/src/schemas/questionBase.js');

// Test GeoMap question
const question = {
  type: 'GEO_MAP',
  locale: 'ru',
  category: 'География',
  payload: {
    prompt: 'Найдите Москву на карте:',
    answer: { lat: 55.7558, lng: 37.6176 },
    toleranceKm: 50,
    explanation: 'Столица России',
    clipId: 'melody-005'
  }
};

console.log('Testing GeoMap question:');
const result = validateQuestion(question);
console.log('Result:', result);
console.log('Success:', result.success);
if (!result.success) {
  console.log('Errors:', result.error.issues);
}
