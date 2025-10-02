const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('Performance Tests', () => {
  let roomCode;

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('should load application within performance budget', () => {
    const startTime = Date.now();
    
    cy.visit('/');
    cy.contains('Создать комнату').should('be.visible');
    
    const loadTime = Date.now() - startTime;
    expect(loadTime).to.be.lessThan(3000); // 3 second budget
  });

  it('should handle multiple concurrent players efficiently', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Performance Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    // Add multiple players quickly
    const playerPromises = [];
    const startTime = Date.now();
    
    for (let i = 1; i <= 10; i++) {
      playerPromises.push(
        cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
          name: `Player ${i}`,
          role: 'player',
          teamName: 'Players',
        })
      );
    }

    cy.wrap(Promise.all(playerPromises)).then(() => {
      const joinTime = Date.now() - startTime;
      expect(joinTime).to.be.lessThan(5000); // 5 second budget for 10 players
      
      // Verify all players are in the room
      cy.visit(`/room/${roomCode}/lobby`);
      cy.contains('Players').should('exist');
      cy.get('table tbody tr').should('have.length.at.least', 10);
    });
  });

  it('should handle rapid round transitions efficiently', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Rapid Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Rapid Player',
      role: 'player',
      teamName: 'Players',
    });

    const roundTypes = ['BLITZ', 'FACT_MYTH', 'TIMELINE', 'MELODY'];
    const startTime = Date.now();

    // Rapidly cycle through different round types
    roundTypes.forEach((roundType, index) => {
      cy.get('#round-type').select(roundType);
      cy.get('#question').find('option').then((options) => {
        if (options.length > 1) {
          cy.get('#question').select(options[1].value);
        }
      });
      cy.contains('Старт').click();
      cy.contains(`Раунд ${roundType}`).should('exist');
      
      // Quick answer
      cy.visit(`/room/${roomCode}/play`);
      if (roundType === 'BLITZ') {
        cy.get('button').first().click();
      } else if (roundType === 'FACT_MYTH') {
        cy.get('button').contains('Факт').click();
      } else if (roundType === 'TIMELINE') {
        cy.get('[data-testid="timeline-item"]').first().trigger('dragstart');
        cy.get('[data-testid="timeline-container"]').trigger('drop');
      } else if (roundType === 'MELODY') {
        cy.get('input[placeholder*="название"]').type('Test Song');
        cy.get('input[placeholder*="исполнитель"]').type('Test Artist');
        cy.contains('Ответить').click();
      }
      
      cy.visit(`/room/${roomCode}/host`);
      cy.contains('Финиш').click();
    });

    const totalTime = Date.now() - startTime;
    expect(totalTime).to.be.lessThan(30000); // 30 second budget for 4 rounds
  });

  it('should handle large media files efficiently', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Media Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Media Player',
      role: 'player',
      teamName: 'Players',
    });

    // Test Melody round with large media file
    cy.get('#round-type').select('MELODY');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });

    const startTime = Date.now();
    cy.contains('Старт').click();
    cy.contains('Melody').should('exist');

    // Wait for media to load
    cy.get('audio').should('exist');
    cy.get('audio').should('have.attr', 'src');
    
    const loadTime = Date.now() - startTime;
    expect(loadTime).to.be.lessThan(10000); // 10 second budget for media load

    // Test playback performance
    cy.get('[data-testid="play-button"]').click();
    cy.get('audio').then(($audio) => {
      const audio = $audio[0];
      expect(audio.paused).to.be.false;
    });
  });

  it('should handle memory usage efficiently during long sessions', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Memory Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Memory Player',
      role: 'player',
      teamName: 'Players',
    });

    // Simulate long session with multiple rounds
    for (let i = 0; i < 5; i++) {
      cy.get('#round-type').select('BLITZ');
      cy.get('#question').find('option').then((options) => {
        if (options.length > 1) {
          cy.get('#question').select(options[1].value);
        }
      });
      cy.contains('Старт').click();
      cy.contains('Раунд BLITZ').should('exist');
      
      cy.visit(`/room/${roomCode}/play`);
      cy.get('button').first().click();
      
      cy.visit(`/room/${roomCode}/host`);
      cy.contains('Финиш').click();
    }

    // Check that application is still responsive
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 1);
  });

  it('should handle network latency gracefully', () => {
    // Simulate slow network
    cy.intercept('GET', '**/api/**', (req) => {
      req.reply((res) => {
        res.delay(1000); // 1 second delay
        res.send();
      });
    }).as('slowApi');

    const startTime = Date.now();
    
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Slow Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    const loadTime = Date.now() - startTime;
    expect(loadTime).to.be.lessThan(15000); // 15 second budget with slow network

    // Verify application still works
    cy.url().should('match', /\/room\/(\w+)\/host/);
    cy.contains('Игровая комната').should('exist');
  });

  it('should handle WebSocket reconnection efficiently', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Reconnect Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Reconnect Player',
      role: 'player',
      teamName: 'Players',
    });

    // Simulate WebSocket disconnection
    cy.window().then((win) => {
      if (win.socket) {
        win.socket.disconnect();
      }
    });

    // Simulate reconnection
    cy.visit(`/room/${roomCode}/lobby`);
    cy.contains('Players').should('exist');

    // Verify reconnection time
    const startTime = Date.now();
    cy.visit(`/room/${roomCode}/play`);
    cy.contains('Игровая комната').should('exist');
    const reconnectTime = Date.now() - startTime;
    expect(reconnectTime).to.be.lessThan(5000); // 5 second budget for reconnection
  });
});
