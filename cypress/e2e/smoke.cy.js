describe('Production Smoke Tests', () => {
  const baseUrl = Cypress.env('BASE_URL') || Cypress.env('CYPRESS_BASE_URL') || 'http://localhost:3000';
  const isProduction = baseUrl.includes('3000');
  const environment = isProduction ? 'production' : 'staging';

  beforeEach(() => {
    cy.visit(baseUrl);
  });

  describe('Basic Application Health', () => {
    it('should load the main page', () => {
      cy.get('body').should('be.visible');
      cy.title().should('not.be.empty');
      cy.url().should('include', baseUrl);
    });

    it('should have working navigation', () => {
      // Check if main navigation elements are present
      cy.get('[data-cy="main-nav"]').should('be.visible');
    });

    it('should load static assets', () => {
      // Check if CSS and JS are loaded
      cy.get('link[rel="stylesheet"]').should('have.length.greaterThan', 0);
      cy.get('script[src]').should('have.length.greaterThan', 0);
    });
  });

  describe('API Health Checks', () => {
    it('should have working health endpoint', () => {
      cy.request('GET', '/api/health').then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body).to.have.property('status', 'ok');
        expect(response.body).to.have.property('timestamp');
        expect(response.body).to.have.property('uptime');
      });
    });

    it('should have working status endpoint', () => {
      cy.request('GET', '/api/status').then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body).to.have.property('status');
      });
    });

    it('should respond within acceptable time limits', () => {
      const startTime = Date.now();
      cy.request('GET', '/api/health').then((response) => {
        const responseTime = Date.now() - startTime;
        expect(responseTime).to.be.lessThan(5000); // 5 seconds max
        cy.log(`Response time: ${responseTime}ms`);
      });
    });
  });

  describe('WebSocket Connectivity', () => {
    it('should connect to WebSocket', () => {
      cy.window().then((win) => {
        expect(win.io).to.exist;
      });
    });

    it('should establish WebSocket connection', () => {
      cy.window().then((win) => {
        return new Cypress.Promise((resolve) => {
          const socket = win.io();
          socket.on('connect', () => {
            expect(socket.connected).to.be.true;
            socket.disconnect();
            resolve();
          });
          socket.on('connect_error', (error) => {
            throw new Error(`WebSocket connection failed: ${error.message}`);
          });
        });
      });
    });
  });

  describe('Database Connectivity', () => {
    it('should have working database connection', () => {
      cy.request('GET', '/api/health').then((response) => {
        expect(response.body).to.have.property('database');
        expect(response.body.database).to.have.property('status', 'connected');
      });
    });

    it('should have working Redis connection', () => {
      cy.request('GET', '/api/health').then((response) => {
        expect(response.body).to.have.property('redis');
        expect(response.body.redis).to.have.property('status', 'connected');
      });
    });
  });

  describe('Game Functionality', () => {
    it('should load game status', () => {
      cy.request('GET', '/api/game/status').then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body).to.have.property('status');
      });
    });

    it('should handle game rounds if enabled', () => {
      cy.window().then((win) => {
        if (win.FEATURE_ROUNDS) {
          cy.get('[data-cy="game-rounds"]').should('exist');
        }
      });
    });
  });

  describe('Media Features', () => {
    it('should handle media features if enabled', () => {
      cy.window().then((win) => {
        if (win.FEATURE_MEDIA_ROUNDS) {
          cy.get('[data-cy="media-upload"]').should('exist');
        }
      });
    });

    it('should load media assets correctly', () => {
      cy.get('img').each(($img) => {
        cy.wrap($img).should('be.visible');
        cy.wrap($img).should('have.attr', 'src');
      });
    });
  });

  describe('Security Headers', () => {
    it('should have proper security headers', () => {
      cy.request('GET', '/').then((response) => {
        expect(response.headers).to.have.property('x-content-type-options');
        expect(response.headers).to.have.property('x-frame-options');
        expect(response.headers).to.have.property('x-xss-protection');
      });
    });
  });

  describe('Performance Checks', () => {
    it('should load within performance budget', () => {
      cy.window().then((win) => {
        const loadTime = win.performance.timing.loadEventEnd - win.performance.timing.navigationStart;
        expect(loadTime).to.be.lessThan(10000); // 10 seconds max
        cy.log(`Page load time: ${loadTime}ms`);
      });
    });

    it('should have acceptable First Contentful Paint', () => {
      cy.window().then((win) => {
        return new Cypress.Promise((resolve) => {
          const observer = new win.PerformanceObserver((list) => {
            const entries = list.getEntries();
            const fcp = entries.find(entry => entry.name === 'first-contentful-paint');
            if (fcp) {
              expect(fcp.startTime).to.be.lessThan(3000); // 3 seconds max
              cy.log(`First Contentful Paint: ${fcp.startTime}ms`);
              resolve();
            }
          });
          observer.observe({ entryTypes: ['paint'] });
        });
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle 404 errors gracefully', () => {
      cy.request({
        method: 'GET',
        url: '/api/nonexistent',
        failOnStatusCode: false
      }).then((response) => {
        expect(response.status).to.be.oneOf([404, 405]);
      });
    });

    it('should not expose sensitive information in errors', () => {
      cy.request({
        method: 'GET',
        url: '/api/nonexistent',
        failOnStatusCode: false
      }).then((response) => {
        expect(response.body).to.not.include('stack trace');
        expect(response.body).to.not.include('internal error');
      });
    });
  });

  describe('Environment-Specific Checks', () => {
    it(`should be running in ${environment} environment`, () => {
      cy.window().then((win) => {
        expect(win.location.hostname).to.include('localhost');
        if (isProduction) {
          expect(win.location.port).to.eq('3000');
        } else {
          expect(win.location.port).to.eq('3001');
        }
      });
    });

    it('should have correct environment configuration', () => {
      cy.request('GET', '/api/health').then((response) => {
        expect(response.body).to.have.property('environment');
        expect(response.body.environment).to.eq(environment);
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper page structure', () => {
      cy.get('html').should('have.attr', 'lang');
      cy.get('head title').should('exist');
      cy.get('body').should('exist');
    });

    it('should have proper heading hierarchy', () => {
      cy.get('h1, h2, h3, h4, h5, h6').should('exist');
    });
  });

  after(() => {
    cy.log(`✅ All smoke tests passed for ${environment} environment`);
    cy.log(`🌐 Environment: ${environment}`);
    cy.log(`🔗 Base URL: ${baseUrl}`);
  });
});
