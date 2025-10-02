const apiBase = 'http://localhost:8787';

function extractCode(url) {
  const match = url.match(/\/room\/(\w+)\/host/);
  expect(match, 'room code in URL').to.not.be.null;
  return match[1];
}

describe('GeoMap Comprehensive Tests', () => {
  let roomCode;

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('should place pin and calculate score based on distance thresholds', () => {
    // Create room using custom command
    cy.createRoom('Geo Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Geo Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start GeoMap round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('GEOMAP', 1);

    // Switch to player view
    cy.visit(`/room/${roomCode}/play`);

    // Verify GeoMap component is displayed
    cy.get('[data-testid="round-geomap"]').should('exist');
    cy.contains('Geography').should('exist');
    cy.get('#geomap').should('be.visible');
    cy.get('#geomap').should('have.class', 'leaflet-container');

    // Wait for map to fully load
    cy.wait(2000);

    // Test pin placement and scoring using custom command
    cy.placeGeoPin(400, 300);
    cy.contains('Location selected').should('exist');

    // Finish round and verify scoreboard
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();
    cy.verifyScoreboard({ 'Hosts': 0, 'Players': 0 });
  });

  it('should handle different map locations and coordinate systems', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Location Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Location Player',
      role: 'player',
      teamName: 'Players',
    });

    // Test different geographic locations
    const testLocations = [
      { name: 'Moscow', lat: 55.7558, lng: 37.6176, tolerance: 100 },
      { name: 'London', lat: 51.5074, lng: -0.1278, tolerance: 50 },
      { name: 'Tokyo', lat: 35.6762, lng: 139.6503, tolerance: 200 },
      { name: 'New York', lat: 40.7128, lng: -74.0060, tolerance: 150 }
    ];

    testLocations.forEach((location) => {
      // Start GeoMap round
      cy.get('#round-type').select('GEOMAP');
      cy.get('#question').find('option').then((options) => {
        if (options.length > 1) {
          cy.get('#question').select(options[1].value);
        }
      });
      cy.contains('Старт').click();

      cy.visit(`/room/${roomCode}/play`);
      cy.wait(2000);

      // Verify map is centered on the correct location
      cy.get('#geomap').should('be.visible');
      
      // Test pin placement accuracy
      cy.get('#geomap').click(400, 300);
      cy.contains('Distance:').should('be.visible');
      cy.contains('Score:').should('be.visible');
      
      // Verify distance calculation is reasonable
      cy.get('[data-testid="distance-display"]').then(($distance) => {
        const distanceText = $distance.text();
        const distance = parseFloat(distanceText.match(/(\d+\.?\d*)/)[1]);
        expect(distance).to.be.a('number');
        expect(distance).to.be.at.least(0);
      });

      // Submit answer
      cy.get('button').contains('Submit').click();
      cy.contains('Location selected').should('be.visible');

      // Finish round
      cy.visit(`/room/${roomCode}/host`);
      cy.contains('Финиш').click();
    });
  });

  it('should handle map interaction features', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Interaction Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Interaction Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start GeoMap round
    cy.get('#round-type').select('GEOMAP');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);
    cy.wait(2000);

    // Test map zoom functionality
    cy.get('#geomap').should('be.visible');
    
    // Test zoom in
    cy.get('#geomap').trigger('wheel', { deltaY: -100 });
    cy.wait(500);
    
    // Test zoom out
    cy.get('#geomap').trigger('wheel', { deltaY: 100 });
    cy.wait(500);

    // Test map panning
    cy.get('#geomap').trigger('mousedown', { which: 1, pageX: 400, pageY: 300 });
    cy.get('#geomap').trigger('mousemove', { which: 1, pageX: 450, pageY: 350 });
    cy.get('#geomap').trigger('mouseup', { which: 1 });
    cy.wait(500);

    // Test pin placement after interaction
    cy.get('#geomap').click(400, 300);
    cy.contains('Distance:').should('be.visible');
    cy.contains('Score:').should('be.visible');
    
    // Test marker display
    cy.get('.user-marker').should('be.visible');
    cy.get('.answer-marker').should('be.visible');

    // Test answer submission
    cy.get('button').contains('Submit').click();
    cy.contains('Location selected').should('be.visible');
  });

  it('should handle edge cases and error conditions', () => {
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

    // Test with invalid coordinates
    cy.get('#round-type').select('GEOMAP');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);
    cy.wait(2000);

    // Test clicking outside map bounds
    cy.get('#geomap').click(-100, -100);
    cy.contains('Please click on the map').should('be.visible');

    // Test clicking on map edge
    cy.get('#geomap').click(0, 0);
    cy.contains('Distance:').should('be.visible');

    // Test rapid clicking
    cy.get('#geomap').click(400, 300);
    cy.get('#geomap').click(450, 350);
    cy.get('#geomap').click(500, 400);
    
    // Should only show the last click result
    cy.get('.user-marker').should('have.length', 1);

    // Test submission without pin placement
    cy.get('button').contains('Submit').should('be.disabled');

    // Test valid submission
    cy.get('#geomap').click(400, 300);
    cy.get('button').contains('Submit').should('not.be.disabled');
    cy.get('button').contains('Submit').click();
    cy.contains('Location selected').should('be.visible');
  });

  it('should handle network errors and map loading failures', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Network Error Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url) => {
        roomCode = extractCode(url);
      });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Network Error Player',
      role: 'player',
      teamName: 'Players',
    });

    // Mock map tile loading failure
    cy.intercept('GET', '**/tile.openstreetmap.org/**', { statusCode: 500 }).as('tileError');

    cy.get('#round-type').select('GEOMAP');
    cy.get('#question').find('option').then((options) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();

    cy.visit(`/room/${roomCode}/play`);
    cy.wait(3000);

    // Verify error handling
    cy.contains('Ошибка загрузки карты').should('exist');
    cy.get('[data-testid="retry-button"]').should('exist');

    // Test retry functionality
    cy.intercept('GET', '**/tile.openstreetmap.org/**', { statusCode: 200 }).as('tileSuccess');
    cy.get('[data-testid="retry-button"]').click();
    
    // Verify map loads successfully
    cy.get('#geomap').should('be.visible');
    cy.get('#geomap').should('have.class', 'leaflet-container');
  });

  it('should validate distance calculations and scoring accuracy', () => {
    // Create room using custom command
    cy.createRoom('Validation Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Validation Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start GeoMap round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('GEOMAP', 1);

    cy.visit(`/room/${roomCode}/play`);
    cy.wait(2000);

    // Test known distance calculations
    const testCases = [
      { distance: 1, expectedScore: 15, description: '1km should give 15 points' },
      { distance: 5, expectedScore: 15, description: '5km should give 15 points' },
      { distance: 10, expectedScore: 10, description: '10km should give 10 points' },
      { distance: 20, expectedScore: 5, description: '20km should give 5 points' },
      { distance: 100, expectedScore: 0, description: '100km should give 0 points' }
    ];

    testCases.forEach((testCase) => {
      // Mock the distance calculation for testing
      cy.window().then((win) => {
        win.dispatchEvent(new CustomEvent('test-distance', { 
          detail: { distance: testCase.distance, expectedScore: testCase.expectedScore } 
        }));
      });

      cy.get('#geomap').click(400, 300);
      cy.get('[data-testid="score-display"]').should('contain', testCase.expectedScore);
      cy.get('[data-testid="distance-display"]').should('contain', testCase.distance);
    });
  });

  it('should handle complete geo round with score validation', () => {
    // Create room
    cy.createRoom('Geo Score Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Geo Score Player',
      role: 'player',
      teamName: 'Players',
    });

    // Get initial score
    cy.visit(`/room/${roomCode}/lobby`);
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().invoke('text').then((text) => {
        const initialScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
        cy.wrap(initialScore).as('initialScore');
      });
    });

    // Start GeoMap round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('GEOMAP', 1);

    // Test pin placement and answer submission
    cy.visit(`/room/${roomCode}/play`);
    cy.wait(2000);
    
    // Place pin and submit answer
    cy.placeGeoPin(400, 300);
    cy.contains('Location selected').should('exist');

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Verify score increased
    cy.get('@initialScore').then((initialScore) => {
      cy.get('table tbody tr').first().within(() => {
        cy.get('td').last().invoke('text').then((text) => {
          const finalScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
          expect(finalScore).to.be.greaterThan(initialScore);
        });
      });
    });
  });

  it('should handle geo round UI elements and map interactions', () => {
    // Create room
    cy.createRoom('Geo UI Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Geo UI Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start GeoMap round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('GEOMAP', 1);

    cy.visit(`/room/${roomCode}/play`);
    cy.wait(2000);

    // Verify GeoMap UI elements
    cy.contains('Geography').should('exist');
    cy.get('[data-testid="round-geomap"]').should('exist');
    cy.get('#geomap').should('be.visible');
    cy.get('#geomap').should('have.class', 'leaflet-container');
    
    // Verify map controls
    cy.get('[data-testid="zoom-in"]').should('exist');
    cy.get('[data-testid="zoom-out"]').should('exist');
    cy.get('[data-testid="reset-view"]').should('exist');
    
    // Verify answer form elements
    cy.get('[data-testid="submit-location"]').should('exist');
    cy.get('[data-testid="distance-display"]').should('exist');
    cy.get('[data-testid="score-display"]').should('exist');
    
    // Test map interactions
    cy.get('#geomap').trigger('wheel', { deltaY: -100 }); // Zoom in
    cy.wait(500);
    cy.get('#geomap').trigger('wheel', { deltaY: 100 }); // Zoom out
    cy.wait(500);
    
    // Test pin placement
    cy.get('#geomap').click(400, 300);
    cy.contains('Distance:').should('be.visible');
    cy.contains('Score:').should('be.visible');
    cy.get('[data-testid="submit-location"]').should('not.be.disabled');
    
    // Test marker display
    cy.get('.user-marker').should('be.visible');
    cy.get('.answer-marker').should('be.visible');
    
    // Submit answer
    cy.get('[data-testid="submit-location"]').click();
    cy.contains('Location selected').should('exist');
  });

  it('should handle geo round with different map types and styles', () => {
    // Create room
    cy.createRoom('Map Style Host', 'Hosts').then((code) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Map Style Player',
      role: 'player',
      teamName: 'Players',
    });

    // Test different map styles
    const mapStyles = ['satellite', 'terrain', 'roadmap', 'hybrid'];
    
    mapStyles.forEach((style) => {
      // Start GeoMap round
      cy.visit(`/room/${roomCode}/host`);
      cy.startRound('GEOMAP', 1);

      // Mock map style change
      cy.window().then((win) => {
        win.dispatchEvent(new CustomEvent('change-map-style', { 
          detail: { style: style } 
        }));
      });

      cy.visit(`/room/${roomCode}/play`);
      cy.wait(2000);

      // Verify map is displayed with correct style
      cy.get('#geomap').should('be.visible');
      cy.get(`[data-map-style="${style}"]`).should('exist');
      
      // Test pin placement
      cy.placeGeoPin(400, 300);
      
      // Finish round
      cy.visit(`/room/${roomCode}/host`);
      cy.finishRound();
    });
  });
});
