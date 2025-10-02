# E2E Tests with Cypress

This directory contains comprehensive end-to-end tests for the Erudit Battle game using Cypress.

## Test Structure

### Test Files

- **`demo-match.cy.js`** - Complete demo match flow: room creation → 2 players → Blitz → Fact/Myth → Timeline → final score
- **`media-sync.cy.js`** - Media synchronization tests: Melody → prefetch → play → sync across 2 tabs → result verification
- **`geomap-comprehensive.cy.js`** - GeoMap tests: pin placement → score calculation based on distance thresholds
- **`final-comprehensive.cy.js`** - Final round tests: betting system → score changes based on correct/incorrect answers
- **`performance.cy.js`** - Performance tests: load times, concurrent users, memory usage, network latency
- **`admin.cy.js`** - Admin panel functionality tests
- **`common-link.cy.js`** - Common Link round tests
- **`odd-one-out.cy.js`** - Odd One Out round tests
- **`rounds.cy.ts`** - General round flow tests
- **`smoke.cy.js`** - Basic smoke tests

### Support Files

- **`support/e2e.ts`** - Global test configuration and hooks
- **`support/commands.ts`** - Custom Cypress commands for common operations
- **`docker-compose.test.yml`** - Docker configuration for running tests in containers

## Running Tests

### Prerequisites

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Start the backend server:
   ```bash
   cd server
   pnpm start
   ```

3. Start the frontend:
   ```bash
   pnpm build
   pnpm preview
   ```

### Local Testing

#### Run All Tests
```bash
pnpm e2e:run
```

#### Run Specific Test Suites
```bash
# Demo match flow
pnpm e2e:demo

# Media synchronization
pnpm e2e:media

# GeoMap functionality
pnpm e2e:geo

# Final round betting
pnpm e2e:final

# Performance tests
pnpm e2e:performance
```

#### Run with Different Browsers
```bash
# Chrome (default)
pnpm e2e:run -Browser chrome

# Firefox
pnpm e2e:run -Browser firefox

# Edge
pnpm e2e:run -Browser edge
```

#### Run in Headless Mode
```bash
pnpm e2e:run -Headless
```

### Docker Testing

Run tests in Docker containers for consistent environment:

```bash
pnpm e2e:run:docker
```

### CI Testing

Run tests in CI mode (optimized for continuous integration):

```bash
pnpm e2e:run:ci
```

## Test Scenarios

### Demo Match Flow
1. **Room Creation**: Host creates a room with team name
2. **Player Joining**: Two players join the room via API
3. **Blitz Round**: Multiple choice questions with timer
4. **Fact/Myth Round**: True/false questions with explanations
5. **Timeline Round**: Drag and drop chronological ordering
6. **Score Verification**: Final scoreboard shows updated scores

### Media Synchronization
1. **Prefetch Testing**: Media assets are prefetched before playback
2. **Synchronized Playback**: Audio plays simultaneously across multiple tabs
3. **Error Handling**: Network failures are handled gracefully
4. **Format Compatibility**: Different audio formats are supported
5. **Reconnection**: Media syncs after network reconnection

### GeoMap Functionality
1. **Pin Placement**: Users can place pins on the map
2. **Distance Calculation**: Accurate distance calculations from pin to answer
3. **Score Thresholds**: Different scores based on distance ranges:
   - ≤5km: 15 points
   - 5-15km: 10 points
   - 15-50km: 5 points
   - >50km: 0 points
4. **Map Interactions**: Zoom, pan, and marker display
5. **Error Handling**: Invalid coordinates and network failures

### Final Round Betting
1. **Bet Validation**: Minimum/maximum bet limits enforced
2. **Score Changes**: Correct answers add points, incorrect subtract points
3. **Quick Bet Buttons**: Percentage-based betting (10%, 25%, 50%, Max)
4. **Multiple Players**: Each player can place independent bets
5. **Timeout Handling**: Automatic bet submission on timeout

### Performance Testing
1. **Load Times**: Application loads within 3 seconds
2. **Concurrent Users**: Handles 10+ simultaneous players
3. **Round Transitions**: Rapid round changes complete within 30 seconds
4. **Media Loading**: Large media files load within 10 seconds
5. **Memory Usage**: Stable memory usage during long sessions
6. **Network Latency**: Graceful handling of slow connections

## Custom Commands

The test suite includes custom Cypress commands for common operations:

```javascript
// Create a room and return room code
cy.createRoom('Host Name', 'Team Name');

// Join a room as a player
cy.joinRoom(roomCode, 'Player Name', 'Team Name');

// Start a specific round type
cy.startRound('BLITZ', 1);

// Answer different question types
cy.answerBlitz(0); // Select first option
cy.answerFactMyth(true, 'Explanation'); // Answer as fact
cy.answerTimeline([2, 1, 3, 0]); // Reorder items
cy.answerMelody('Song Title', 'Artist Name'); // Answer melody

// Place GeoMap pin
cy.placeGeoPin(400, 300); // Click at coordinates

// Place bet in Final round
cy.placeBet(10); // Bet 10 points

// Wait for media to load
cy.waitForMediaLoad();

// Verify scoreboard
cy.verifyScoreboard({ 'Team A': 15, 'Team B': 10 });
```

## Configuration

### Environment Variables

- `CYPRESS_baseUrl`: Frontend URL (default: http://localhost:5173)
- `CYPRESS_API_BASE_URL`: Backend API URL (default: http://localhost:8787)
- `CYPRESS_record`: Record test runs (default: false)
- `CYPRESS_parallel`: Run tests in parallel (default: false)

### Test Configuration

Tests are configured in `cypress.config.ts` with:
- Viewport: 1280x720
- Timeouts: 10-30 seconds depending on operation
- Video recording enabled
- Screenshots on failure
- Custom task handlers for database and media operations

## Troubleshooting

### Common Issues

1. **Tests fail to start**: Ensure both frontend and backend are running
2. **Media tests fail**: Check that media files are accessible
3. **GeoMap tests fail**: Verify Leaflet map tiles are loading
4. **Performance tests fail**: Check system resources and network speed

### Debug Mode

Run tests in debug mode to see detailed output:

```bash
npx cypress run --browser chrome --headed
```

### Test Reports

Test results are saved in:
- Videos: `cypress/videos/`
- Screenshots: `cypress/screenshots/`
- Reports: `cypress/reports/`

## CI/CD Integration

Tests are automatically run in GitHub Actions on:
- Push to main/develop branches
- Pull requests to main/develop branches
- Multiple browsers (Chrome, Firefox, Edge)
- Docker containers for consistency

## Contributing

When adding new tests:

1. Follow the existing naming convention: `feature-name.cy.js`
2. Use custom commands for common operations
3. Include both positive and negative test cases
4. Add performance considerations for complex operations
5. Update this README with new test scenarios

## Best Practices

1. **Isolation**: Each test should be independent
2. **Cleanup**: Clean up state between tests
3. **Reliability**: Use proper waits and assertions
4. **Maintainability**: Use custom commands for repeated operations
5. **Performance**: Consider test execution time
6. **Documentation**: Document complex test scenarios
