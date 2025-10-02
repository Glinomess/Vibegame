// Simple test to verify media upload endpoint structure
const http = require('http');
const fs = require('fs');
const path = require('path');

// Create a simple test audio file (minimal MP3 header)
const testAudioData = Buffer.from([
  // MP3 header
  0xFF, 0xFB, 0x90, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
]);

// Create multipart form data manually
const boundary = '----WebKitFormBoundary' + Math.random().toString(16).substr(2);
const CRLF = '\r\n';

let formData = '';
formData += '--' + boundary + CRLF;
formData += 'Content-Disposition: form-data; name="file"; filename="test-audio.mp3"' + CRLF;
formData += 'Content-Type: audio/mpeg' + CRLF;
formData += CRLF;
formData += testAudioData.toString('binary') + CRLF;

formData += '--' + boundary + CRLF;
formData += 'Content-Disposition: form-data; name="type"' + CRLF;
formData += CRLF;
formData += 'AUDIO' + CRLF;

formData += '--' + boundary + CRLF;
formData += 'Content-Disposition: form-data; name="title"' + CRLF;
formData += CRLF;
formData += 'Test Audio File' + CRLF;

formData += '--' + boundary + CRLF;
formData += 'Content-Disposition: form-data; name="author"' + CRLF;
formData += CRLF;
formData += 'Test Author' + CRLF;

formData += '--' + boundary + CRLF;
formData += 'Content-Disposition: form-data; name="source"' + CRLF;
formData += CRLF;
formData += 'Test Source' + CRLF;

formData += '--' + boundary + CRLF;
formData += 'Content-Disposition: form-data; name="license"' + CRLF;
formData += CRLF;
formData += 'Test License' + CRLF;

formData += '--' + boundary + '--' + CRLF;

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/admin/media/upload',
  method: 'POST',
  headers: {
    'Content-Type': 'multipart/form-data; boundary=' + boundary,
    'Content-Length': Buffer.byteLength(formData, 'binary'),
    'Authorization': 'Bearer test-token'
  }
};

console.log('Testing media upload endpoint...');
console.log('Form data length:', Buffer.byteLength(formData, 'binary'));

const req = http.request(options, (res) => {
  console.log('Status:', res.statusCode);
  console.log('Headers:', res.headers);
  
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    try {
      const result = JSON.parse(data);
      console.log('Response:', JSON.stringify(result, null, 2));
      
      if (res.statusCode === 200 && result.success) {
        console.log('✅ Media upload test passed!');
        if (result.mediaAsset && result.mediaAsset.url.includes('.m3u8')) {
          console.log('✅ HLS conversion successful');
        }
      } else {
        console.log('❌ Media upload test failed');
      }
    } catch (error) {
      console.log('Raw response:', data);
      console.log('Parse error:', error.message);
    }
  });
});

req.on('error', (error) => {
  console.error('Request error:', error.message);
});

req.write(formData, 'binary');
req.end();
