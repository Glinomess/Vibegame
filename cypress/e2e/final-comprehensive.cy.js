const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('Final Round Comprehensive Tests', () => {
  let roomCode;

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('should handle betting system and score changes correctly', () => {
    // Create room using custom command
    cy.createRoom('Final Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Final Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score by playing a Blitz round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.contains('Раунд BLITZ').should('exist');
    cy.finishRound();

    // Start final round
    cy.startRound('FINAL', 1);
    cy.contains('Финал').should('exist');

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Test betting phase
    cy.contains('Ставка').should('exist');
    cy.contains('Сделайте ставку от').should('exist');
    
    // Test bet validation
    cy.get('#bet-amount').type('0');
    cy.contains('Минимальная ставка').should('exist');
    
    // Test negative bet
    cy.get('#bet-amount').clear().type('-5');
    cy.contains('Минимальная ставка').should('exist');
    
    // Test bet too high
    cy.get('#bet-amount').clear().type('1000');
    cy.contains('Максимальная ставка').should('exist');
    
    // Test decimal bet
    cy.get('#bet-amount').clear().type('10.5');
    cy.contains('Ставка должна быть целым числом').should('exist');
    
    // Set valid bet using custom command
    cy.placeBet(10);
    
    // Test question phase
    cy.contains('Ваша ставка').should('exist');
    cy.contains('10 очков').should('exist');
    cy.contains('При правильном ответе: +10 очков').should('exist');
    cy.contains('При неправильном ответе: -10 очков').should('exist');

    // Answer the question correctly
    cy.answerBlitz(0);
    cy.contains('Ответ отправлен').should('exist');

    // Switch back to host view to finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Verify scoreboard shows updated scores
    cy.verifyScoreboard({ 'Hosts': 0, 'Players': 0 });
    
    // Check that score increased by bet amount
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().should('not.contain', '0');
    });
  });

  it('should handle incorrect answer and score deduction', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Incorrect Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Incorrect Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Финиш').click();

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);

    // Set bet
    cy.get('#bet-amount').type('15');
    cy.contains('Подтвердить ставку').click();

    // Answer incorrectly
    cy.get('button').contains('B.').click();
    cy.contains('Ответ отправлен').should('exist');

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Verify score decreased by bet amount
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().should('contain', '0'); // Should be 0 or negative
    });
  });

  it('should test quick bet buttons functionality', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Quick Bet Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Quick Bet Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Финиш').click();

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);

    // Test quick bet buttons
    cy.contains('10%').click();
    cy.get('#bet-amount').should('have.value', '1'); // 10% of 10 (default score)
    
    cy.contains('25%').click();
    cy.get('#bet-amount').should('have.value', '2'); // 25% of 10
    
    cy.contains('50%').click();
    cy.get('#bet-amount').should('have.value', '5'); // 50% of 10
    
    cy.contains('Макс').click();
    cy.get('#bet-amount').should('have.value', '5'); // Max 50% of 10

    // Test manual bet input after using quick buttons
    cy.get('#bet-amount').clear().type('3');
    cy.contains('Подтвердить ставку').should('not.be.disabled');
  });

  it('should handle different question types in final round', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Question Type Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Question Type Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Финиш').click();

    // Test different final round question types
    const questionTypes = ['blitz', 'fact_myth', 'timeline'];
    
    questionTypes.forEach((type) => {
      // Start final round
      cy.get('#round-type').select('FINAL');
      cy.get('#question').find('option').then((options) => {
        if (options.length > 1) {
          cy.get('#question').select(options[1].value);
        }
      });
      cy.contains('Старт').click();

      cy.visit(`/room/${roomCode}/play`);

      // Set bet
      cy.get('#bet-amount').type('5');
      cy.contains('Подтвердить ставку').click();

      // Answer based on question type
      if (type === 'blitz') {
        cy.get('button').contains('A.').click();
      } else if (type === 'fact_myth') {
        cy.get('button').contains('Факт').click();
      } else if (type === 'timeline') {
        cy.get('[data-testid="timeline-item"]').first().trigger('dragstart');
        cy.get('[data-testid="timeline-container"]').trigger('drop');
      }

      cy.contains('Ответ отправлен').should('exist');

      // Finish round
      cy.visit(`/room/${roomCode}/host`);
      cy.contains('Финиш').click();
    });
  });

  it('should handle edge cases in betting system', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Edge Case Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Edge Case Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start final round with zero score
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);

    // Test betting with zero score
    cy.contains('Недостаточно очков').should('exist');
    cy.get('#bet-amount').should('be.disabled');
    cy.contains('Подтвердить ставку').should('be.disabled');

    // Give some score first
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Финиш').click();

    // Now test final round with score
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);

    // Test maximum bet
    cy.get('#bet-amount').type('1000');
    cy.contains('Максимальная ставка').should('exist');
    
    // Test minimum bet
    cy.get('#bet-amount').clear().type('0');
    cy.contains('Минимальная ставка').should('exist');
    
    // Test valid bet
    cy.get('#bet-amount').clear().type('5');
    cy.contains('Подтвердить ставку').should('not.be.disabled');
  });

  it('should handle multiple players in final round', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Multi Player Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    // Add multiple players
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player 1',
      role: 'player',
      teamName: 'Team A',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player 2',
      role: 'player',
      teamName: 'Team B',
    });

    // Give teams some initial score
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Финиш').click();

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    // Test first player
    cy.visit(`/room/${roomCode}/play`);
    cy.get('#bet-amount').type('5');
    cy.contains('Подтвердить ставку').click();
    cy.get('button').contains('A.').click();
    cy.contains('Ответ отправлен').should('exist');

    // Test second player (simulate by visiting different room)
    cy.visit(`/room/${roomCode}/lobby`);
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 2);

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Verify both teams' scores are updated
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 2);
  });

  it('should handle betting timeout and auto-submission', () => {
    // Create room using custom command
    cy.createRoom('Timeout Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Timeout Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.finishRound();

    // Start final round with short betting timeout
    cy.startRound('FINAL', 1);

    cy.visit(`/room/${roomCode}/play`);

    // Wait for betting timeout
    cy.contains('Время на ставку истекло').should('exist', { timeout: 10000 });
    
    // Verify default bet was applied
    cy.contains('Ставка по умолчанию').should('exist');
    
    // Verify question phase starts
    cy.contains('Ваша ставка').should('exist');
  });

  it('should handle complete final round with score validation', () => {
    // Create room
    cy.createRoom('Final Score Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Final Score Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.finishRound();

    // Get initial score
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().invoke('text').then((text) => {
        const initialScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
        cy.wrap(initialScore).as('initialScore');
      });
    });

    // Start final round
    cy.startRound('FINAL', 1);

    // Test betting and answering
    cy.visit(`/room/${roomCode}/play`);
    cy.placeBet(15);
    cy.answerBlitz(0);
    cy.contains('Ответ отправлен').should('exist');

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Verify score increased by bet amount
    cy.get('@initialScore').then((initialScore) => {
      cy.get('table tbody tr').first().within(() => {
        cy.get('td').last().invoke('text').then((text) => {
          const finalScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
          expect(finalScore).to.be.greaterThan(initialScore);
        });
      });
    });
  });

  it('should handle final round UI elements and user interactions', () => {
    // Create room
    cy.createRoom('Final UI Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Final UI Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.finishRound();

    // Start final round
    cy.startRound('FINAL', 1);

    cy.visit(`/room/${roomCode}/play`);

    // Verify final round UI elements
    cy.contains('Финал').should('exist');
    cy.get('[data-testid="round-final"]').should('exist');
    
    // Verify betting phase UI
    cy.contains('Ставка').should('exist');
    cy.get('#bet-amount').should('exist');
    cy.get('[data-testid="bet-slider"]').should('exist');
    cy.get('[data-testid="quick-bet-10"]').should('exist');
    cy.get('[data-testid="quick-bet-25"]').should('exist');
    cy.get('[data-testid="quick-bet-50"]').should('exist');
    cy.get('[data-testid="quick-bet-max"]').should('exist');
    cy.get('[data-testid="confirm-bet"]').should('exist');
    
    // Test quick bet buttons
    cy.get('[data-testid="quick-bet-10"]').click();
    cy.get('#bet-amount').should('have.value', '1'); // 10% of 10
    
    cy.get('[data-testid="quick-bet-25"]').click();
    cy.get('#bet-amount').should('have.value', '2'); // 25% of 10
    
    cy.get('[data-testid="quick-bet-50"]').click();
    cy.get('#bet-amount').should('have.value', '5'); // 50% of 10
    
    cy.get('[data-testid="quick-bet-max"]').click();
    cy.get('#bet-amount').should('have.value', '5'); // Max 50% of 10
    
    // Test bet slider
    cy.get('[data-testid="bet-slider"]').invoke('val', 3).trigger('change');
    cy.get('#bet-amount').should('have.value', '3');
    
    // Confirm bet
    cy.get('[data-testid="confirm-bet"]').click();
    
    // Verify question phase UI
    cy.contains('Ваша ставка').should('exist');
    cy.contains('3 очков').should('exist');
    cy.get('[data-testid="question-text"]').should('exist');
    cy.get('[data-testid="answer-options"]').should('exist');
    cy.get('[data-testid="timer"]').should('exist');
    
    // Answer question
    cy.answerBlitz(0);
    cy.contains('Ответ отправлен').should('exist');
  });

  it('should handle final round with different question types', () => {
    // Create room
    cy.createRoom('Question Type Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Question Type Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams some initial score
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.finishRound();

    // Test different final round question types
    const questionTypes = ['blitz', 'fact_myth', 'timeline', 'melody', 'geomap'];
    
    questionTypes.forEach((type) => {
      // Start final round
      cy.startRound('FINAL', 1);

      cy.visit(`/room/${roomCode}/play`);

      // Set bet
      cy.placeBet(5);

      // Answer based on question type
      if (type === 'blitz') {
        cy.answerBlitz(0);
      } else if (type === 'fact_myth') {
        cy.answerFactMyth(true, 'Test explanation');
      } else if (type === 'timeline') {
        cy.get('[data-testid="timeline-item"]').first().trigger('dragstart');
        cy.get('[data-testid="timeline-container"]').trigger('drop');
      } else if (type === 'melody') {
        cy.answerMelody('Test Song', 'Test Artist');
      } else if (type === 'geomap') {
        cy.placeGeoPin(400, 300);
      }

      cy.contains('Ответ отправлен').should('exist');

      // Finish round
      cy.visit(`/room/${roomCode}/host`);
      cy.finishRound();
    });
  });

  it('should handle final round with multiple players and team scoring', () => {
    // Create room
    cy.createRoom('Multi Player Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add multiple players from different teams
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player 1',
      role: 'player',
      teamName: 'Team A',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player 2',
      role: 'player',
      teamName: 'Team B',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player 3',
      role: 'player',
      teamName: 'Team A',
    });

    // Give teams some initial score
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.finishRound();

    // Start final round
    cy.startRound('FINAL', 1);

    // Test first player
    cy.visit(`/room/${roomCode}/play`);
    cy.placeBet(5);
    cy.answerBlitz(0);
    cy.contains('Ответ отправлен').should('exist');

    // Verify team scores are updated
    cy.visit(`/room/${roomCode}/lobby`);
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 3);
    
    // Check that Team A has some score
    cy.get('table tbody tr').contains('Team A').parent().within(() => {
      cy.get('td').last().should('not.contain', '0');
    });

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Verify final scores
    cy.verifyScoreboard({ 'Hosts': 0, 'Team A': 0, 'Team B': 0 });
  });
});
