# Mass Import and Media Audit Guide

This guide covers the mass import functionality and media audit endpoint for managing question packs and identifying placeholder media.

## 📦 Mass Import Scripts

### Overview

The mass import system allows you to import multiple pack files (`pack_*.json`) in batch using command-line scripts. This is useful for:

- Bulk importing question packs
- Automated deployment of content
- Testing and development workflows

### Available Scripts

#### 1. Bash Script (Linux/macOS)
```bash
./scripts/mass-import.sh [server_url] [packs_directory]
```

**Example:**
```bash
# Import all packs from default location
./scripts/mass-import.sh

# Import from custom directory
./scripts/mass-import.sh http://localhost:8787 my-packs/

# Make executable if needed
chmod +x scripts/mass-import.sh
```

#### 2. PowerShell Script (Windows)
```powershell
.\scripts\mass-import.ps1 [server_url] [packs_directory]
```

**Example:**
```powershell
# Import all packs from default location
.\scripts\mass-import.ps1

# Import from custom directory
.\scripts\mass-import.ps1 http://localhost:8787 my-packs/
```

#### 3. Batch Script (Windows)
```cmd
scripts\mass-import.bat [server_url] [packs_directory]
```

**Example:**
```cmd
scripts\mass-import.bat http://localhost:8787 packs/
```

### Prerequisites

- **jq**: Required for JSON parsing in bash/batch scripts
  - Ubuntu/Debian: `sudo apt-get install jq`
  - macOS: `brew install jq`
  - Windows: `choco install jq` or download from [jq website](https://stedolan.github.io/jq/download/)

- **curl**: Usually pre-installed on most systems
- **PowerShell**: For PowerShell script (Windows 10+)

### Pack File Format

The scripts expect pack files in the following format:

```json
{
  "id": "pack-unique-id",
  "name": "Pack Display Name",
  "description": "Optional description",
  "locale": "ru",
  "version": "1.0.0",
  "author": "Author Name",
  "category": "CATEGORY",
  "tags": ["tag1", "tag2"],
  "difficulty": 2,
  "questions": [
    {
      "type": "BLITZ",
      "locale": "ru",
      "category": "GENERAL",
      "difficulty": 2,
      "payload": {
        "prompt": "Question text",
        "options": ["A", "B", "C", "D"],
        "answerIndex": 0,
        "answer": "Correct answer",
        "explanation": "Explanation"
      },
      "source": "pack-source",
      "tags": ["tag1", "tag2"]
    }
  ]
}
```

### Script Features

- **Progress tracking**: Shows import progress for each file
- **Error handling**: Displays validation errors and connection issues
- **Statistics**: Provides summary of successful/failed imports
- **Flexible filtering**: Supports custom server URLs and directories
- **JSON validation**: Validates responses from the API

### Example Output

```
🚀 Starting mass import of pack files...
Server: http://localhost:8787
Packs directory: packs/

📦 Found 3 pack files to import

📁 Importing pack_001.json...
✅ Successfully imported 15 questions
📋 Pack catalog ID: clx1234567890

📁 Importing pack_002.json...
✅ Successfully imported 12 questions
⚠️  2 validation errors found
  - 5: Invalid difficulty level
  - 8: Missing required field

📁 Importing pack_003.json...
❌ Failed to connect to server

📊 Import Summary:
✅ Successful imports: 2
❌ Failed imports: 1
📦 Total questions imported: 27
```

## 🔍 Media Audit Endpoint

### Overview

The media audit endpoint helps identify questions that contain placeholder media IDs that need to be replaced with actual media assets.

### Endpoint

```
GET /api/admin/audit/media-placeholders
```

### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `packId` | string | - | Filter by specific pack ID |
| `type` | string | - | Filter by question type (`MELODY` or `SCENE`) |
| `limit` | number | 100 | Maximum number of results |
| `offset` | number | 0 | Pagination offset |

### Example Requests

```bash
# Get all placeholder media
curl "http://localhost:8787/api/admin/audit/media-placeholders"

# Filter by pack
curl "http://localhost:8787/api/admin/audit/media-placeholders?packId=my-pack-001"

# Filter by type
curl "http://localhost:8787/api/admin/audit/media-placeholders?type=MELODY"

# Pagination
curl "http://localhost:8787/api/admin/audit/media-placeholders?limit=50&offset=100"
```

### Response Format

```json
{
  "success": true,
  "stats": {
    "totalQuestions": 150,
    "placeholderQuestions": 23,
    "byType": {
      "MELODY": 15,
      "SCENE": 8
    },
    "byPack": [
      {
        "packId": "pack-001",
        "packName": "Music Pack",
        "totalQuestions": 25,
        "placeholderQuestions": 15,
        "byType": {
          "MELODY": 15,
          "SCENE": 0
        }
      }
    ],
    "hasMore": true
  },
  "questions": [
    {
      "id": "q123",
      "type": "MELODY",
      "locale": "ru",
      "category": "MUSIC",
      "difficulty": 2,
      "packId": "pack-001",
      "packName": "Music Pack",
      "mediaField": "clipId",
      "placeholderValue": "placeholder-audio-001",
      "mediaType": "AUDIO",
      "isPlaceholder": true,
      "requiresReplacement": true,
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "pagination": {
    "limit": 100,
    "offset": 0,
    "total": 23,
    "hasMore": false
  }
}
```

### Placeholder Detection

The endpoint identifies placeholder media using the following patterns:

- **clipId** (MELODY questions): Contains `placeholder-` prefix
- **stillId** (SCENE questions): Contains `placeholder-` prefix

### Use Cases

1. **Content Review**: Identify questions that need media replacement
2. **Quality Assurance**: Ensure all media placeholders are replaced before publishing
3. **Progress Tracking**: Monitor media replacement progress
4. **Bulk Operations**: Get lists of questions for batch media replacement

## 🧪 Testing

### Test Script

Run the comprehensive test script to verify both features:

```bash
node test-mass-import-and-audit.js
```

This script will:
- Test the media audit endpoint
- Create test pack files with placeholder media
- Test the mass import functionality
- Clean up test files

### Manual Testing

1. **Test Media Audit**:
   ```bash
   curl "http://localhost:8787/api/admin/audit/media-placeholders" | jq .
   ```

2. **Test Mass Import**:
   ```bash
   # Create a test pack file
   echo '{"id":"test","name":"Test","questions":[]}' > test-pack.json
   
   # Import it
   curl -X POST http://localhost:8787/api/admin/questions/import \
     -H "Content-Type: application/json" \
     --data-binary "@test-pack.json"
   ```

## 🔧 Troubleshooting

### Common Issues

1. **jq not found**: Install jq using your package manager
2. **Connection refused**: Ensure the server is running on the specified URL
3. **Permission denied**: Make scripts executable with `chmod +x`
4. **Invalid JSON**: Check that pack files are valid JSON format

### Debug Mode

Add verbose output to scripts by modifying the curl commands:

```bash
# Add -v flag for verbose output
curl -v -X POST ...
```

### Server Logs

Check server logs for detailed error information:

```bash
# If using Docker
docker logs erudit-battle-server

# If running locally
npm run dev
```

## 📚 Related Documentation

- [Pack Import System](IMPORT-README.md)
- [Media Management Guide](MEDIA-MANAGEMENT-GUIDE.md)
- [API Documentation](QUESTIONS-API-README.md)
- [Deployment Guide](DEPLOYMENT-GUIDE.md)

