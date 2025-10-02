describe('Common Link Round - DoD Compliance', () => {
  let roomCode;
  const apiBase = Cypress.env('API_BASE') || 'http://localhost:3001';

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('should complete a Common Link round with correct scoring (+15 without hint, +10 with hint)', function() {
    // Create room using custom command
    cy.createRoom('Common Link Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Common Link Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30'); // 30 seconds
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Verify round elements are present
    cy.get('[data-cy="round-title"]').should('contain', 'Common Link');
    cy.get('[data-cy="question-text"]').should('be.visible');
    cy.get('[data-cy="items-container"]').should('be.visible');
    cy.get('[data-cy="answer-input"]').should('be.visible');
    cy.get('[data-cy="hint-button"]').should('be.visible');
    cy.get('[data-cy="submit-button"]').should('be.visible');
    
    // Check timer is running
    cy.get('[data-cy="timer-text"]').should('be.visible');
    
    // Test correct answer without hint (+15 points)
    cy.get('[data-cy="answer-input"]').type('домашние животные');
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify results
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="result-card"]').should('have.class', 'correct');
    cy.get('[data-cy="score-value"]').should('contain', '+15'); // DoD: +15 for correct answer
  });

  it('should handle hint usage correctly (+10 points with hint)', function() {
    // Create room
    cy.createRoom('Hint Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Hint Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30');
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Test hint functionality
    cy.get('[data-cy="hint-button"]').click();
    cy.get('[data-cy="hint-display"]').should('be.visible');
    cy.get('[data-cy="hint-content"]').should('not.be.empty');
    
    // Submit correct answer after using hint
    cy.get('[data-cy="answer-input"]').type('домашние животные');
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify results with hint penalty
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="result-card"]').should('have.class', 'correct');
    cy.get('[data-cy="score-value"]').should('contain', '+10'); // DoD: +10 with hint (+15 - 5)
  });

  it('should handle incorrect answer (0 points)', function() {
    // Create room
    cy.createRoom('Incorrect Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Incorrect Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30');
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Submit incorrect answer
    cy.get('[data-cy="answer-input"]').type('неправильный ответ');
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify results
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="result-card"]').should('have.class', 'incorrect');
    cy.get('[data-cy="score-value"]').should('contain', '0'); // DoD: 0 points for incorrect
  });

  it('should accept synonyms as correct answers', function() {
    // Create room
    cy.createRoom('Synonym Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Synonym Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30');
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Submit synonym answer (testing normalization)
    cy.get('[data-cy="answer-input"]').type('животные'); // synonym for "домашние животные"
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify results
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="result-card"]').should('have.class', 'correct');
    cy.get('[data-cy="score-value"]').should('contain', '+15'); // DoD: +15 for correct answer
  });

  it('should handle case insensitive answers and whitespace normalization', function() {
    // Create room
    cy.createRoom('Normalization Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Normalization Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30');
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Submit answer with extra whitespace and mixed case
    cy.get('[data-cy="answer-input"]').type('  ДОМАШНИЕ ЖИВОТНЫЕ  ');
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify results (testing normalization service)
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="result-card"]').should('have.class', 'correct');
    cy.get('[data-cy="score-value"]').should('contain', '+15'); // DoD: +15 for correct answer
  });

  it('should show correct answer after incorrect submission', function() {
    // Create room
    cy.createRoom('Correct Answer Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Correct Answer Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30');
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Submit incorrect answer
    cy.get('[data-cy="answer-input"]').type('неправильный ответ');
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify results show correct answer
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="correct-answer"]').should('be.visible');
    cy.get('[data-cy="correct-answer"]').should('contain', 'Correct answer:');
  });

  it('should handle UI elements and validation correctly', function() {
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

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30');
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Test character count
    cy.get('[data-cy="answer-input"]').type('тест');
    cy.get('[data-cy="character-count"]').should('contain', '4/100');
    
    // Test empty answer validation
    cy.get('[data-cy="answer-input"]').clear();
    cy.get('[data-cy="submit-button"]').should('be.disabled');
    
    // Test with answer
    cy.get('[data-cy="answer-input"]').type('домашние животные');
    cy.get('[data-cy="submit-button"]').should('not.be.disabled');
    
    // Submit answer
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify results
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="result-card"]').should('have.class', 'correct');
    cy.get('[data-cy="score-value"]').should('contain', '+15');
  });

  it('should complete a full Common Link round set successfully', function() {
    // This test verifies the complete DoD requirement: "e2e одного сета проходит"
    // Create room
    cy.createRoom('Full Set Test Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Full Set Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Common Link round
    cy.visit(`/room/${roomCode}/host`);
    cy.get('[data-testid="round-type-select"]').select('COMMON_LINK');
    cy.get('[data-testid="duration-select"]').select('30');
    cy.get('[data-testid="start-round-button"]').click();

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Wait for round to start
    cy.get('[data-cy="common-link-container"]', { timeout: 10000 }).should('be.visible');
    
    // Verify all required elements are present
    cy.get('[data-cy="round-title"]').should('contain', 'Common Link');
    cy.get('[data-cy="question-text"]').should('be.visible');
    cy.get('[data-cy="items-container"]').should('be.visible');
    cy.get('[data-cy="answer-input"]').should('be.visible');
    cy.get('[data-cy="hint-button"]').should('be.visible');
    cy.get('[data-cy="submit-button"]').should('be.visible');
    cy.get('[data-cy="timer-text"]').should('be.visible');
    
    // Test hint functionality
    cy.get('[data-cy="hint-button"]').click();
    cy.get('[data-cy="hint-display"]').should('be.visible');
    cy.get('[data-cy="hint-content"]').should('not.be.empty');
    
    // Submit correct answer with hint (should get +10 points)
    cy.get('[data-cy="answer-input"]').type('домашние животные');
    cy.get('[data-cy="submit-button"]').click();
    
    // Verify final results
    cy.get('[data-cy="results-section"]', { timeout: 5000 }).should('be.visible');
    cy.get('[data-cy="result-card"]').should('have.class', 'correct');
    cy.get('[data-cy="score-value"]').should('contain', '+10'); // DoD: +10 with hint
    
    // Verify the round completes successfully
    cy.get('[data-cy="result-title"]').should('contain', 'Correct!');
  });
});