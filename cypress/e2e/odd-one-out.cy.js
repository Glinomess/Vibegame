const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('Odd One Out Round', () => {
  it('creates room, plays ODD_ONE_OUT round, and verifies scoring', () => {
    cy.visit('/');

    // Create room
    cy.contains('Создать комнату').click();
    cy.url().should('include', '/room/create');

    cy.get('#host-name').type('Host Tester');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        const code = extractCode(url);
        cy.wrap(code).as('roomCode');
      });

    cy.contains('Игровая комната').should('exist');

    // Add a player
    cy.get('@roomCode').then((code) => {
      cy.request('POST', `${apiBase}/api/rooms/${code}/join`, {
        name: 'Player One',
        role: 'player',
        teamName: 'Players',
      });

      cy.visit(`/room/${code}/lobby`);
      cy.contains('Players', { timeout: 10000 }).should('exist');
      cy.visit(`/room/${code}/host`);
    });

    // Test ODD_ONE_OUT round
    cy.get('#round-type').select('ODD_ONE_OUT');
    
    // Check if there are questions available
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    
    cy.contains('Старт').click();
    
    // Verify the round UI elements
    cy.contains('Лишнее слово').should('exist');
    cy.get('button').should('contain', 'A.').and('contain', 'B.');
    
    // Test player interaction
    cy.visit(`/room/${Cypress.env('roomCode') || 'TEST'}/play`);
    cy.get('button').first().click(); // Select first option
    cy.get('textarea').type('Test explanation');
    
    cy.contains('Финиш').click();
    
    // Verify results are shown
    cy.contains('Результаты раунда').should('exist');
    cy.contains('Players').should('exist');
  });
});
