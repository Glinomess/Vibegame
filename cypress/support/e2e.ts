// Import commands.js using ES2015 syntax:
import './commands';

// Alternatively you can use CommonJS syntax:
// require('./commands')

// Global test configuration
Cypress.on('uncaught:exception', (err, runnable) => {
  // Don't fail tests on uncaught exceptions from the app
  // This is useful for handling third-party library errors
  if (err.message.includes('ResizeObserver loop limit exceeded')) {
    return false;
  }
  if (err.message.includes('Non-Error promise rejection captured')) {
    return false;
  }
  return true;
});

// Global beforeEach hook for all tests
beforeEach(() => {
  // Clear all browser data before each test
  cy.clearLocalStorage();
  cy.clearCookies();
  
  // Set up default viewport
  cy.viewport(1280, 720);
  
  // Disable service worker for consistent testing
  cy.window().then((win) => {
    if (win.navigator.serviceWorker) {
      win.navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => {
          registration.unregister();
        });
      });
    }
  });
});

// Global afterEach hook for cleanup
afterEach(() => {
  // Clean up any open WebSocket connections
  cy.window().then((win) => {
    if (win.socket) {
      win.socket.disconnect();
    }
  });
  
  // Clean up any timers
  cy.window().then((win) => {
    win.clearTimeout();
    win.clearInterval();
  });
});

// Custom commands for common test operations
declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Creates a room and returns the room code
       */
      createRoom(hostName?: string, teamName?: string): Chainable<string>;
      
      /**
       * Joins a room as a player
       */
      joinRoom(roomCode: string, playerName?: string, teamName?: string): Chainable<void>;
      
      /**
       * Starts a specific round type
       */
      startRound(roundType: string, questionIndex?: number): Chainable<void>;
      
      /**
       * Finishes the current round
       */
      finishRound(): Chainable<void>;
      
      /**
       * Answers a Blitz question
       */
      answerBlitz(optionIndex: number): Chainable<void>;
      
      /**
       * Answers a Fact/Myth question
       */
      answerFactMyth(isFact: boolean, explanation?: string): Chainable<void>;
      
      /**
       * Answers a Timeline question
       */
      answerTimeline(itemOrder: number[]): Chainable<void>;
      
      /**
       * Answers a Melody question
       */
      answerMelody(title: string, artist: string): Chainable<void>;
      
      /**
       * Places a pin on the GeoMap
       */
      placeGeoPin(x: number, y: number): Chainable<void>;
      
      /**
       * Places a bet in Final round
       */
      placeBet(amount: number): Chainable<void>;
      
      /**
       * Waits for media to load
       */
      waitForMediaLoad(): Chainable<void>;
      
      /**
       * Verifies scoreboard has expected scores
       */
      verifyScoreboard(expectedScores: Record<string, number>): Chainable<void>;
      
      /**
       * Simulates network interruption
       */
      simulateNetworkError(): Chainable<void>;
      
      /**
       * Restores network connection
       */
      restoreNetwork(): Chainable<void>;
    }
  }
}