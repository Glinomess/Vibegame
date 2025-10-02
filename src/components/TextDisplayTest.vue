<template>
  <div class="text-test-container">
    <h2>Тест отображения текста</h2>
    
    <div class="test-section">
      <h3>Русский текст:</h3>
      <p>Привет, мир! Это тест русского текста.</p>
      <p>Эрудит Баттл - интеллектуальная игра</p>
      <p>Создать комнату | Присоединиться | Администрация</p>
    </div>
    
    <div class="test-section">
      <h3>Английский текст:</h3>
      <p>Hello, world! This is English text test.</p>
      <p>Erudit Battle - intellectual game</p>
      <p>Create Room | Join Room | Administration</p>
    </div>
    
    <div class="test-section">
      <h3>Символы и цифры:</h3>
      <p>1234567890 !@#$%^&*()</p>
      <p>АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ</p>
      <p>абвгдеёжзийклмнопрстуфхцчшщъыьэюя</p>
    </div>
    
    <div class="test-section">
      <h3>Кодировка UTF-8:</h3>
      <p>UTF-8: ✓ ✗ ★ ☆ ♠ ♥ ♦ ♣</p>
      <p>Emoji: 😀 😃 😄 😁 😆 😅 😂 🤣</p>
    </div>
    
    <div class="test-section">
      <h3>Информация о браузере:</h3>
      <p>User Agent: {{ userAgent }}</p>
      <p>Language: {{ language }}</p>
      <p>Platform: {{ platform }}</p>
      <p>Cookie Enabled: {{ cookieEnabled }}</p>
    </div>
    
    <div class="test-section" v-if="browserInfo">
      <h3>Поддержка кодировки:</h3>
      <p>TextEncoder: {{ browserInfo.textEncoderSupported ? '✓' : '✗' }}</p>
      <p>TextDecoder: {{ browserInfo.textDecoderSupported ? '✓' : '✗' }}</p>
      <p>Languages: {{ browserInfo.languages?.join(', ') }}</p>
    </div>
    
    <div class="test-section" v-if="encodingTest">
      <h3>Тест кодировки UTF-8:</h3>
      <p>Исходный текст: "{{ encodingTest.russianText }}"</p>
      <p>Декодированный: "{{ encodingTest.decoded }}"</p>
      <p>Совпадают: {{ encodingTest.russianText === encodingTest.decoded ? '✓' : '✗' }}</p>
    </div>
    
    <div class="test-section" v-if="localizationTest">
      <h3>Тест локализации:</h3>
      <p>RU файл загружен: {{ localizationTest.ruLoaded ? '✓' : '✗' }}</p>
      <p>EN файл загружен: {{ localizationTest.enLoaded ? '✓' : '✗' }}</p>
      <p v-if="localizationTest.ruSize">RU размер: {{ localizationTest.ruSize }} байт</p>
      <p v-if="localizationTest.enSize">EN размер: {{ localizationTest.enSize }} байт</p>
      <p v-if="localizationTest.error" class="error">Ошибка: {{ localizationTest.error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { testTextEncoding, checkBrowserEncoding } from '@/utils/text-encoding-test';
import { testI18n, testLocalizationLoading } from '@/utils/i18n-test';

const userAgent = ref('');
const language = ref('');
const platform = ref('');
const cookieEnabled = ref(false);
const encodingTest = ref<any>(null);
const browserInfo = ref<any>(null);
const i18nTest = ref<any>(null);
const localizationTest = ref<any>(null);

onMounted(async () => {
  userAgent.value = navigator.userAgent;
  language.value = navigator.language;
  platform.value = navigator.platform;
  cookieEnabled.value = navigator.cookieEnabled;
  
  // Запускаем тесты кодировки
  encodingTest.value = testTextEncoding();
  browserInfo.value = checkBrowserEncoding();
  
  // Запускаем тесты локализации
  i18nTest.value = testI18n();
  localizationTest.value = await testLocalizationLoading();
});
</script>

<style scoped>
.text-test-container {
  background: #1e293b;
  padding: 20px;
  margin: 20px;
  border-radius: 8px;
  border: 1px solid #334155;
  color: #ffffff;
  font-family: 'Inter', system-ui, sans-serif;
}

.test-section {
  margin-bottom: 20px;
  padding: 15px;
  background: #0f172a;
  border-radius: 6px;
  border-left: 4px solid #0ea5e9;
}

.test-section h3 {
  margin-top: 0;
  color: #0ea5e9;
  font-size: 1.2rem;
}

.test-section p {
  margin: 8px 0;
  font-size: 1rem;
  line-height: 1.5;
}

h2 {
  color: #facc15;
  text-align: center;
  margin-bottom: 20px;
}

.error {
  color: #ff3366;
  font-weight: bold;
}
</style>
