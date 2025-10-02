# Media Replacement Implementation - Task 3.2

## Overview

Successfully implemented the media upload and replacement functionality for MELODY and SCENE questions. The system now allows administrators to upload media files, process them with FFmpeg→HLS, and replace placeholder media IDs with actual media assets.

## ✅ Completed Features

### 1. Media Upload API (Already Existed)
- **POST /api/admin/media/upload** - Uploads media files and processes them with FFmpeg
- **FFmpeg→HLS Processing** - Converts audio/video to HLS format with 2-second segments
- **MediaAsset Database Records** - Stores metadata including license, source, author information
- **S3 Integration** - Uploads processed files to S3 storage

### 2. New API Endpoints

#### GET /api/admin/questions/placeholder-media
- Retrieves questions with placeholder media (placeholder-audio-* and placeholder-video-*)
- Supports filtering by question type (MELODY/SCENE) and pack ID
- Returns processed question data with media field information

**Query Parameters:**
- `type` - Filter by question type (MELODY/SCENE)
- `packId` - Filter by pack ID
- `limit` - Number of results (default: 50)
- `offset` - Pagination offset (default: 0)

**Response:**
```json
{
  "questions": [
    {
      "id": "question-id",
      "type": "MELODY",
      "locale": "en",
      "category": "music",
      "payload": { "clipId": "placeholder-audio-001" },
      "mediaField": "clipId",
      "placeholderValue": "placeholder-audio-001",
      "needsReplacement": true
    }
  ],
  "total": 150,
  "hasMore": true
}
```

#### POST /api/admin/questions/:questionId/replace-media
- Replaces placeholder media with actual media assets
- Validates media type compatibility (AUDIO for MELODY, IMAGE for SCENE)
- Updates question payload and removes placeholder flags

**Request Body:**
```json
{
  "mediaAssetId": "media-asset-id"
}
```

**Response:**
```json
{
  "success": true,
  "question": {
    "id": "question-id",
    "type": "MELODY",
    "payload": { "clipId": "media-asset-id", "isPlaceholder": false }
  },
  "mediaAsset": {
    "id": "media-asset-id",
    "type": "AUDIO",
    "url": "https://media.example.com/audio/playlist.m3u8",
    "meta": { "title": "Song Title" }
  }
}
```

### 3. Enhanced Admin UI

#### MediaManagement.vue Updates
- **Placeholder Questions Section** - Lists all questions with placeholder media
- **Media Selection Dropdown** - Shows compatible media assets for each question type
- **One-Click Replacement** - Replace placeholder media with actual media assets
- **Real-time Updates** - Removes questions from list after successful replacement
- **Filtering Options** - Filter by question type and pack ID

#### Key UI Features
- **Question Preview** - Shows question text, type, locale, and category
- **Placeholder Identification** - Clearly shows which placeholder needs replacement
- **Compatible Media Filtering** - Only shows AUDIO assets for MELODY questions, IMAGE assets for SCENE questions
- **Status Feedback** - Success/error messages for replacement operations
- **Bulk Operations** - Process multiple questions efficiently

### 4. Database Integration

#### MediaAsset Model (Already Existed)
```prisma
model MediaAsset {
  id        String   @id @default(cuid())
  type      MediaType
  url       String
  meta      Json     // {title, author, source, license, etc.}
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

enum MediaType {
  AUDIO
  VIDEO
  IMAGE
}
```

#### Question Payload Updates
- **MELODY Questions** - `clipId` field stores media asset ID
- **SCENE Questions** - `stillId` field stores media asset ID
- **Placeholder Flags** - `isPlaceholder` and `requiresReplacement` flags for tracking

## 🔄 Workflow

### 1. Upload Media
1. Admin navigates to Media Management page
2. Uploads audio/video/image files using MediaUpload component
3. System processes files with FFmpeg→HLS conversion
4. MediaAsset records created with metadata

### 2. Replace Placeholder Media
1. System loads questions with placeholder media
2. Admin sees list of questions needing media replacement
3. For each question, admin selects compatible media asset
4. Clicks "Replace" button to update question
5. System validates media type compatibility
6. Question payload updated with actual media asset ID
7. Question removed from placeholder list

### 3. Question Types Supported
- **MELODY** - Requires AUDIO media assets (clipId)
- **SCENE** - Requires IMAGE media assets (stillId)

## 🎯 Key Benefits

1. **Streamlined Workflow** - Easy identification and replacement of placeholder media
2. **Type Safety** - Automatic validation of media type compatibility
3. **Bulk Operations** - Process multiple questions efficiently
4. **Real-time Feedback** - Immediate status updates and error handling
5. **Metadata Preservation** - Full license and attribution information stored
6. **HLS Optimization** - Optimized media delivery with 2-second segments

## 🧪 Testing

Created test script `test-media-replacement.js` to verify API endpoints:
- Tests placeholder questions retrieval
- Tests media assets listing
- Validates API response structure

## 📁 Files Modified

### Backend
- `server/src/routes/admin.ts` - Added new API endpoints
- `server/schemas/question.schema.ts` - Already had MELODY/SCENE schemas

### Frontend
- `src/pages/admin/MediaManagement.vue` - Enhanced with placeholder management
- `src/components/admin/MediaUpload.vue` - Already existed
- `src/components/admin/MediaAssetSelector.vue` - Already existed
- `src/components/admin/MediaPreview.vue` - Already existed

### Documentation
- `MEDIA-REPLACEMENT-IMPLEMENTATION.md` - This implementation summary
- `test-media-replacement.js` - API testing script

## 🚀 Usage

1. **Start the server**: `npm run dev` in the server directory
2. **Access admin UI**: Navigate to the Media Management page
3. **Upload media**: Use the upload section to add audio/image files
4. **Replace placeholders**: Use the placeholder questions section to replace media
5. **Monitor progress**: Track replacement status and errors

The implementation is now complete and ready for production use!
