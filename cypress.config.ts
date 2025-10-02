import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.{js,ts}',
    supportFile: 'cypress/support/e2e.ts',
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultCommandTimeout: 10000,
    requestTimeout: 10000,
    responseTimeout: 10000,
    pageLoadTimeout: 30000,
    video: true,
    screenshotOnRunFailure: true,
    videosFolder: 'cypress/videos',
    screenshotsFolder: 'cypress/screenshots',
    fixturesFolder: 'cypress/fixtures',
    supportFolder: 'cypress/support',
    downloadsFolder: 'cypress/downloads',
    env: {
      API_BASE_URL: 'http://localhost:8787',
      TEST_TIMEOUT: 30000,
    },
    setupNodeEvents(on, config) {
      // Handle file downloads
      on('task', {
        downloadFile: (filePath) => {
          return filePath;
        },
      });

      // Handle database operations for testing
      on('task', {
        'db:seed': () => {
          // Add database seeding logic here
          return null;
        },
        'db:clean': () => {
          // Add database cleaning logic here
          return null;
        },
      });

      // Handle media operations
      on('task', {
        'media:setup': () => {
          // Add media setup logic here
          return null;
        },
        'media:cleanup': () => {
          // Add media cleanup logic here
          return null;
        },
      });

      return config;
    },
  },
  component: {
    devServer: {
      framework: 'vue',
      bundler: 'vite',
    },
  },
});
