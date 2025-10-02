# Security and Legal Implementation

This document outlines the security and legal features implemented in the Erudit Battle application.

## 🔒 Security Features

### Rate Limiting

#### REST API Rate Limiting
- **General API**: 100 requests per 15 minutes per IP
- **Room Creation**: 10 rooms per hour per IP
- **Media Upload**: 5 uploads per hour per IP
- **Answer Submission**: 10 answers per minute per room per IP
- **Strict Endpoints**: 10 requests per 15 minutes per IP (admin functions)

#### WebSocket Rate Limiting
- **Answer Submission**: 5 answers per minute per socket per room
- **Round Start**: 2 round starts per minute per socket
- **Room Join**: 10 room joins per minute per socket

#### Implementation Details
- Uses Redis for distributed rate limiting across multiple server instances
- Automatic cleanup of expired rate limit keys
- Rate limit headers included in responses
- Graceful degradation on Redis errors

### Anti-Spam Protection

#### Text Analysis
- Detects excessive word repetition (3+ occurrences)
- Identifies excessive special characters (>50% ratio)
- Blocks common spam patterns:
  - Repeated characters (aaaaa)
  - Repeated word patterns
  - URLs in answer submissions
  - Common spam keywords

#### Implementation
- Applied to all answer submissions via WebSocket
- Applied to nickname filtering
- Real-time analysis without external dependencies

### Nickname Filtering

#### Content Filtering
- Removes profanity in English and Russian
- Filters excessive special characters
- Limits nickname length to 50 characters
- Generates fallback nickname if filtered content is empty

#### Supported Languages
- English profanity patterns
- Russian profanity patterns
- Extensible for additional languages

### Security Headers

#### HTTP Security Headers
- **Content Security Policy**: Restricts resource loading
- **HSTS**: Forces HTTPS with 1-year max-age
- **X-Frame-Options**: Prevents clickjacking
- **X-Content-Type-Options**: Prevents MIME sniffing
- **X-XSS-Protection**: Browser XSS protection
- **Referrer Policy**: Controls referrer information

#### CORS Configuration
- Configurable allowed origins via environment variables
- Proper preflight handling
- Secure default settings

## ⚖️ Legal Features

### Media License Verification

#### Required License Information
- **Title**: Media asset title (1-200 characters)
- **Author**: Creator attribution (1-100 characters)
- **Source**: Source of the media (1-200 characters)
- **License**: Standardized license type
- **Attribution**: Optional attribution text
- **Commercial Use**: Boolean flag
- **Modification Allowed**: Boolean flag

#### Supported License Types
- CC0 (Public Domain)
- CC-BY (Creative Commons Attribution)
- CC-BY-SA (Creative Commons Attribution-ShareAlike)
- CC-BY-NC (Creative Commons Attribution-NonCommercial)
- CC-BY-NC-SA (Creative Commons Attribution-NonCommercial-ShareAlike)
- CC-BY-ND (Creative Commons Attribution-NoDerivatives)
- CC-BY-NC-ND (Creative Commons Attribution-NonCommercial-NoDerivatives)
- Public Domain
- Fair Use
- All Rights Reserved
- Unknown

### Media Attribution

#### Metadata Storage
All media assets include comprehensive metadata:
```json
{
  "title": "Asset Title",
  "author": "Creator Name",
  "source": "Source Information",
  "license": "CC-BY",
  "attribution": "Attribution text",
  "commercialUse": true,
  "modificationAllowed": true,
  "originalName": "original-file.mp4",
  "size": 1024000,
  "mimeType": "video/mp4",
  "uploadedAt": "2024-01-01T00:00:00.000Z"
}
```

### Search Engine Optimization

#### Media Asset Protection
- **X-Robots-Tag**: `noindex, nofollow` for all media endpoints
- Prevents search engine indexing of media assets
- Protects copyrighted content from discovery

#### Cache Control Headers
- **HLS Playlists (.m3u8)**: 1 hour cache
- **HLS Segments (.ts)**: 1 hour cache
- **Video Files**: 1 day cache
- **Audio Files**: 1 day cache
- **Images**: 1 week cache

## 🛡️ Implementation Architecture

### Middleware Structure
```
server/src/middleware/
├── rate-limit.ts    # Rate limiting implementations
└── security.ts      # Security headers and content filtering
```

### Rate Limiting Flow
1. Request arrives at endpoint
2. Rate limiter checks Redis for current count
3. If under limit: increment counter and proceed
4. If over limit: return 429 with retry-after header
5. Counter expires automatically

### Anti-Spam Flow
1. Extract text fields from submission
2. Apply spam detection algorithms
3. If spam detected: reject with error message
4. If clean: proceed with normal processing

### License Validation Flow
1. Parse license data from request
2. Validate against schema
3. Store in MediaAsset.meta field
4. Use for attribution display

## 🔧 Configuration

### Environment Variables
```bash
# CORS Configuration
CORS_ORIGIN=https://example.com,https://app.example.com

# Redis Configuration (for rate limiting)
REDIS_URL=redis://localhost:6379

# Database Configuration
DATABASE_URL=postgresql://user:password@localhost:5432/erudit_battle
```

### Rate Limiting Configuration
All rate limits can be adjusted in `server/src/middleware/rate-limit.ts`:
- Window sizes (ms)
- Request limits per window
- Key generation strategies

### Security Configuration
Security settings can be modified in `server/src/middleware/security.ts`:
- CSP directives
- Profanity patterns
- Spam detection rules

## 📊 Monitoring and Logging

### Rate Limit Monitoring
- Rate limit violations logged to console
- Redis keys include timestamps for analysis
- Response headers provide client feedback

### Security Event Logging
- Spam detection events logged
- Profanity filtering events logged
- License validation errors logged

### Sentry Integration
- All security middleware integrated with Sentry
- Error tracking for rate limiting failures
- Performance monitoring for security checks

## 🚀 Performance Considerations

### Redis Optimization
- Efficient key naming strategy
- Automatic expiration prevents memory leaks
- Graceful degradation on Redis failures

### Memory Usage
- Anti-spam analysis uses minimal memory
- Text processing optimized for performance
- No external API calls for content filtering

### Caching Strategy
- Appropriate cache headers for different media types
- HLS-specific caching for streaming content
- Image optimization through proper cache control

## ✅ Compliance Features

### GDPR Compliance
- No personal data stored in rate limiting
- IP addresses used only for rate limiting (not stored)
- User consent for media uploads with license information

### Copyright Protection
- Comprehensive license tracking
- Attribution requirements enforced
- Search engine indexing blocked for media assets

### Content Moderation
- Automated profanity filtering
- Spam detection and prevention
- User-generated content monitoring

## 🔄 Future Enhancements

### Planned Features
- Machine learning-based spam detection
- Advanced content moderation tools
- License compliance reporting
- Automated DMCA handling

### Scalability Improvements
- Distributed rate limiting across regions
- Advanced caching strategies
- Performance optimization for high traffic

This implementation provides a robust foundation for security and legal compliance while maintaining high performance and user experience.
