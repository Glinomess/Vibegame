describe('Admin Panel', () => {
  beforeEach(() => {
    cy.visit('/admin');
  });

  it('should display admin panel with import and export sections', () => {
    cy.contains('h1', 'Admin Panel').should('be.visible');
    cy.contains('Import Questions').should('be.visible');
    cy.contains('Preview').should('be.visible');
    cy.contains('Statistics').should('be.visible');
    cy.contains('Export Questions').should('be.visible');
  });

  it('should show drag and drop zone for file upload', () => {
    cy.get('[data-testid="drop-zone"]').should('be.visible');
    cy.contains('Click to upload').should('be.visible');
    cy.contains('or drag and drop').should('be.visible');
  });

  it('should handle file selection via input', () => {
    const sampleQuestions = [
      {
        type: 'BLITZ',
        locale: 'ru',
        category: 'Тест',
        difficulty: 1,
        payload: {
          prompt: 'Тестовый вопрос?',
          options: ['Вариант 1', 'Вариант 2'],
          answerIndex: 0,
          explanation: 'Объяснение'
        },
        source: 'Тест',
        tags: ['тест']
      }
    ];

    // Create a test file
    const fileContent = JSON.stringify(sampleQuestions, null, 2);
    const blob = new Blob([fileContent], { type: 'application/json' });
    const file = new File([blob], 'test-questions.json', { type: 'application/json' });

    // Upload the file
    cy.get('input[type="file"]').selectFile({
      contents: file,
      fileName: 'test-questions.json',
      mimeType: 'application/json'
    });

    // Check that file info is displayed
    cy.contains('test-questions.json').should('be.visible');
    cy.contains('Preview').should('be.visible');
  });

  it('should preview questions after file upload', () => {
    const sampleQuestions = [
      {
        type: 'BLITZ',
        locale: 'ru',
        category: 'Тест',
        difficulty: 1,
        payload: {
          prompt: 'Тестовый вопрос?',
          options: ['Вариант 1', 'Вариант 2'],
          answerIndex: 0,
          explanation: 'Объяснение'
        },
        source: 'Тест',
        tags: ['тест']
      },
      {
        type: 'FACT_MYTH',
        locale: 'ru',
        category: 'Наука',
        difficulty: 2,
        payload: {
          statement: 'Земля круглая',
          isFact: true,
          explanation: 'Земля действительно круглая'
        }
      }
    ];

    const fileContent = JSON.stringify(sampleQuestions, null, 2);
    const blob = new Blob([fileContent], { type: 'application/json' });
    const file = new File([blob], 'test-questions.json', { type: 'application/json' });

    cy.get('input[type="file"]').selectFile({
      contents: file,
      fileName: 'test-questions.json',
      mimeType: 'application/json'
    });

    // Check preview section
    cy.contains('Preview').should('be.visible');
    cy.contains('BLITZ').should('be.visible');
    cy.contains('FACT_MYTH').should('be.visible');
    cy.contains('Тестовый вопрос?').should('be.visible');
    cy.contains('Земля круглая').should('be.visible');
  });

  it('should show validation errors for invalid questions', () => {
    const invalidQuestions = [
      {
        type: 'BLITZ',
        locale: 'ru',
        category: 'Тест',
        // missing required payload fields
        payload: {}
      },
      {
        type: 'INVALID_TYPE',
        locale: 'ru',
        category: 'Тест',
        payload: {
          prompt: 'Test',
          options: ['A', 'B'],
          answerIndex: 0
        }
      }
    ];

    const fileContent = JSON.stringify(invalidQuestions, null, 2);
    const blob = new Blob([fileContent], { type: 'application/json' });
    const file = new File([blob], 'invalid-questions.json', { type: 'application/json' });

    cy.get('input[type="file"]').selectFile({
      contents: file,
      fileName: 'invalid-questions.json',
      mimeType: 'application/json'
    });

    // Try to import
    cy.contains('Import Questions').click();

    // Should show validation errors
    cy.contains('Validation Errors').should('be.visible');
    cy.contains('errors').should('be.visible');
  });

  it('should handle CSV file upload', () => {
    const csvContent = `type,locale,category,difficulty,payload,source,tags
BLITZ,ru,Тест,1,"{""prompt"":""Тестовый вопрос?"",""options"":[""Вариант 1"",""Вариант 2""],""answerIndex"":0}","Тест","тест"
FACT_MYTH,ru,Наука,2,"{""statement"":""Земля круглая"",""isFact"":true}","",""`;

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const file = new File([blob], 'test-questions.csv', { type: 'text/csv' });

    cy.get('input[type="file"]').selectFile({
      contents: file,
      fileName: 'test-questions.csv',
      mimeType: 'text/csv'
    });

    // Check that file info is displayed
    cy.contains('test-questions.csv').should('be.visible');
    cy.contains('Preview').should('be.visible');
  });

  it('should export sample questions', () => {
    cy.contains('Download Sample').click();
    
    // Check that download was triggered
    // Note: In a real test environment, you might need to mock the download
    // or check for specific network requests
  });

  it('should show statistics', () => {
    // Statistics should be loaded automatically
    cy.contains('Total Questions').should('be.visible');
    cy.contains('Question Types').should('be.visible');
  });

  it('should clear file selection', () => {
    const sampleQuestions = [
      {
        type: 'BLITZ',
        locale: 'ru',
        category: 'Тест',
        difficulty: 1,
        payload: {
          prompt: 'Тестовый вопрос?',
          options: ['Вариант 1', 'Вариант 2'],
          answerIndex: 0
        }
      }
    ];

    const fileContent = JSON.stringify(sampleQuestions, null, 2);
    const blob = new Blob([fileContent], { type: 'application/json' });
    const file = new File([blob], 'test-questions.json', { type: 'application/json' });

    cy.get('input[type="file"]').selectFile({
      contents: file,
      fileName: 'test-questions.json',
      mimeType: 'application/json'
    });

    // File should be displayed
    cy.contains('test-questions.json').should('be.visible');

    // Click clear button
    cy.get('button[aria-label="Clear file"]').click();

    // File should be cleared
    cy.contains('test-questions.json').should('not.exist');
    cy.contains('Click to upload').should('be.visible');
  });

  it('should handle drag and drop', () => {
    const sampleQuestions = [
      {
        type: 'BLITZ',
        locale: 'ru',
        category: 'Тест',
        difficulty: 1,
        payload: {
          prompt: 'Тестовый вопрос?',
          options: ['Вариант 1', 'Вариант 2'],
          answerIndex: 0
        }
      }
    ];

    const fileContent = JSON.stringify(sampleQuestions, null, 2);
    const blob = new Blob([fileContent], { type: 'application/json' });
    const file = new File([blob], 'test-questions.json', { type: 'application/json' });

    // Test drag and drop
    cy.get('[data-testid="drop-zone"]')
      .trigger('dragover')
      .should('have.class', 'border-indigo-500');

    cy.get('[data-testid="drop-zone"]')
      .trigger('drop', {
        dataTransfer: {
          files: [file]
        }
      });

    // File should be displayed
    cy.contains('test-questions.json').should('be.visible');
  });

  it('should show sample JSON format', () => {
    cy.contains('Sample JSON').should('be.visible');
    cy.contains('"type": "BLITZ"').should('be.visible');
    cy.contains('"type": "MELODY"').should('be.visible');
    cy.contains('"type": "SCENE"').should('be.visible');
  });
});
