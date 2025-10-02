# Pack Selection Implementation

## Overview

This implementation adds pack selection functionality to the HostDashboard, allowing hosts to choose specific question packs and rounds for their games.

## Features Implemented

### 1. Pack Store (`src/stores/pack.ts`)

- **PackRecord Interface**: Defines the structure for pack data
- **PackState Management**: Tracks available packs, selected pack, and round selection
- **API Integration**: Methods to fetch packs from `/api/pack-catalog` endpoint
- **Getters**: Computed properties for selected pack, rounds, and available rounds

### 2. Enhanced Questions Store (`src/stores/questions.ts`)

- **PackId Support**: Added `packId` parameter to `fetchByType()` and `ensureTypes()` methods
- **API Integration**: Questions are now fetched using `GET /api/questions?packId=PACK_001&type=BLITZ&locale=ru`

### 3. HostDashboard UI Updates (`src/components/host/HostDashboard.vue`)

#### New UI Components:
- **Pack Selection Dropdown**: Choose from available approved packs
- **Round Selection Dropdown**: Select specific rounds within a pack (if available)
- **Load Questions Button**: Load questions from selected pack/round
- **Error Display**: Shows pack loading errors

#### New Functionality:
- **Pack Loading**: Automatically loads approved packs on component mount
- **Pack Change Handler**: Updates pack selection and resets round selection
- **Round Change Handler**: Updates round selection
- **Question Loading**: Loads questions from selected pack with optional round filtering

## API Endpoints Used

### Pack Catalog
- `GET /api/pack-catalog?status=approved` - Get approved packs
- `GET /api/pack-catalog/:packId` - Get specific pack details

### Questions
- `GET /api/questions?packId=PACK_001&type=BLITZ&locale=ru` - Get questions from specific pack

## Usage Flow

1. **Host opens dashboard** → Available packs are loaded automatically
2. **Host selects pack** → Pack details are fetched, rounds are populated
3. **Host selects round** (optional) → Specific round is selected
4. **Host clicks "Загрузить вопросы"** → Questions are loaded from pack/round
5. **Questions appear in dropdown** → Host can select and start rounds

## Technical Details

### State Management
- Pack selection state is managed in `usePackStore()`
- Question loading uses existing `useQuestionStore()` with packId support
- UI state is managed with Vue refs for immediate reactivity

### Error Handling
- Pack loading errors are displayed in the UI
- API errors are logged to console
- Graceful fallback to existing question loading if pack loading fails

### Performance
- Packs are loaded once on component mount
- Pack details are fetched only when needed
- Questions are cached in the questions store

## Testing

Run the integration test:
```bash
node test-pack-integration.js
```

This tests:
- Pack catalog API functionality
- Question loading with packId
- Different question types availability

## Future Enhancements

1. **Pack Filtering**: Add filters for category, difficulty, locale
2. **Pack Preview**: Show pack details before selection
3. **Round Preview**: Show round content before selection
4. **Caching**: Implement pack caching for better performance
5. **Search**: Add search functionality for packs



