# Media Upload API Documentation

## Overview

The media upload system provides functionality to upload, process, and manage media files (audio, video, images) with HLS generation for audio/video content and metadata storage.

## Features

- ✅ **File Upload**: Support for audio, video, and image files
- ✅ **HLS Generation**: Automatic HLS conversion with 2-second segments for audio/video
- ✅ **S3 Integration**: Automatic upload to S3/MinIO storage
- ✅ **Metadata Storage**: Store license, source, author, title information
- ✅ **Question Binding**: Link media assets to questions via clipId/stillId
- ✅ **Database Integration**: Full CRUD operations for media assets

## API Endpoints

### 1. Upload Media File

**POST** `/api/admin/media/upload`

Upload a media file and process it for use in the application.

#### Request

- **Content-Type**: `multipart/form-data`
- **Body**:
  - `file` (file): The media file to upload
  - `type` (string): Media type - `AUDIO`, `VIDEO`, or `IMAGE`
  - `title` (string, optional): Display title for the media
  - `author` (string, optional): Author/creator of the media
  - `source` (string, optional): Source of the media
  - `license` (string, optional): License information

#### Response

```json
{
  "success": true,
  "mediaAsset": {
    "id": "clx1234567890",
    "type": "AUDIO",
    "url": "https://media.example.com/media/audio/1234567890/playlist.m3u8",
    "meta": {
      "title": "Test Audio File",
      "author": "Test Author",
      "source": "Test Source",
      "license": "Test License",
      "originalName": "test-audio.mp3",
      "size": 1024000,
      "mimeType": "audio/mpeg"
    },
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

#### Supported File Types

- **Audio**: MP3, WAV, AAC, M4A, WebM
- **Video**: MP4, WebM, AVI, MOV
- **Images**: JPEG, PNG, GIF, WebP

#### Processing

- **Audio/Video**: Automatically converted to HLS format with 2-second segments
- **Images**: Uploaded directly without processing
- **Storage**: All files stored in S3/MinIO with organized folder structure

### 2. List Media Assets

**GET** `/api/admin/media`

Retrieve a list of media assets with optional filtering.

#### Query Parameters

- `type` (string, optional): Filter by media type (`AUDIO`, `VIDEO`, `IMAGE`)
- `limit` (number, optional): Number of results to return (default: 50)
- `offset` (number, optional): Number of results to skip (default: 0)

#### Response

```json
{
  "mediaAssets": [
    {
      "id": "clx1234567890",
      "type": "AUDIO",
      "url": "https://media.example.com/media/audio/1234567890/playlist.m3u8",
      "meta": { /* metadata object */ },
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 1,
  "hasMore": false
}
```

### 3. Get Single Media Asset

**GET** `/api/admin/media/:id`

Retrieve a specific media asset by ID.

#### Response

```json
{
  "id": "clx1234567890",
  "type": "AUDIO",
  "url": "https://media.example.com/media/audio/1234567890/playlist.m3u8",
  "meta": { /* metadata object */ },
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

### 4. Delete Media Asset

**DELETE** `/api/admin/media/:id`

Delete a media asset and its associated files.

#### Response

```json
{
  "success": true
}
```

### 5. Link Media to Question

**POST** `/api/admin/questions/:questionId/media`

Link a media asset to a question.

#### Request Body

```json
{
  "mediaAssetId": "clx1234567890",
  "field": "clipId"
}
```

#### Response

```json
{
  "success": true,
  "question": {
    "id": "clx0987654321",
    "type": "MELODY",
    "payload": {
      "clipId": "clx1234567890",
      "prompt": "What song is this?",
      "answer": "Test Song"
    }
  },
  "mediaAsset": {
    "id": "clx1234567890",
    "type": "AUDIO",
    "url": "https://media.example.com/media/audio/1234567890/playlist.m3u8",
    "meta": { /* metadata object */ }
  }
}
```

### 6. Unlink Media from Question

**DELETE** `/api/admin/questions/:questionId/media`

Remove media asset link from a question.

#### Request Body

```json
{
  "field": "clipId"
}
```

#### Response

```json
{
  "success": true,
  "question": {
    "id": "clx0987654321",
    "type": "MELODY",
    "payload": {
      "clipId": null,
      "prompt": "What song is this?",
      "answer": "Test Song"
    }
  }
}
```

## Database Schema

### MediaAsset Model

```prisma
model MediaAsset {
  id        String   @id @default(cuid())
  type      MediaType
  url       String
  meta      Json     // {license, source, author, title}
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

enum MediaType {
  AUDIO
  VIDEO
  IMAGE
}
```

## Configuration

### Environment Variables

```env
# S3 Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
S3_BUCKET_NAME=erudit-battle-media
MEDIA_BASE_URL=https://media.erudit-battle.com

# Media Processing
MAX_FILE_SIZE=104857600  # 100MB
TEMP_DIR=./temp
MEDIA_DIR=./media

# HLS Configuration
HLS_SEGMENT_DURATION=2  # 2-second segments
HLS_PLAYLIST_SIZE=0     # Infinite playlist
```

### FFmpeg Configuration

The system uses FFmpeg for media processing with the following settings:

- **HLS Segments**: 2-second duration
- **Video Codec**: H.264 (libx264)
- **Audio Codec**: AAC
- **Resolution**: 1280x720 for video
- **Bitrate**: 1500k for medium quality

## Usage Examples

### Upload Audio File

```bash
curl -X POST http://localhost:3001/api/admin/media/upload \
  -F "file=@audio-file.mp3" \
  -F "type=AUDIO" \
  -F "title=Test Audio" \
  -F "author=Test Author" \
  -F "source=Test Source" \
  -F "license=CC BY 4.0"
```

### Upload Video File

```bash
curl -X POST http://localhost:3001/api/admin/media/upload \
  -F "file=@video-file.mp4" \
  -F "type=VIDEO" \
  -F "title=Test Video" \
  -F "author=Test Author"
```

### Link Media to Question

```bash
curl -X POST http://localhost:3001/api/admin/questions/clx0987654321/media \
  -H "Content-Type: application/json" \
  -d '{
    "mediaAssetId": "clx1234567890",
    "field": "clipId"
  }'
```

## Testing

Run the test script to verify functionality:

```bash
cd server
node test-media-upload.js
```

## Error Handling

The API returns appropriate HTTP status codes and error messages:

- `400 Bad Request`: Invalid file type, missing required fields
- `404 Not Found`: Media asset or question not found
- `500 Internal Server Error`: Server processing error

## Security Considerations

- File type validation on upload
- File size limits (100MB default)
- Temporary file cleanup after processing
- S3 access controls for uploaded files

## Performance Notes

- HLS generation is CPU-intensive for large files
- Consider background processing for large uploads
- S3 uploads are asynchronous and may take time
- Temporary files are cleaned up after processing
