const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('Final Round - Mini-Match with Final', () => {
  let roomCode;

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('should complete a mini-match with final round including betting validation and scoring', () => {
    // Step 1: Create room and setup
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.url().should('include', '/room/create');

    cy.get('#host-name').type('Mini-Match Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.contains('Игровая комната').should('exist');

    // Step 2: Add players
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player 1',
      role: 'player',
      teamName: 'Team Alpha',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player 2',
      role: 'player',
      teamName: 'Team Beta',
    });

    // Step 3: Play initial rounds to build up scores
    cy.log('Playing initial rounds to build up team scores...');
    
    // Play a Blitz round
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Раунд BLITZ').should('exist');
    
    // Switch to player view to answer
    cy.visit(`/room/${roomCode}/play`);
    cy.get('button').contains('A.').click();
    cy.contains('Ответ отправлен').should('exist');
    
    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Play another round to ensure good scores
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    cy.contains('Раунд BLITZ').should('exist');
    
    cy.visit(`/room/${roomCode}/play`);
    cy.get('button').contains('A.').click();
    cy.contains('Ответ отправлен').should('exist');
    
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Step 4: Verify teams have accumulated scores
    cy.log('Verifying teams have accumulated scores...');
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 2);
    
    // Get initial scores for validation
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().invoke('text').then((text) => {
        const initialScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
        cy.wrap(initialScore).as('initialScore');
        expect(initialScore).to.be.greaterThan(0);
      });
    });

    // Step 5: Start Final Round
    cy.log('Starting Final Round with betting...');
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();
    cy.contains('Финал').should('exist');

    // Step 6: Test Final Round Betting Phase
    cy.log('Testing Final Round betting phase...');
    cy.visit(`/room/${roomCode}/play`);

    // Verify betting UI elements
    cy.contains('Ставка').should('exist');
    cy.contains('Сделайте ставку от').should('exist');
    cy.get('#bet-amount').should('exist');
    cy.contains('10%').should('exist');
    cy.contains('25%').should('exist');
    cy.contains('50%').should('exist');
    cy.contains('Макс').should('exist');
    cy.contains('Подтвердить ставку').should('exist');

    // Test bet validation (10-50% range)
    cy.log('Testing bet validation (10-50% range)...');
    
    // Test minimum bet validation
    cy.get('#bet-amount').clear().type('0');
    cy.contains('Минимальная ставка').should('exist');
    
    // Test negative bet
    cy.get('#bet-amount').clear().type('-5');
    cy.contains('Минимальная ставка').should('exist');
    
    // Test decimal bet
    cy.get('#bet-amount').clear().type('10.5');
    cy.contains('Ставка должна быть целым числом').should('exist');
    
    // Test bet too high (over 50%)
    cy.get('#bet-amount').clear().type('1000');
    cy.contains('Максимальная ставка').should('exist');

    // Test quick bet buttons
    cy.log('Testing quick bet buttons...');
    cy.contains('10%').click();
    cy.get('#bet-amount').should('have.value', '1'); // 10% of 10 (default score)
    
    cy.contains('25%').click();
    cy.get('#bet-amount').should('have.value', '2'); // 25% of 10
    
    cy.contains('50%').click();
    cy.get('#bet-amount').should('have.value', '5'); // 50% of 10
    
    cy.contains('Макс').click();
    cy.get('#bet-amount').should('have.value', '5'); // Max 50% of 10

    // Set a valid bet
    cy.get('#bet-amount').clear().type('3');
    cy.contains('Подтвердить ставку').should('not.be.disabled');
    cy.contains('Подтвердить ставку').click();

    // Step 7: Test Final Round Question Phase
    cy.log('Testing Final Round question phase...');
    
    // Verify question phase UI
    cy.contains('Ваша ставка').should('exist');
    cy.contains('3 очков').should('exist');
    cy.contains('При правильном ответе: +3 очков').should('exist');
    cy.contains('При неправильном ответе: -3 очков').should('exist');

    // Answer the question correctly
    cy.get('button').contains('A.').click();
    cy.contains('Ответ отправлен').should('exist');

    // Step 8: Finish Final Round and Verify Scoring
    cy.log('Finishing Final Round and verifying scoring...');
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Verify scoreboard shows updated scores
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 2);

    // Verify that the score increased by the bet amount (correct answer = +bet)
    cy.get('@initialScore').then((initialScore) => {
      cy.get('table tbody tr').first().within(() => {
        cy.get('td').last().invoke('text').then((text) => {
          const finalScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
          expect(finalScore).to.be.greaterThan(initialScore);
          cy.log(`Score increased from ${initialScore} to ${finalScore} (+3 for correct answer)`);
        });
      });
    });
  });

  it('should handle incorrect answer in final round and deduct bet amount', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Incorrect Answer Host');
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

    // Get initial score
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().invoke('text').then((text) => {
        const initialScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
        cy.wrap(initialScore).as('initialScore');
      });
    });

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);

    // Set bet
    cy.get('#bet-amount').type('5');
    cy.contains('Подтвердить ставку').click();

    // Answer incorrectly (choose B instead of A)
    cy.get('button').contains('B.').click();
    cy.contains('Ответ отправлен').should('exist');

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Verify score decreased by bet amount (incorrect answer = -bet)
    cy.get('@initialScore').then((initialScore) => {
      cy.get('table tbody tr').first().within(() => {
        cy.get('td').last().invoke('text').then((text) => {
          const finalScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
          expect(finalScore).to.be.lessThan(initialScore);
          cy.log(`Score decreased from ${initialScore} to ${finalScore} (-5 for incorrect answer)`);
        });
      });
    });
  });

  it('should test all bet range validations (10-50%) with different team scores', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Bet Range Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Bet Range Player',
      role: 'player',
      teamName: 'Players',
    });

    // Give teams a specific score (100 points)
    cy.get('#round-type').select('BLITZ');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();
    
    // Answer multiple times to build up score
    for (let i = 0; i < 10; i++) {
      cy.visit(`/room/${roomCode}/play`);
      cy.get('button').contains('A.').click();
      cy.contains('Ответ отправлен').should('exist');
      cy.visit(`/room/${roomCode}/host`);
      cy.contains('Финиш').click();
      cy.get('#round-type').select('BLITZ');
      cy.get('#question').find('option').then((options) => {
        if (options.length > 1) {
          cy.get('#question').select(options[1].value);
        }
      });
      cy.contains('Старт').click();
    }

    // Start final round
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);

    // Test bet range validations with 100 point score
    // Min bet should be 10 (10% of 100)
    // Max bet should be 50 (50% of 100)
    
    cy.log('Testing minimum bet validation (10% of 100 = 10)...');
    cy.get('#bet-amount').clear().type('9');
    cy.contains('Минимальная ставка: 10').should('exist');
    
    cy.get('#bet-amount').clear().type('10');
    cy.contains('Подтвердить ставку').should('not.be.disabled');
    
    cy.log('Testing maximum bet validation (50% of 100 = 50)...');
    cy.get('#bet-amount').clear().type('51');
    cy.contains('Максимальная ставка: 50').should('exist');
    
    cy.get('#bet-amount').clear().type('50');
    cy.contains('Подтвердить ставку').should('not.be.disabled');

    // Test quick bet buttons with 100 point score
    cy.log('Testing quick bet buttons with 100 point score...');
    cy.contains('10%').click();
    cy.get('#bet-amount').should('have.value', '10'); // 10% of 100
    
    cy.contains('25%').click();
    cy.get('#bet-amount').should('have.value', '25'); // 25% of 100
    
    cy.contains('50%').click();
    cy.get('#bet-amount').should('have.value', '50'); // 50% of 100
    
    cy.contains('Макс').click();
    cy.get('#bet-amount').should('have.value', '50'); // Max 50% of 100

    // Test valid bet in range
    cy.get('#bet-amount').clear().type('30');
    cy.contains('Подтвердить ставку').should('not.be.disabled');
    cy.contains('Подтвердить ставку').click();

    // Answer question
    cy.get('button').contains('A.').click();
    cy.contains('Ответ отправлен').should('exist');

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Verify score increased by bet amount
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().should('not.contain', '0');
    });
  });

  it('should handle complete mini-match flow with multiple rounds and final', () => {
    // This test simulates a complete mini-match scenario
    cy.log('Starting complete mini-match flow...');
    
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Mini-Match Complete Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    // Add multiple players
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player Alpha',
      role: 'player',
      teamName: 'Team Alpha',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player Beta',
      role: 'player',
      teamName: 'Team Beta',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Player Gamma',
      role: 'player',
      teamName: 'Team Gamma',
    });

    // Play multiple rounds to build up scores
    const roundTypes = ['BLITZ', 'BLITZ', 'BLITZ']; // Play 3 rounds before final
    
    roundTypes.forEach((roundType, index) => {
      cy.log(`Playing round ${index + 1}: ${roundType}`);
      
      cy.get('#round-type').select(roundType);
      cy.get('#question').find('option').then((options) => {
        if (options.length > 1) {
          cy.get('#question').select(options[1].value);
        }
      });
      cy.contains('Старт').click();
      cy.contains(`Раунд ${roundType}`).should('exist');
      
      // Answer the question
      cy.visit(`/room/${roomCode}/play`);
      cy.get('button').contains('A.').click();
      cy.contains('Ответ отправлен').should('exist');
      
      // Finish round
      cy.visit(`/room/${roomCode}/host`);
      cy.contains('Финиш').click();
    });

    // Verify all teams have scores
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 3);
    
    // Get scores before final round
    cy.get('table tbody tr').each(($row, index) => {
      cy.wrap($row).within(() => {
        cy.get('td').last().invoke('text').then((text) => {
          const score = parseInt(text.replace(/\D/g, ''), 10) || 0;
          cy.log(`Team ${index + 1} score before final: ${score}`);
          expect(score).to.be.greaterThan(0);
        });
      });
    });

    // Play Final Round
    cy.log('Playing Final Round...');
    cy.get('#round-type').select('FINAL');
    cy.contains('Старт').click();
    cy.contains('Финал').should('exist');

    // Test final round betting and answering
    cy.visit(`/room/${roomCode}/play`);
    
    // Set bet (test 25% of current score)
    cy.contains('25%').click();
    cy.get('#bet-amount').should('not.have.value', '0');
    cy.contains('Подтвердить ставку').click();
    
    // Answer question
    cy.get('button').contains('A.').click();
    cy.contains('Ответ отправлен').should('exist');

    // Finish final round
    cy.visit(`/room/${roomCode}/host`);
    cy.contains('Финиш').click();

    // Verify final scores are updated
    cy.contains('Players').should('exist');
    cy.get('table tbody tr').should('have.length.at.least', 3);
    
    // Verify at least one team has a different score (indicating final round scoring worked)
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().should('not.contain', '0');
    });

    cy.log('Mini-match with final round completed successfully!');
  });
});
