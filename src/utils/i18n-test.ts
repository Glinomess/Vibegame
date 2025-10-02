// Тест локализации и i18n
export function testI18n() {
  console.log('=== Тест локализации ===');
  
  // Проверяем, есть ли проблемы с загрузкой JSON файлов
  const testRussianTexts = [
    'Главная',
    'Создать игру', 
    'Администрация',
    'Присоединиться',
    'Создать комнату'
  ];
  
  console.log('Тестовые русские тексты:');
  testRussianTexts.forEach((text, index) => {
    console.log(`${index + 1}. "${text}"`);
    console.log(`   Длина: ${text.length}`);
    console.log(`   UTF-8: ${Array.from(new TextEncoder().encode(text)).join(', ')}`);
  });
  
  // Проверяем кодировку JSON файлов
  const testJsonContent = {
    navigation: {
      home: 'Главная',
      createRoom: 'Создать комнату',
      admin: 'Администрация'
    }
  };
  
  const jsonString = JSON.stringify(testJsonContent, null, 2);
  console.log('\nТест JSON сериализации:');
  console.log('JSON строка:', jsonString);
  
  try {
    const parsed = JSON.parse(jsonString);
    console.log('JSON парсинг успешен:', parsed);
  } catch (error) {
    console.error('Ошибка парсинга JSON:', error);
  }
  
  return {
    testTexts: testRussianTexts,
    jsonContent: testJsonContent,
    jsonString
  };
}

// Функция для проверки загрузки локализации
export async function testLocalizationLoading() {
  console.log('=== Тест загрузки локализации ===');
  
  try {
    // Пытаемся загрузить файлы локализации
    const ruResponse = await fetch('/src/i18n/ru.json');
    const enResponse = await fetch('/src/i18n/en.json');
    
    console.log('RU файл статус:', ruResponse.status);
    console.log('EN файл статус:', enResponse.status);
    
    if (ruResponse.ok) {
      const ruText = await ruResponse.text();
      console.log('RU файл загружен, размер:', ruText.length);
      console.log('RU файл первые 200 символов:', ruText.substring(0, 200));
      
      try {
        const ruData = JSON.parse(ruText);
        console.log('RU JSON парсинг успешен');
        console.log('RU navigation.home:', ruData.navigation?.home);
      } catch (error) {
        console.error('Ошибка парсинга RU JSON:', error);
      }
    }
    
    if (enResponse.ok) {
      const enText = await enResponse.text();
      console.log('EN файл загружен, размер:', enText.length);
      console.log('EN файл первые 200 символов:', enText.substring(0, 200));
      
      try {
        const enData = JSON.parse(enText);
        console.log('EN JSON парсинг успешен');
        console.log('EN navigation.home:', enData.navigation?.home);
      } catch (error) {
        console.error('Ошибка парсинга EN JSON:', error);
      }
    }
    
    return {
      ruLoaded: ruResponse.ok,
      enLoaded: enResponse.ok,
      ruSize: ruResponse.ok ? (await ruResponse.text()).length : 0,
      enSize: enResponse.ok ? (await enResponse.text()).length : 0
    };
  } catch (error) {
    console.error('Ошибка загрузки локализации:', error);
    return {
      ruLoaded: false,
      enLoaded: false,
      error: error.message
    };
  }
}

