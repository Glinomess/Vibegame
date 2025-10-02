# E2E Testing Guide - Erudit Battle

This guide covers the comprehensive E2E testing setup for the Erudit Battle game using Cypress.

## Test Scenarios

The E2E test suite covers four main scenarios as specified in the requirements:

### 1. Demo Match (Blitz→Fact→Timeline)
- **File**: `cypress/e2e/demo-match.cy.js`
- **Description**: Complete demo match flow testing the sequence of Blitz, Fact/Myth, and Timeline rounds
- **Key Features**:
  - Room creation and player joining
  - Sequential round execution
  - Score validation
  - UI element verification
  - Error handling and edge cases

### 2. Media Sync (Melody)
- **File**: `cypress/e2e/media-sync.cy.js`
- **Description**: Media synchronization tests for Melody rounds
- **Key Features**:
  - Audio prefetch functionality
  - Synchronized playback across multiple tabs
  - Media format compatibility
  - Network error handling
  - Answer submission and scoring

### 3. Geo Map
- **File**: `cypress/e2e/geomap-comprehensive.cy.js`
- **Description**: Geographic pin placement and scoring tests
- **Key Features**:
  - Map interaction and pin placement
  - Distance calculation validation
  - Score threshold testing (≤5km: 15pts, 5-15km: 10pts, 15-50km: 5pts, >50km: 0pts)
  - Map style switching
  - Error handling for network failures

### 4. Final Round
- **File**: `cypress/e2e/final-comprehensive.cy.js`
- **Description**: Final round betting system and scoring tests
- **Key Features**:
  - Betting validation and limits
  - Quick bet buttons (10%, 25%, 50%, Max)
  - Score changes based on correct/incorrect answers
  - Multiple question types support
  - Team scoring validation

## Running Tests

### Prerequisites

1. **Install dependencies**:
   ```bash
   pnpm install
   cd server && pnpm install
   ```

2. **Start services**:
   ```bash
   # Terminal 1: Backend
   cd server && pnpm start
   
   # Terminal 2: Frontend
   pnpm build && pnpm preview
   ```

### Local Testing

#### Run All Scenarios
```bash
# Run all E2E tests
pnpm e2e:comprehensive

# Run with specific browser
pnpm e2e:comprehensive --browser firefox

# Run in headless mode
pnpm e2e:comprehensive --headless
```

#### Run Individual Scenarios
```bash
# Demo match scenario
pnpm e2e:demo

# Media sync scenario
pnpm e2e:media

# Geo map scenario
pnpm e2e:geo

# Final round scenario
pnpm e2e:final
```

#### Run Specific Tests
```bash
# Run specific test file
pnpm e2e:run --spec "cypress/e2e/demo-match.cy.js"

# Run with specific browser
pnpm e2e:run --browser edge --spec "cypress/e2e/media-sync.cy.js"
```

### Docker Testing

Run tests in Docker containers for consistent environment:

```bash
# Run all tests in Docker
pnpm e2e:comprehensive:docker

# Run specific scenario in Docker
pnpm e2e:demo --docker
```

### CI Testing

Run tests optimized for continuous integration:

```bash
# Run all tests in CI mode
pnpm e2e:comprehensive:ci

# Run specific scenario in CI mode
pnpm e2e:media --ci
```

## Test Configuration

### Cypress Configuration

The main configuration is in `cypress.config.ts`:

```typescript
export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.{js,ts}',
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultCommandTimeout: 10000,
    requestTimeout: 10000,
    responseTimeout: 10000,
    pageLoadTimeout: 30000,
    video: true,
    screenshotOnRunFailure: true,
    env: {
      API_BASE_URL: 'http://localhost:8787',
      TEST_TIMEOUT: 30000,
    }
  }
});
```

### Custom Commands

The test suite includes custom Cypress commands in `cypress/support/commands.ts`:

- `cy.createRoom(hostName, teamName)` - Creates a room and returns room code
- `cy.joinRoom(roomCode, playerName, teamName)` - Joins a room as a player
- `cy.startRound(roundType, questionIndex)` - Starts a specific round type
- `cy.finishRound()` - Finishes the current round
- `cy.answerBlitz(optionIndex)` - Answers a Blitz question
- `cy.answerFactMyth(isFact, explanation)` - Answers a Fact/Myth question
- `cy.answerTimeline(itemOrder)` - Answers a Timeline question
- `cy.answerMelody(title, artist)` - Answers a Melody question
- `cy.placeGeoPin(x, y)` - Places a pin on the GeoMap
- `cy.placeBet(amount)` - Places a bet in Final round
- `cy.verifyScoreboard(expectedScores)` - Verifies scoreboard has expected scores

