<template>
  <div class="mx-auto max-w-4xl space-y-6 p-6">
    <header>
      <h1 class="text-3xl font-bold text-slate-900">Accessibility Testing</h1>
      <p class="text-slate-600 mt-2">Test the accessibility features of the Erudit Battle application</p>
    </header>

    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-slate-900">Test Controls</h2>
      
      <div class="grid gap-4 md:grid-cols-3">
        <button
          @click="runTests"
          :disabled="isRunning"
          class="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-describedby="test-description"
        >
          {{ isRunning ? 'Running Tests...' : 'Run Accessibility Tests' }}
        </button>
        
        <button
          @click="testScreenReader"
          class="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
          aria-describedby="screen-reader-description"
        >
          Test Screen Reader
        </button>
        
        <button
          @click="clearResults"
          class="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500"
        >
          Clear Results
        </button>
      </div>
      
      <div class="text-sm text-slate-600 space-y-1">
        <p id="test-description">Run comprehensive accessibility tests including focus management, color contrast, and ARIA labels.</p>
        <p id="screen-reader-description">Test screen reader announcements and live regions.</p>
      </div>
    </section>

    <section v-if="testResults" class="space-y-4">
      <h2 class="text-xl font-semibold text-slate-900">Test Results</h2>
      
      <div class="bg-white rounded-lg border border-slate-200 p-4">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-medium text-slate-900">{{ testResults.name }}</h3>
          <div class="flex space-x-4 text-sm">
            <span class="text-green-600">✅ {{ testResults.passed }} passed</span>
            <span class="text-red-600">❌ {{ testResults.failed }} failed</span>
            <span class="text-yellow-600">⚠️ {{ testResults.warnings }} warnings</span>
          </div>
        </div>
        
        <div class="space-y-4">
          <div
            v-for="(test, index) in testResults.tests"
            :key="index"
            class="flex items-start space-x-3 p-3 rounded-lg"
            :class="{
              'bg-green-50 border border-green-200': test.passed,
              'bg-red-50 border border-red-200': !test.passed && test.severity === 'error',
              'bg-yellow-50 border border-yellow-200': !test.passed && test.severity === 'warning'
            }"
          >
            <span class="text-lg">
              {{ test.passed ? '✅' : test.severity === 'error' ? '❌' : '⚠️' }}
            </span>
            <div class="flex-1">
              <p class="font-medium text-slate-900">{{ test.test }}</p>
              <p class="text-sm text-slate-600">{{ test.message }}</p>
              <p v-if="test.element" class="text-xs text-slate-500 mt-1">
                Element: {{ test.element.tagName.toLowerCase() }}
                <span v-if="test.element.id">#{{ test.element.id }}</span>
                <span v-if="test.element.className">.{{ test.element.className.split(' ').join('.') }}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-slate-900">Keyboard Navigation Test</h2>
      <p class="text-slate-600">Use Tab, Shift+Tab, Enter, and arrow keys to navigate through the interface.</p>
      
      <div class="bg-white rounded-lg border border-slate-200 p-4">
        <h3 class="text-lg font-medium text-slate-900 mb-4">Test Form</h3>
        
        <form @submit.prevent="handleFormSubmit" class="space-y-4">
          <div>
            <label for="test-input" class="block text-sm font-medium text-slate-700 mb-1">
              Test Input
            </label>
            <input
              id="test-input"
              v-model="formData.input"
              type="text"
              class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Type something here"
            />
          </div>
          
          <div>
            <label for="test-textarea" class="block text-sm font-medium text-slate-700 mb-1">
              Test Textarea
            </label>
            <textarea
              id="test-textarea"
              v-model="formData.textarea"
              rows="3"
              class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Type a longer message here"
            ></textarea>
          </div>
          
          <div>
            <label for="test-select" class="block text-sm font-medium text-slate-700 mb-1">
              Test Select
            </label>
            <select
              id="test-select"
              v-model="formData.select"
              class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Choose an option</option>
              <option value="option1">Option 1</option>
              <option value="option2">Option 2</option>
              <option value="option3">Option 3</option>
            </select>
          </div>
          
          <div class="flex space-x-4">
            <button
              type="submit"
              class="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              Submit
            </button>
            
            <button
              type="button"
              @click="resetForm"
              class="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500"
            >
              Reset
            </button>
          </div>
        </form>
      </div>
    </section>

    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-slate-900">Screen Reader Test</h2>
      <p class="text-slate-600">This section tests screen reader announcements and live regions.</p>
      
      <div class="bg-white rounded-lg border border-slate-200 p-4">
        <button
          @click="triggerAnnouncement"
          class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Trigger Announcement
        </button>
        
        <div
          v-if="announcement"
          class="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg"
          role="alert"
          aria-live="assertive"
        >
          {{ announcement }}
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { runAccessibilityTests, generateAccessibilityReport } from '@/utils/accessibility-test';
import { announceToScreenReader, updateLiveRegion } from '@/utils/accessibility';

const isRunning = ref(false);
const testResults = ref<any>(null);
const formData = ref({
  input: '',
  textarea: '',
  select: ''
});
const announcement = ref('');

async function runTests() {
  isRunning.value = true;
  
  try {
    // Simulate some delay for better UX
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    testResults.value = runAccessibilityTests();
    
    // Generate and log the report
    const report = generateAccessibilityReport();
    console.log(report);
    
  } catch (error) {
    console.error('Error running accessibility tests:', error);
  } finally {
    isRunning.value = false;
  }
}

function clearResults() {
  testResults.value = null;
}

function testScreenReader() {
  // Test screen reader announcements
  announceToScreenReader('Тестирование поддержки скрин-ридеров', 'polite');
  
  // Test live regions
  updateLiveRegion('announcements', 'Тест обычных объявлений');
  updateLiveRegion('urgent-announcements', 'Тест срочных объявлений');
  updateLiveRegion('game-state', 'Тест состояния игры');
  
  // Test different announcement types
  setTimeout(() => {
    announceToScreenReader('Это тестовое объявление для скрин-ридеров', 'assertive');
  }, 1000);
  
  setTimeout(() => {
    announceToScreenReader('Тест завершен успешно', 'polite');
  }, 2000);
}

function handleFormSubmit() {
  console.log('Form submitted:', formData.value);
  // Reset form after submission
  resetForm();
}

function resetForm() {
  formData.value = {
    input: '',
    textarea: '',
    select: ''
  };
}

function triggerAnnouncement() {
  announcement.value = 'This is a test announcement for screen readers!';
  
  // Clear the announcement after 3 seconds
  setTimeout(() => {
    announcement.value = '';
  }, 3000);
}
</script>
