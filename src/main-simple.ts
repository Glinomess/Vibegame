import { createApp } from 'vue';

const app = createApp({
  template: `
    <div id="app">
      <h1>Простое тестовое приложение</h1>
      <p>Если вы видите этот текст, Vue работает!</p>
      <p>Время: {{ currentTime }}</p>
    </div>
  `,
  data() {
    return {
      currentTime: new Date().toLocaleTimeString()
    };
  },
  mounted() {
    setInterval(() => {
      this.currentTime = new Date().toLocaleTimeString();
    }, 1000);
  }
});

app.mount('#app');

