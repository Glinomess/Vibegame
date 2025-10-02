const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('Happy path', () => {
  it('host creates room, player joins, blitz + melody', () => {
    cy.visit('/');

    cy.contains('������� �������').click();
    cy.url().should('include', '/room/create');

    cy.get('#host-name').type('Host Tester');
    cy.get('#team-name').type('Hosts');
    cy.contains('������� �������').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        const code = extractCode(url);
        cy.wrap(code).as('roomCode');
      });

    cy.contains('��� �㭤�').should('exist');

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

    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('����').click();
    cy.contains('��㭤 BLITZ').should('exist');
    cy.contains('��⠫���').should('exist');
    cy.contains('�⮯').click();

    cy.get('#round-type').select('MELODY');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('����').click();
    cy.get('audio').should('exist');
    cy.contains('�⮯').click();

    cy.contains('Players').should('exist');
  });
});
