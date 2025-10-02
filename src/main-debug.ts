console.log('Debug: main.ts загружен');

// Проверяем, что Vue доступен
console.log('Debug: Vue доступен?', typeof Vue !== 'undefined');

// Создаем простое приложение
const app = Vue.createApp({
  template: `
    <div id="app" style="background: #0f172a; color: white; min-height: 100vh; padding: 20px; font-family: Arial, sans-serif;">
      <h1>Debug приложение</h1>
      <p>Если вы видите этот текст, Vue работает!</p>
      <p>Время: {{ currentTime }}</p>
      <div style="background: #1e293b; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #334155;">
        <p>Тестовый блок с темным фоном</p>
        <p>Vue версия: {{ vueVersion }}</p>
      </div>
    </div>
  `,
  data() {
    return {
      currentTime: new Date().toLocaleTimeString(),
      vueVersion: Vue.version || 'Неизвестно'
    };
  },
  mounted() {
    console.log('Debug: компонент смонтирован');
    setInterval(() => {
      this.currentTime = new Date().toLocaleTimeString();
    }, 1000);
  }
});

console.log('Debug: приложение создано, монтируем...');
app.mount('#app');
console.log('Debug: приложение смонтировано');

