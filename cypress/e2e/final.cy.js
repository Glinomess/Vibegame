const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('Final Round', () => {
  it('plays final round with betting and blitz question', () => {
    cy.visit('/');

    // Host creates room
    cy.contains('Создать комнату').click();
    cy.url().should('include', '/room/create');

    cy.get('#host-name').type('Final Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        const code = extractCode(url);
        cy.wrap(code).as('roomCode');
      });

    cy.contains('Игровая комната').should('exist');

    // Player joins
    cy.get('@roomCode').then((code) => {
      cy.request('POST', `${apiBase}/api/rooms/${code}/join`, {
        name: 'Final Player',
        role: 'player',
        teamName: 'Players',
      });

      cy.visit(`/room/${code}/lobby`);
      cy.contains('Players', { timeout: 10000 }).should('exist');
      cy.visit(`/room/${code}/host`);
    });

    // Give teams some initial score
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Раунд BLITZ').should('exist');
    cy.contains('Финиш').click();

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();
    cy.contains('Финал').should('exist');

    // Switch to player view
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/play`);
    });

    // Test betting phase
    cy.contains('Ставка').should('exist');
    cy.contains('Сделайте ставку от').should('exist');
    
    // Test bet validation
    cy.get('#bet-amount').type('0');
    cy.contains('Минимальная ставка').should('exist');
    
    // Set valid bet
    cy.get('#bet-amount').clear().type('10');
    cy.contains('Подтвердить ставку').click();
    
    // Test question phase
    cy.contains('Ваша ставка').should('exist');
    cy.contains('10 очков').should('exist');
    cy.contains('При правильном ответе: +10 очков').should('exist');
    cy.contains('При неправильном ответе: -10 очков').should('exist');

    // Answer the question
    cy.get('button').contains('A.').click();
    cy.contains('Ответ отправлен').should('exist');

    // Switch back to host view to finish round
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/host`);
    });
    cy.contains('Финиш').click();

    // Verify scoreboard shows updated scores
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 2);
  });

  it('validates bet range and shows error messages', () => {
    cy.visit('/');

    // Host creates room
    cy.contains('Создать комнату').click();
    cy.url().should('include', '/room/create');

    cy.get('#host-name').type('Validation Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        const code = extractCode(url);
        cy.wrap(code).as('roomCode');
      });

    // Player joins
    cy.get('@roomCode').then((code) => {
      cy.request('POST', `${apiBase}/api/rooms/${code}/join`, {
        name: 'Validation Player',
        role: 'player',
        teamName: 'Players',
      });

      cy.visit(`/room/${code}/lobby`);
      cy.contains('Players', { timeout: 10000 }).should('exist');
      cy.visit(`/room/${code}/host`);
    });

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    // Switch to player view
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/play`);
    });

    // Test bet validation
    cy.contains('Ставка').should('exist');
    
    // Test negative bet
    cy.get('#bet-amount').type('-5');
    cy.contains('Минимальная ставка').should('exist');
    
    // Test bet too high
    cy.get('#bet-amount').clear().type('1000');
    cy.contains('Максимальная ставка').should('exist');
    
    // Test decimal bet
    cy.get('#bet-amount').clear().type('10.5');
    cy.contains('Ставка должна быть целым числом').should('exist');
    
    // Test valid bet
    cy.get('#bet-amount').clear().type('5');
    cy.contains('Подтвердить ставку').should('not.be.disabled');
  });

  it('tests quick bet buttons', () => {
    cy.visit('/');

    // Host creates room
    cy.contains('Создать комнату').click();
    cy.url().should('include', '/room/create');

    cy.get('#host-name').type('Quick Bet Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        const code = extractCode(url);
        cy.wrap(code).as('roomCode');
      });

    // Player joins
    cy.get('@roomCode').then((code) => {
      cy.request('POST', `${apiBase}/api/rooms/${code}/join`, {
        name: 'Quick Bet Player',
        role: 'player',
        teamName: 'Players',
      });

      cy.visit(`/room/${code}/lobby`);
      cy.contains('Players', { timeout: 10000 }).should('exist');
      cy.visit(`/room/${code}/host`);
    });

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    // Switch to player view
    cy.get('@roomCode').then((code) => {
      cy.visit(`/room/${code}/play`);
    });

    // Test quick bet buttons
    cy.contains('10%').click();
    cy.get('#bet-amount').should('have.value', '1'); // 10% of 10 (default score)
    
    cy.contains('25%').click();
    cy.get('#bet-amount').should('have.value', '2'); // 25% of 10
    
    cy.contains('50%').click();
    cy.get('#bet-amount').should('have.value', '5'); // 50% of 10
    
    cy.contains('Макс').click();
    cy.get('#bet-amount').should('have.value', '5'); // Max 50% of 10
  });
});

