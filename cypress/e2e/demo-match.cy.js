const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('Demo Match - Complete Game Flow', () => {
  let roomCode;
  let hostSocket;
  let player1Socket;
  let player2Socket;

  beforeEach(() => {
    // Reset any existing state
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  afterEach(() => {
    // Clean up sockets if they exist
    if (hostSocket) hostSocket.disconnect();
    if (player1Socket) player1Socket.disconnect();
    if (player2Socket) player2Socket.disconnect();
  });

  it('should complete full demo match: create room → 2 players → Blitz → Fact/Myth → Timeline → final score', () => {
    // Step 1: Host creates room using custom command
    cy.createRoom('Demo Host', 'Hosts').then((code) => {
      roomCode = code;
      cy.wrap(roomCode).as('roomCode');
    });

    cy.contains('Игровая комната').should('exist');
    cy.get('[data-testid="room-code"]').should('contain', roomCode);

    // Step 2: Add two players via API
    cy.get('@roomCode').then((code) => {
      // Add Player 1
      cy.request('POST', `${apiBase}/api/rooms/${code}/join`, {
        name: 'Player One',
        role: 'player',
        teamName: 'Players',
      });

      // Add Player 2
      cy.request('POST', `${apiBase}/api/rooms/${code}/join`, {
        name: 'Player Two',
        role: 'player',
        teamName: 'Players',
      });

      // Verify players are in the room
      cy.visit(`/room/${code}/lobby`);
      cy.contains('Players', { timeout: 10000 }).should('exist');
      cy.get('table tbody tr').should('have.length.at.least', 2);
      cy.contains('Player One').should('exist');
      cy.contains('Player Two').should('exist');
    });

    // Step 3: Start Blitz Round
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/host`);
    });

    cy.startRound('BLITZ', 1);
    cy.contains('Раунд BLITZ').should('exist');
    cy.contains('Финиш').should('exist');

    // Simulate player answering Blitz question
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/play`);
    });
    cy.answerBlitz(0); // Select first option
    cy.contains('Ответ отправлен').should('exist');

    // Finish Blitz round
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/host`);
    });
    cy.finishRound();

    // Step 4: Start Fact/Myth Round
    cy.startRound('FACT_MYTH', 1);
    cy.contains('Fact or Myth').should('exist');

    // Simulate player answering Fact/Myth question
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/play`);
    });
    cy.answerFactMyth(true, 'This is a test explanation');
    cy.contains('Ответ отправлен').should('exist');

    // Finish Fact/Myth round
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/host`);
    });
    cy.finishRound();

    // Step 5: Start Timeline Round
    cy.startRound('TIMELINE', 1);
    cy.contains('Timeline').should('exist');

    // Simulate player answering Timeline question
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/play`);
    });
    // Drag and drop timeline items (simplified for test)
    cy.get('[data-testid="timeline-item"]').first().trigger('dragstart');
    cy.get('[data-testid="timeline-container"]').trigger('drop');
    cy.contains('Ответ отправлен').should('exist');

    // Finish Timeline round
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/host`);
    });
    cy.finishRound();

    // Step 6: Verify final scoreboard
    cy.verifyScoreboard({ 'Hosts': 0, 'Players': 0 }); // Both teams should have some score
    
    // Check that scores have been updated
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().should('not.contain', '0'); // Score should not be 0
    });

    // Verify all rounds were completed
    cy.get('[data-testid="round-history"]').should('exist');
    cy.contains('BLITZ').should('exist');
    cy.contains('FACT_MYTH').should('exist');
    cy.contains('TIMELINE').should('exist');
  });

  it('should handle player disconnection and reconnection during demo match', () => {
    // Create room and add players
    cy.visit('/');
    cy.get('[data-testid="create-room-button"]').click();
    cy.get('[data-testid="host-name-input"]').type('Reconnection Host');
    cy.get('[data-testid="team-name-input"]').type('Hosts');
    cy.get('[data-testid="create-room-submit"]').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    // Add players
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Reconnecting Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start a round
    cy.get('[data-testid="round-type-select"]').select('BLITZ');
    cy.get('[data-testid="question-select"]').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('[data-testid="question-select"]').select(options[1].value);
      }
    });
    cy.get('[data-testid="start-round-button"]').click();

    // Simulate player disconnection by visiting different page
    cy.visit('/');
    
    // Simulate reconnection by joining the room again
    cy.visit(`/room/${roomCode}/lobby`);
    cy.contains('Players').should('exist');
    cy.contains('Reconnecting Player').should('exist');

    // Verify round is still active
    cy.visit(`/room/${roomCode}/play`);
    cy.contains('Раунд BLITZ').should('exist');
  });

  it('should show proper error handling for invalid room codes', () => {
    // Try to access non-existent room
    cy.visit('/room/INVALID/lobby', { failOnStatusCode: false });
    cy.contains('Комната не найдена').should('exist');
    
    // Try to access room with invalid format
    cy.visit('/room/123/lobby', { failOnStatusCode: false });
    cy.contains('Неверный код комнаты').should('exist');
  });

  it('should handle concurrent players joining during demo match', () => {
    // Create room using custom command
    cy.createRoom('Concurrent Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add multiple players simultaneously
    const playerPromises = [];
    for (let i = 1; i <= 5; i++) {
      playerPromises.push(
        cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
          name: `Player ${i}`,
          role: 'player',
          teamName: 'Players',
        })
      );
    }

    // Wait for all players to join
    cy.wrap(Promise.all(playerPromises)).then(() => {
      cy.visit(`/room/${roomCode}/lobby`);
      cy.contains('Players').should('exist');
      cy.get('table tbody tr').should('have.length.at.least', 5);
    });

    // Start a round with multiple players
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);

    // Verify all players can participate
    cy.visit(`/room/${roomCode}/play`);
    cy.contains('Раунд BLITZ').should('exist');
    cy.answerBlitz(0);
    cy.contains('Ответ отправлен').should('exist');
  });

  it('should handle complete demo match with score validation', () => {
    // Create room and add players
    cy.createRoom('Score Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add players
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Score Player 1',
      role: 'player',
      teamName: 'Players',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Score Player 2',
      role: 'player',
      teamName: 'Players',
    });

    // Get initial scores
    cy.visit(`/room/${roomCode}/lobby`);
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().invoke('text').then((text) => {
        const initialScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
        cy.wrap(initialScore).as('initialScore');
      });
    });

    // Complete Blitz round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.visit(`/room/${roomCode}/play`);
    cy.answerBlitz(0);
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Complete Fact/Myth round
    cy.startRound('FACT_MYTH', 1);
    cy.visit(`/room/${roomCode}/play`);
    cy.answerFactMyth(true, 'Test explanation');
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Complete Timeline round
    cy.startRound('TIMELINE', 1);
    cy.visit(`/room/${roomCode}/play`);
    cy.get('[data-testid="timeline-item"]').first().trigger('dragstart');
    cy.get('[data-testid="timeline-container"]').trigger('drop');
    cy.contains('Ответ отправлен').should('exist');
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Verify scores have increased
    cy.get('@initialScore').then((initialScore) => {
      cy.get('table tbody tr').first().within(() => {
        cy.get('td').last().invoke('text').then((text) => {
          const finalScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
          expect(finalScore).to.be.greaterThan(initialScore);
        });
      });
    });

    // Verify round history
    cy.get('[data-testid="round-history"]').should('exist');
    cy.contains('BLITZ').should('exist');
    cy.contains('FACT_MYTH').should('exist');
    cy.contains('TIMELINE').should('exist');
  });

  it('should handle demo match with different question types and validate UI elements', () => {
    // Create room
    cy.createRoom('UI Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'UI Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Test Blitz round UI
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('BLITZ', 1);
    cy.visit(`/room/${roomCode}/play`);
    
    // Verify Blitz UI elements
    cy.contains('Раунд BLITZ').should('exist');
    cy.get('[data-testid="question-text"]').should('exist');
    cy.get('[data-testid="answer-options"]').should('exist');
    cy.get('button').should('have.length.at.least', 2); // At least 2 answer options
    cy.get('[data-testid="timer"]').should('exist');
    
    cy.answerBlitz(0);
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Test Fact/Myth round UI
    cy.startRound('FACT_MYTH', 1);
    cy.visit(`/room/${roomCode}/play`);
    
    // Verify Fact/Myth UI elements
    cy.contains('Fact or Myth').should('exist');
    cy.get('button').contains('Факт').should('exist');
    cy.get('button').contains('Миф').should('exist');
    cy.get('textarea').should('exist');
    cy.get('[data-testid="explanation-label"]').should('exist');
    
    cy.answerFactMyth(false, 'This is a myth explanation');
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Test Timeline round UI
    cy.startRound('TIMELINE', 1);
    cy.visit(`/room/${roomCode}/play`);
    
    // Verify Timeline UI elements
    cy.contains('Timeline').should('exist');
    cy.get('[data-testid="timeline-container"]').should('exist');
    cy.get('[data-testid="timeline-item"]').should('have.length.at.least', 2);
    cy.get('[data-testid="submit-timeline"]').should('exist');
    
    cy.get('[data-testid="timeline-item"]').first().trigger('dragstart');
    cy.get('[data-testid="timeline-container"]').trigger('drop');
    cy.contains('Ответ отправлен').should('exist');
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();
  });
});
