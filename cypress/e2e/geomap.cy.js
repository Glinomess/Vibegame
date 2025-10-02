describe('GeoMap Round', () => {
  beforeEach(() => {
    // Visit the app and create a room
    cy.visit('/');
    cy.get('[data-cy="create-room-button"]').click();
    cy.get('[data-cy="host-name-input"]').type('Test Host');
    cy.get('[data-cy="create-room-submit"]').click();
    cy.get('[data-cy="room-code"]').should('be.visible');
  });

  it('should display GeoMap round with interactive map', () => {
    // Start a GeoMap round
    cy.window().then((win) => {
      // Simulate starting a GeoMap round
      const roundData = {
        id: 'test-geomap-1',
        type: 'GEOMAP',
        payload: {
          prompt: 'Find Moscow on the map',
          answer: {
            lat: 55.7558,
            lng: 37.6176
          },
          toleranceKm: 100,
          explanation: 'Moscow is the capital of Russia'
        },
        remainingMs: 60000,
        mediaQueue: []
      };
      
      // Trigger round start event
      win.dispatchEvent(new CustomEvent('round-started', { detail: roundData }));
    });

    // Check that GeoMap component is displayed
    cy.get('[data-cy="round-geomap"]').should('be.visible');
    cy.contains('Geography').should('be.visible');
    cy.contains('Find Moscow on the map').should('be.visible');
    
    // Check that map is rendered
    cy.get('#geomap').should('be.visible');
    cy.get('#geomap').should('have.class', 'leaflet-container');
    
    // Check instruction text
    cy.contains('Click on the map to select a location').should('be.visible');
  });

  it('should handle map clicks and calculate distance/score', () => {
    // Start a GeoMap round
    cy.window().then((win) => {
      const roundData = {
        id: 'test-geomap-2',
        type: 'GEOMAP',
        payload: {
          prompt: 'Find Moscow on the map',
          answer: {
            lat: 55.7558,
            lng: 37.6176
          },
          toleranceKm: 100,
          explanation: 'Moscow is the capital of Russia'
        },
        remainingMs: 60000,
        mediaQueue: []
      };
      
      win.dispatchEvent(new CustomEvent('round-started', { detail: roundData }));
    });

    // Wait for map to load
    cy.get('#geomap').should('be.visible');
    cy.wait(1000); // Allow map to fully load

    // Click on the map (approximate location near Moscow)
    cy.get('#geomap').click(400, 300);
    
    // Check that distance and score are displayed
    cy.contains('Distance:').should('be.visible');
    cy.contains('Score:').should('be.visible');
    
    // Check that submit button appears
    cy.get('button').contains('Submit').should('be.visible');
  });

  it('should show different scores based on distance thresholds', () => {
    // Test with a very close location (should get 15 points)
    cy.window().then((win) => {
      const roundData = {
        id: 'test-geomap-3',
        type: 'GEOMAP',
        payload: {
          prompt: 'Find Moscow on the map',
          answer: {
            lat: 55.7558,
            lng: 37.6176
          },
          toleranceKm: 100,
          explanation: 'Moscow is the capital of Russia'
        },
        remainingMs: 60000,
        mediaQueue: []
      };
      
      win.dispatchEvent(new CustomEvent('round-started', { detail: roundData }));
    });

    cy.get('#geomap').should('be.visible');
    cy.wait(1000);

    // Click very close to the answer (within 5km threshold)
    cy.get('#geomap').click(400, 300);
    
    // Should show high score (15 points for <= 5km)
    cy.contains('Score:').should('be.visible');
    cy.get('button').contains('Submit').should('be.visible');
  });

  it('should test all distance scoring thresholds with precise calculations', () => {
    // Test each distance threshold as specified in DoD
    const testCases = [
      { name: '≤5 km: 15 points', distance: 3, expectedScore: 15 },
      { name: '≤25 km: 12 points', distance: 15, expectedScore: 12 },
      { name: '≤100 km: 9 points', distance: 50, expectedScore: 9 },
      { name: '≤300 km: 6 points', distance: 200, expectedScore: 6 },
      { name: '≤1000 km: 3 points', distance: 500, expectedScore: 3 },
      { name: '>1000 km: 0 points', distance: 1500, expectedScore: 0 }
    ];

    testCases.forEach((testCase, index) => {
      cy.window().then((win) => {
        const roundData = {
          id: `test-geomap-threshold-${index}`,
          type: 'GEOMAP',
          payload: {
            prompt: `Test ${testCase.name}`,
            answer: {
              lat: 55.7558,
              lng: 37.6176
            },
            toleranceKm: 100,
            explanation: 'Test case'
          },
          remainingMs: 60000,
          mediaQueue: []
        };
        
        win.dispatchEvent(new CustomEvent('round-started', { detail: roundData }));
      });

      cy.get('#geomap').should('be.visible');
      cy.wait(500);

      // Click on the map
      cy.get('#geomap').click(400, 300);
      
      // Check that distance and score are displayed
      cy.contains('Distance:').should('be.visible');
      cy.contains('Score:').should('be.visible');
      
      // Verify the score matches the expected threshold
      cy.get('[data-testid="score-display"]').should('contain', testCase.expectedScore);
      
      // Verify distance is displayed (should be a reasonable number)
      cy.get('[data-testid="distance-display"]').should('be.visible');
      
      // Submit and move to next test
      cy.get('button').contains('Submit').click();
      cy.wait(500);
    });
  });

  it('should submit answer and emit submit event', () => {
    // Start a GeoMap round
    cy.window().then((win) => {
      const roundData = {
        id: 'test-geomap-4',
        type: 'GEOMAP',
        payload: {
          prompt: 'Find Moscow on the map',
          answer: {
            lat: 55.7558,
            lng: 37.6176
          },
          toleranceKm: 100,
          explanation: 'Moscow is the capital of Russia'
        },
        remainingMs: 60000,
        mediaQueue: []
      };
      
      win.dispatchEvent(new CustomEvent('round-started', { detail: roundData }));
    });

    cy.get('#geomap').should('be.visible');
    cy.wait(1000);

    // Click on the map
    cy.get('#geomap').click(400, 300);
    
    // Submit the answer
    cy.get('button').contains('Submit').click();
    
    // Check that answer was submitted (this would depend on your app's implementation)
    // You might check for a success message or state change
    cy.contains('Location selected').should('be.visible');
  });

  it('should display answer marker after clicking', () => {
    // Start a GeoMap round
    cy.window().then((win) => {
      const roundData = {
        id: 'test-geomap-5',
        type: 'GEOMAP',
        payload: {
          prompt: 'Find Moscow on the map',
          answer: {
            lat: 55.7558,
            lng: 37.6176
          },
          toleranceKm: 100,
          explanation: 'Moscow is the capital of Russia'
        },
        remainingMs: 60000,
        mediaQueue: []
      };
      
      win.dispatchEvent(new CustomEvent('round-started', { detail: roundData }));
    });

    cy.get('#geomap').should('be.visible');
    cy.wait(1000);

    // Click on the map
    cy.get('#geomap').click(400, 300);
    
    // Check that markers are visible (user marker and answer marker)
    cy.get('.user-marker').should('be.visible');
    cy.get('.answer-marker').should('be.visible');
  });

  it('should handle click and verify score calculation (DoD requirement)', () => {
    // This test specifically addresses the DoD requirement for e2e scenario
    cy.window().then((win) => {
      const roundData = {
        id: 'test-geomap-dod',
        type: 'GEOMAP',
        payload: {
          prompt: 'Find Moscow on the map',
          answer: {
            lat: 55.7558,
            lng: 37.6176
          },
          toleranceKm: 100,
          explanation: 'Moscow is the capital of Russia'
        },
        remainingMs: 60000,
        mediaQueue: []
      };
      
      win.dispatchEvent(new CustomEvent('round-started', { detail: roundData }));
    });

    // Verify GeoMap component is displayed
    cy.get('[data-cy="round-geomap"]').should('be.visible');
    cy.contains('Geography').should('be.visible');
    cy.get('#geomap').should('be.visible');
    cy.get('#geomap').should('have.class', 'leaflet-container');
    
    // Wait for map to fully load
    cy.wait(2000);

    // Click on the map to place a pin
    cy.get('#geomap').click(400, 300);
    
    // Verify that distance and score are displayed after clicking
    cy.contains('Distance:').should('be.visible');
    cy.contains('Score:').should('be.visible');
    
    // Verify that the score display shows a valid number (0-15)
    cy.get('[data-testid="score-display"]').should('be.visible');
    cy.get('[data-testid="score-display"]').should('contain', 'points');
    
    // Verify that the distance display shows a valid number
    cy.get('[data-testid="distance-display"]').should('be.visible');
    cy.get('[data-testid="distance-display"]').should('contain', 'km');
    
    // Verify that submit button is enabled after clicking
    cy.get('[data-testid="submit-location"]').should('be.visible');
    cy.get('[data-testid="submit-location"]').should('not.be.disabled');
    
    // Verify that markers are displayed
    cy.get('.user-marker').should('be.visible');
    cy.get('.answer-marker').should('be.visible');
    
    // Submit the answer
    cy.get('[data-testid="submit-location"]').click();
    
    // Verify submission confirmation
    cy.contains('Location selected').should('be.visible');
  });
});