## Test Structure

### File Organization

```
cypress/
├── e2e/
│   ├── demo-match.cy.js           # Demo match scenario tests
│   ├── media-sync.cy.js           # Media synchronization tests
│   ├── geomap-comprehensive.cy.js # Geo map functionality tests
│   ├── final-comprehensive.cy.js  # Final round betting tests
│   └── performance.cy.js          # Performance tests
├── support/
│   ├── commands.ts                # Custom Cypress commands
│   └── e2e.ts                     # Global test configuration
├── docker-compose.test.yml        # Docker test configuration
└── README.md                      # This file
```

### Test Patterns

Each test file follows these patterns:

1. **Setup**: Create room and add players
2. **Execute**: Run the specific scenario
3. **Verify**: Check results and UI elements
4. **Cleanup**: Clean up test data

### Error Handling

Tests include comprehensive error handling for:
- Network failures
- Invalid inputs
- Timeout scenarios
- UI element not found
- Service unavailability

## GitHub Actions Integration

The tests are automatically run in GitHub Actions on:
- Push to main/develop branches
- Pull requests to main/develop branches
- Multiple browsers (Chrome, Firefox, Edge)
- Docker containers for consistency

### Workflow Files

- `.github/workflows/cypress-e2e.yml` - Main E2E test workflow
- `.github/workflows/cypress.yml` - Smoke test workflow

## Docker Configuration

### Test Images

- `Dockerfile.test` - Frontend test image
- `server/Dockerfile.test` - Backend test image
- `cypress/docker-compose.test.yml` - Docker Compose configuration

### Services

- **app**: Frontend application (port 5173)
- **server**: Backend API (port 8787)
- **postgres**: Database (port 5432)
- **redis**: Cache (port 6379)
- **cypress**: Test runner

## Performance Considerations

### Test Optimization

- Tests run in parallel where possible
- Video recording is enabled for debugging
- Screenshots are taken on failure
- Timeouts are configured appropriately
- Memory usage is monitored

### Resource Management

- Services are started/stopped automatically
- Docker containers are cleaned up after tests
- WebSocket connections are properly closed
- Timers are cleared after each test

## Troubleshooting

### Common Issues

1. **Tests fail to start**:
   - Ensure both frontend and backend are running
   - Check port availability (5173, 8787)
   - Verify database connection

2. **Media tests fail**:
   - Check that media files are accessible
   - Verify audio format support
   - Check network connectivity

3. **GeoMap tests fail**:
   - Verify Leaflet map tiles are loading
   - Check coordinate system configuration
   - Verify distance calculation logic

4. **Final round tests fail**:
   - Check betting validation logic
   - Verify score calculation
   - Check team scoring aggregation

### Debug Mode

Run tests in debug mode for detailed output:

```bash
npx cypress run --browser chrome --headed
```

### Test Reports

Test results are saved in:
- Videos: `cypress/videos/`
- Screenshots: `cypress/screenshots/`
- Reports: `cypress/reports/`

## Best Practices

1. **Test Isolation**: Each test should be independent
2. **Cleanup**: Clean up state between tests
3. **Reliability**: Use proper waits and assertions
4. **Maintainability**: Use custom commands for repeated operations
5. **Performance**: Consider test execution time
6. **Documentation**: Document complex test scenarios

## Contributing

When adding new tests:

1. Follow the existing naming convention: `feature-name.cy.js`
2. Use custom commands for common operations
3. Include both positive and negative test cases
4. Add performance considerations for complex operations
5. Update this guide with new test scenarios

## Acceptance Criteria

The E2E test suite meets the following acceptance criteria:

✅ **Demo Match**: Complete Blitz→Fact→Timeline flow
✅ **Media Sync**: Melody playback and synchronization
✅ **Geo Map**: Pin placement and distance-based scoring
✅ **Final Round**: Betting system and score changes
✅ **Local Testing**: Tests run successfully locally
✅ **Docker Testing**: Tests run successfully in Docker
✅ **CI Testing**: Tests run successfully in GitHub Actions
✅ **Multiple Browsers**: Tests run on Chrome, Firefox, Edge
✅ **Error Handling**: Comprehensive error scenarios covered
✅ **Performance**: Tests complete within reasonable time
