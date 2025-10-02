// Тест кодировки текста
export function testTextEncoding() {
  console.log('=== Тест кодировки текста ===');
  
  // Тест русского текста
  const russianText = 'Эрудит Баттл - интеллектуальная игра';
  console.log('Русский текст:', russianText);
  console.log('UTF-8 байты:', new TextEncoder().encode(russianText));
  
  // Тест декодирования
  const encoded = new TextEncoder().encode(russianText);
  const decoded = new TextDecoder('utf-8').decode(encoded);
  console.log('Декодированный текст:', decoded);
  console.log('Тексты совпадают:', russianText === decoded);
  
  // Тест различных кодировок
  const testStrings = [
    'Привет, мир!',
    'Создать комнату',
    'Присоединиться',
    'Администрация',
    'Главная',
    '1234567890',
    '!@#$%^&*()'
  ];
  
  console.log('\n=== Тест различных строк ===');
  testStrings.forEach((str, index) => {
    console.log(`${index + 1}. "${str}"`);
    console.log(`   UTF-8: ${Array.from(new TextEncoder().encode(str)).join(', ')}`);
  });
  
  // Проверка поддержки Unicode
  console.log('\n=== Тест Unicode ===');
  const unicodeTest = '✓ ✗ ★ ☆ ♠ ♥ ♦ ♣ 😀 😃 😄';
  console.log('Unicode символы:', unicodeTest);
  console.log('UTF-8 байты:', Array.from(new TextEncoder().encode(unicodeTest)));
  
  return {
    russianText,
    encoded,
    decoded,
    unicodeTest
  };
}

// Функция для проверки кодировки в браузере
export function checkBrowserEncoding() {
  console.log('=== Информация о браузере ===');
  console.log('User Agent:', navigator.userAgent);
  console.log('Language:', navigator.language);
  console.log('Languages:', navigator.languages);
  console.log('Platform:', navigator.platform);
  console.log('Cookie Enabled:', navigator.cookieEnabled);
  
  // Проверка поддержки TextEncoder/TextDecoder
  console.log('TextEncoder supported:', typeof TextEncoder !== 'undefined');
  console.log('TextDecoder supported:', typeof TextDecoder !== 'undefined');
  
  // Проверка кодировки по умолчанию
  if (typeof TextDecoder !== 'undefined') {
    const decoder = new TextDecoder();
    console.log('Default encoding:', decoder.encoding);
  }
  
  return {
    userAgent: navigator.userAgent,
    language: navigator.language,
    languages: navigator.languages,
    platform: navigator.platform,
    textEncoderSupported: typeof TextEncoder !== 'undefined',
    textDecoderSupported: typeof TextDecoder !== 'undefined'
  };
}

