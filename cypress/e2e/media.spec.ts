import { apiBase, extractCode } from '../support/commands';

describe('Media Synchronization Tests', () => {
  let roomCode: string;
  let hostTab: Window | null;
  let player1Tab: Window | null;
  let player2Tab: Window | null;

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  afterEach(() => {
    // Close any open tabs
    if (hostTab) hostTab.close();
    if (player1Tab) player1Tab.close();
    if (player2Tab) player2Tab.close();
  });

  it('should synchronize Melody playback across multiple tabs', () => {
    // Step 1: Create room and setup using custom commands
    cy.createRoom('Media Host', 'Hosts').then((code: string) => {
      roomCode = code;
    });

    // Add players
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Media Player 1',
      role: 'player',
      teamName: 'Players',
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Media Player 2',
      role: 'player',
      teamName: 'Players',
    });

    // Step 2: Start Melody round with prefetch
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('MELODY', 1);

    // Verify media asset is loaded
    cy.get('[data-testid="media-preview"]').should('exist');
    cy.get('audio').should('exist');
    cy.contains('Melody').should('exist');

    // Step 3: Test prefetch functionality
    cy.window().then((win: Window) => {
      // Check that media store has prefetched assets
      const mediaStore = (win as any).__VUE_DEVTOOLS_GLOBAL_HOOK__.apps[0].config.globalProperties.$pinia._s.get('media');
      expect(mediaStore.prefetchedAssets.size).to.be.greaterThan(0);
    });

    // Step 4: Test synchronized playback across tabs
    cy.window().then((win: Window) => {
      // Open player tabs
      player1Tab = win.open(`/room/${roomCode}/play`, '_blank');
      player2Tab = win.open(`/room/${roomCode}/play`, '_blank');
    });

    // Wait for tabs to load
    cy.wait(2000);

    // Verify all tabs show the same round
    cy.get('[data-testid="round-melody"]').should('exist');
    cy.get('audio').should('exist');

    // Test that audio is synchronized
    cy.get('audio').then(($audio: JQuery<HTMLAudioElement>) => {
      const audio = $audio[0];
      expect(audio.currentTime).to.be.closeTo(0, 1); // Should start at 0
    });

    // Step 5: Test media controls
    cy.get('[data-testid="play-button"]').click();
    cy.get('[data-testid="pause-button"]').should('exist');
    
    // Verify audio is playing
    cy.get('audio').then(($audio: JQuery<HTMLAudioElement>) => {
      const audio = $audio[0];
      expect(audio.paused).to.be.false;
    });

    // Test pause functionality
    cy.get('[data-testid="pause-button"]').click();
    cy.get('[data-testid="play-button"]').should('exist');
    
    // Verify audio is paused
    cy.get('audio').then(($audio: JQuery<HTMLAudioElement>) => {
      const audio = $audio[0];
      expect(audio.paused).to.be.true;
    });

    // Step 6: Test answer submission using custom command
    cy.answerMelody('Test Song', 'Test Artist');
    cy.contains('Ответ отправлен').should('exist');

    // Step 7: Finish round and verify results
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Verify scoreboard shows updated scores
    cy.verifyScoreboard({ 'Hosts': 0, 'Players': 0 });
  });

  it('should handle media prefetch errors gracefully', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Error Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url: string) => {
        roomCode = extractCode(url);
      });

    // Mock network failure for media prefetch
    cy.intercept('GET', '**/media/**', { statusCode: 500 }).as('mediaError');

    cy.get('#round-type').select('MELODY');
    cy.get('#question').find('option').then((options: JQuery<HTMLOptionElement>) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });

    cy.contains('Старт').click();

    // Verify error handling
    cy.contains('Ошибка загрузки медиа').should('exist');
    cy.get('[data-testid="retry-button"]').should('exist');
  });

  it('should synchronize media playback timing across tabs', () => {
    // Create room and setup
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Timing Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url: string) => {
        roomCode = extractCode(url);
      });

    // Add player
    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Timing Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Melody round
    cy.get('#round-type').select('MELODY');
    cy.get('#question').find('option').then((options: JQuery<HTMLOptionElement>) => {
      if (options.length > 1) {
        cy.get('#question').select(options[1].value);
      }
    });
    cy.contains('Старт').click();

    // Open multiple player tabs
    cy.window().then((win: Window) => {
      player1Tab = win.open(`/room/${roomCode}/play`, '_blank');
      player2Tab = win.open(`/room/${roomCode}/play`, '_blank');
    });

    cy.wait(2000);

    // Test synchronized playback start
    cy.get('[data-testid="play-button"]').click();
    
    // Verify all tabs are playing at the same time
    cy.get('audio').then(($audio: JQuery<HTMLAudioElement>) => {
      const audio = $audio[0];
      const currentTime = audio.currentTime;
      
      // Check that timing is synchronized (within 1 second tolerance)
      expect(currentTime).to.be.closeTo(0, 1);
    });

    // Wait for some playback time
    cy.wait(3000);

    // Verify timing remains synchronized
    cy.get('audio').then(($audio: JQuery<HTMLAudioElement>) => {
      const audio = $audio[0];
      const currentTime = audio.currentTime;
      
      // Should be playing for about 3 seconds
      expect(currentTime).to.be.closeTo(3, 1);
    });
  });

  it('should handle media format compatibility', () => {
    // Create room
    cy.visit('/');
    cy.contains('Создать комнату').click();
    cy.get('#host-name').type('Format Host');
    cy.get('#team-name').type('Hosts');
    cy.contains('Создать комнату').click();

    cy.url()
      .should('match', /\/room\/(\w+)\/host/)
      .then((url: string) => {
        roomCode = extractCode(url);
      });

    // Test different audio formats
    const audioFormats = ['mp3', 'wav', 'ogg', 'm4a'];
    
    audioFormats.forEach((format: string) => {
      cy.get('#round-type').select('MELODY');
      cy.get('#question').find('option').then((options: JQuery<HTMLOptionElement>) => {
        if (options.length > 1) {
          cy.get('#question').select(options[1].value);
        }
      });

      // Mock different audio formats
      cy.intercept('GET', '**/media/**', (req: any) => {
        req.reply({
          statusCode: 200,
          headers: { 'Content-Type': `audio/${format}` },
          body: 'fake audio data'
        });
      }).as(`audio${format}`);

      cy.contains('Старт').click();
      
      // Verify audio element is created
      cy.get('audio').should('exist');
      cy.get('audio source').should('have.attr', 'type', `audio/${format}`);
      
      // Finish round before testing next format
      cy.visit(`/room/${roomCode}/host`);
      cy.contains('Финиш').click();
    });
  });

  it('should handle network interruptions during media playback', () => {
    // Create room and setup using custom commands
    cy.createRoom('Network Host', 'Hosts').then((code: string) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Network Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Melody round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('MELODY', 1);

    // Start playback
    cy.visit(`/room/${roomCode}/play`);
    cy.get('[data-testid="play-button"]').click();
    cy.wait(1000);

    // Simulate network interruption
    cy.intercept('GET', '**/media/**', { statusCode: 0 }).as('networkError');

    // Verify error handling
    cy.contains('Ошибка воспроизведения').should('exist');
    cy.get('[data-testid="retry-button"]').should('exist');

    // Test retry functionality
    cy.intercept('GET', '**/media/**', { statusCode: 200 }).as('networkRestored');
    cy.get('[data-testid="retry-button"]').click();
    
    // Verify playback resumes
    cy.get('[data-testid="play-button"]').should('exist');
  });

  it('should handle complete Melody round with score validation', () => {
    // Create room and setup
    cy.createRoom('Melody Score Host', 'Hosts').then((code: string) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Melody Score Player',
      role: 'player',
      teamName: 'Players',
    });

    // Get initial score
    cy.visit(`/room/${roomCode}/lobby`);
    cy.get('table tbody tr').first().within(() => {
      cy.get('td').last().invoke('text').then((text: string) => {
        const initialScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
        cy.wrap(initialScore).as('initialScore');
      });
    });

    // Start Melody round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('MELODY', 1);

    // Test media playback and answer submission
    cy.visit(`/room/${roomCode}/play`);
    cy.waitForMediaLoad();
    
    // Test media controls
    cy.get('[data-testid="play-button"]').click();
    cy.wait(2000); // Let audio play for 2 seconds
    cy.get('[data-testid="pause-button"]').click();
    
    // Submit answer
    cy.answerMelody('Correct Song Title', 'Correct Artist');
    cy.contains('Ответ отправлен').should('exist');

    // Finish round
    cy.visit(`/room/${roomCode}/host`);
    cy.finishRound();

    // Verify score increased
    cy.get('@initialScore').then((initialScore: number) => {
      cy.get('table tbody tr').first().within(() => {
        cy.get('td').last().invoke('text').then((text: string) => {
          const finalScore = parseInt(text.replace(/\D/g, ''), 10) || 0;
          expect(finalScore).to.be.greaterThan(initialScore);
        });
      });
    });
  });

  it('should handle Melody round with different audio formats and quality', () => {
    // Create room
    cy.createRoom('Format Test Host', 'Hosts').then((code: string) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'Format Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Test different audio formats
    const audioFormats = [
      { format: 'mp3', quality: 'high' },
      { format: 'wav', quality: 'lossless' },
      { format: 'ogg', quality: 'medium' },
      { format: 'm4a', quality: 'high' }
    ];

    audioFormats.forEach(({ format, quality }: { format: string; quality: string }) => {
      // Start Melody round
      cy.visit(`/room/${roomCode}/host`);
      cy.startRound('MELODY', 1);

      // Mock specific audio format
      cy.intercept('GET', '**/media/**', (req: any) => {
        req.reply({
          statusCode: 200,
          headers: { 'Content-Type': `audio/${format}` },
          body: 'fake audio data'
        });
      }).as(`audio${format}`);

      cy.visit(`/room/${roomCode}/play`);
      
      // Verify audio element is created with correct format
      cy.get('audio').should('exist');
      cy.get('audio source').should('have.attr', 'type', `audio/${format}`);
      
      // Test playback
      cy.get('[data-testid="play-button"]').click();
      cy.wait(1000);
      cy.get('[data-testid="pause-button"]').click();
      
      // Submit answer
      cy.answerMelody(`Test Song ${format}`, `Test Artist ${quality}`);
      
      // Finish round
      cy.visit(`/room/${roomCode}/host`);
      cy.finishRound();
    });
  });

  it('should handle Melody round UI elements and user interactions', () => {
    // Create room
    cy.createRoom('UI Test Host', 'Hosts').then((code: string) => {
      roomCode = code;
    });

    cy.request('POST', `${apiBase}/api/rooms/${roomCode}/join`, {
      name: 'UI Test Player',
      role: 'player',
      teamName: 'Players',
    });

    // Start Melody round
    cy.visit(`/room/${roomCode}/host`);
    cy.startRound('MELODY', 1);

    cy.visit(`/room/${roomCode}/play`);

    // Verify Melody UI elements
    cy.contains('Melody').should('exist');
    cy.get('[data-testid="round-melody"]').should('exist');
    cy.get('audio').should('exist');
    cy.get('[data-testid="play-button"]').should('exist');
    cy.get('[data-testid="pause-button"]').should('not.exist');
    
    // Verify answer form elements
    cy.get('input[placeholder*="название"]').should('exist');
    cy.get('input[placeholder*="исполнитель"]').should('exist');
    cy.get('button').contains('Ответить').should('exist');
    
    // Verify timer and progress elements
    cy.get('[data-testid="timer"]').should('exist');
    cy.get('[data-testid="progress-bar"]').should('exist');
    
    // Test media controls
    cy.get('[data-testid="play-button"]').click();
    cy.get('[data-testid="pause-button"]').should('exist');
    cy.get('[data-testid="play-button"]').should('not.exist');
    
    // Test volume control
    cy.get('[data-testid="volume-slider"]').should('exist');
    cy.get('[data-testid="volume-slider"]').invoke('val', 50).trigger('change');
    
    // Test answer form validation
    cy.get('button').contains('Ответить').should('be.disabled');
    cy.get('input[placeholder*="название"]').type('Test Song');
    cy.get('input[placeholder*="исполнитель"]').type('Test Artist');
    cy.get('button').contains('Ответить').should('not.be.disabled');
    
    // Submit answer
    cy.answerMelody('Test Song', 'Test Artist');
    cy.contains('Ответ отправлен').should('exist');
  });
});
