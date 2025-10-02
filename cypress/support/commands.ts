const apiBase = Cypress.env('API_BASE_URL') || 'http://localhost:8787';

function extractCode(url: string): string {
  const match = url.match(/\/room\/(\w+)\/host/);
  if (!match) {
    throw new Error('Room code not found in URL');
  }
  return match[1];
}

// Custom command: Create room
Cypress.Commands.add('createRoom', (hostName = 'Test Host', teamName = 'Test Team') => {
  cy.visit('/');
  cy.get('[data-testid="create-room-button"]').click();
  cy.url().should('include', '/room/create');
  
  cy.get('[data-testid="host-name-input"]').type(hostName);
  cy.get('[data-testid="team-name-input"]').type(teamName);
  cy.get('[data-testid="create-room-submit"]').click();
  
  cy.url()
    .should('match', /\/room\/(\w+)\/host/)
    .then((url) => {
      const roomCode = extractCode(url);
      cy.wrap(roomCode).as('roomCode');
      return cy.wrap(roomCode);
    });
});

// Custom command: Join room
Cypress.Commands.add('joinRoom', (roomCode: string, playerName = 'Test Player', teamName = 'Test Team') => {
  cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
    name: playerName,
    role: 'player',
    teamName: teamName,
  });
  
  cy.visit(`/room/${roomCode}/lobby`);
  cy.contains('Players', { timeout: 10000 }).should('exist');
});

// Custom command: Start round
Cypress.Commands.add('startRound', (roundType: string, questionIndex = 1) => {
  cy.get('[data-testid="round-type-select"]').select(roundType);
  cy.get('[data-testid="question-select"]').find('option').then((options) => {
    if (options.length > questionIndex) {
      cy.get('[data-testid="question-select"]').select(options[questionIndex].value);
    }
  });
  cy.get('[data-testid="start-round-button"]').click();
  cy.contains(`Раунд ${roundType}`).should('exist');
});

// Custom command: Finish round
Cypress.Commands.add('finishRound', () => {
  cy.get('[data-testid="finish-round-button"]').click();
  cy.contains('Players').should('exist');
});

// Custom command: Answer Blitz question
Cypress.Commands.add('answerBlitz', (optionIndex: number) => {
  cy.get('[data-testid="answer-option"]').eq(optionIndex).click();
  cy.contains('Ответ отправлен').should('exist');
});

// Custom command: Answer Fact/Myth question
Cypress.Commands.add('answerFactMyth', (isFact: boolean, explanation = '') => {
  const buttonText = isFact ? 'Факт' : 'Миф';
  cy.get('[data-testid="fact-myth-option"]').contains(buttonText).click();
  
  if (explanation) {
    cy.get('[data-testid="explanation-textarea"]').type(explanation);
  }
  
  cy.contains('Ответ отправлен').should('exist');
});

// Custom command: Answer Timeline question
Cypress.Commands.add('answerTimeline', (itemOrder: number[]) => {
  itemOrder.forEach((index, position) => {
    cy.get(`[data-testid="timeline-item-${index}"]`).trigger('dragstart');
    cy.get(`[data-testid="timeline-position-${position}"]`).trigger('drop');
  });
  cy.contains('Ответ отправлен').should('exist');
});

// Custom command: Answer Melody question
Cypress.Commands.add('answerMelody', (title: string, artist: string) => {
  cy.get('[data-testid="melody-title-input"]').type(title);
  cy.get('[data-testid="melody-artist-input"]').type(artist);
  cy.get('[data-testid="melody-submit-button"]').click();
  cy.contains('Ответ отправлен').should('exist');
});

// Custom command: Place GeoMap pin
Cypress.Commands.add('placeGeoPin', (x: number, y: number) => {
  cy.get('[data-testid="geomap-container"]').should('be.visible');
  cy.wait(1000); // Wait for map to load
  cy.get('[data-testid="geomap-container"]').click(x, y);
  cy.contains('Distance:').should('be.visible');
  cy.contains('Score:').should('be.visible');
  cy.get('[data-testid="geomap-submit-button"]').click();
  cy.contains('Location selected').should('exist');
});

