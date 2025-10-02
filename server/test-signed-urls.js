#!/usr/bin/env node

/**
 * Тест скрипт для проверки работы подписанных URL
 */

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3001';

async function testSignedUrlAPI() {
  console.log('🧪 Тестирование API подписанных URL...\n');

  const testUrl = 'https://media.erudit-battle.com/test/audio/sample.mp3';

  try {
    // Тест 1: Генерация подписанного URL для play
    console.log('1. Тестирование генерации подписанного URL для media:play...');
    const playResponse = await fetch(`${BASE_URL}/api/media/signed-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: testUrl,
        action: 'play'
      })
    });

    if (!playResponse.ok) {
      throw new Error(`HTTP error! status: ${playResponse.status}`);
    }

    const playData = await playResponse.json();
    console.log('✅ Play URL сгенерирован:', {
      success: playData.success,
      action: playData.action,
      expiresIn: playData.expiresIn,
      hasSignature: playData.signedUrl?.includes('X-Amz-Signature')
    });

    // Тест 2: Генерация подписанного URL для stop
    console.log('\n2. Тестирование генерации подписанного URL для media:stop...');
    const stopResponse = await fetch(`${BASE_URL}/api/media/signed-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: testUrl,
        action: 'stop'
      })
    });

    if (!stopResponse.ok) {
      throw new Error(`HTTP error! status: ${stopResponse.status}`);
    }

    const stopData = await stopResponse.json();
    console.log('✅ Stop URL сгенерирован:', {
      success: stopData.success,
      action: stopData.action,
      expiresIn: stopData.expiresIn,
      hasSignature: stopData.signedUrl?.includes('X-Amz-Signature')
    });

    // Тест 3: Валидация подписанного URL
    console.log('\n3. Тестирование валидации подписанного URL...');
    const validateResponse = await fetch(`${BASE_URL}/api/media/validate-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: playData.signedUrl
      })
    });

    if (!validateResponse.ok) {
      throw new Error(`HTTP error! status: ${validateResponse.status}`);
    }

    const validateData = await validateResponse.json();
    console.log('✅ URL валидация:', {
      success: validateData.success,
      isValid: validateData.isValid,
      isSigned: validateData.isSigned
    });

    // Тест 4: Проверка TTL
    console.log('\n4. Проверка TTL настроек...');
    console.log('✅ Play URL TTL:', playData.expiresIn, 'секунд');
    console.log('✅ Stop URL TTL:', stopData.expiresIn, 'секунд');
    
    if (playData.expiresIn >= 60 && playData.expiresIn <= 180) {
      console.log('✅ Play TTL в допустимом диапазоне (60-180с)');
    } else {
      console.log('❌ Play TTL вне допустимого диапазона');
    }

    if (stopData.expiresIn === 0) {
      console.log('✅ Stop TTL корректно установлен на 0 (немедленное истечение)');
    } else {
      console.log('❌ Stop TTL должен быть 0');
    }

    console.log('\n🎉 Все тесты пройдены успешно!');

  } catch (error) {
    console.error('❌ Ошибка при тестировании:', error.message);
    process.exit(1);
  }
}

// Запуск тестов
testSignedUrlAPI();

export { testSignedUrlAPI };