// Custom command: Place bet in Final round
Cypress.Commands.add('placeBet', (amount: number) => {
  cy.contains('Ставка').should('exist');
  cy.get('[data-testid="bet-amount-input"]').clear().type(amount.toString());
  cy.get('[data-testid="confirm-bet-button"]').click();
  cy.contains('Ваша ставка').should('exist');
  cy.contains(`${amount} очков`).should('exist');
});

// Custom command: Wait for media to load
Cypress.Commands.add('waitForMediaLoad', () => {
  cy.get('audio, video').should('exist');
  cy.get('audio, video').should('have.attr', 'src');
  cy.wait(2000); // Additional wait for media to be ready
});

// Custom command: Verify scoreboard
Cypress.Commands.add('verifyScoreboard', (expectedScores: Record<string, number>) => {
  cy.contains('Players').should('exist');
  cy.get('table tbody tr').should('have.length.at.least', Object.keys(expectedScores).length);
  
  Object.entries(expectedScores).forEach(([teamName, expectedScore]) => {
    cy.get('table tbody tr').contains(teamName).parent().within(() => {
      cy.get('td').last().should('contain', expectedScore);
    });
  });
});

// Custom command: Simulate network error
Cypress.Commands.add('simulateNetworkError', () => {
  cy.intercept('GET', '**/api/**', { statusCode: 500 }).as('networkError');
  cy.intercept('GET', '**/media/**', { statusCode: 500 }).as('mediaError');
});

// Custom command: Restore network
Cypress.Commands.add('restoreNetwork', () => {
  cy.intercept('GET', '**/api/**', { statusCode: 200 }).as('networkRestored');
  cy.intercept('GET', '**/media/**', { statusCode: 200 }).as('mediaRestored');
});

// Utility functions for common test operations
export const testUtils = {
  // Generate random room data
  generateRoomData: () => ({
    hostName: `Host ${Math.random().toString(36).substr(2, 9)}`,
    teamName: `Team ${Math.random().toString(36).substr(2, 9)}`,
    playerName: `Player ${Math.random().toString(36).substr(2, 9)}`,
  }),

  // Wait for WebSocket connection
  waitForWebSocket: () => {
    cy.window().then((win) => {
      return new Promise((resolve) => {
        if (win.socket && win.socket.connected) {
          resolve(true);
        } else {
          const checkConnection = () => {
            if (win.socket && win.socket.connected) {
              resolve(true);
            } else {
              setTimeout(checkConnection, 100);
            }
          };
          checkConnection();
        }
      });
    });
  },

  // Mock media assets for testing
  mockMediaAssets: (assets: any[]) => {
    cy.window().then((win) => {
      const mediaStore = win.__VUE_DEVTOOLS_GLOBAL_HOOK__.apps[0].config.globalProperties.$pinia._s.get('media');
      assets.forEach(asset => {
        mediaStore.assets[asset.id] = asset;
        mediaStore.prefetchedAssets.add(asset.id);
      });
    });
  },

  // Simulate time passage
  simulateTimePassage: (seconds: number) => {
    cy.clock();
    cy.tick(seconds * 1000);
  },

  // Get current score for a team
  getTeamScore: (teamName: string) => {
    return cy.get('table tbody tr').contains(teamName).parent().within(() => {
      cy.get('td').last().invoke('text').then((text) => {
        return parseInt(text.replace(/\D/g, ''), 10);
      });
    });
  },

  // Verify round history
  verifyRoundHistory: (expectedRounds: string[]) => {
    cy.get('[data-testid="round-history"]').should('exist');
    expectedRounds.forEach(roundType => {
      cy.contains(roundType).should('exist');
    });
  },

  // Clean up test data
  cleanup: () => {
    cy.clearLocalStorage();
    cy.clearCookies();
    cy.window().then((win) => {
      if (win.socket) {
        win.socket.disconnect();
      }
    });
  },
};

// Export for use in tests
export { apiBase, extractCode };
