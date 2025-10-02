const FormData = require('form-data');
const fs = require('fs');
const fetch = require('node-fetch');

async function testMediaUpload() {
  try {
    console.log('Testing media upload endpoint...');
    
    // Create a simple test audio file (1 second of silence)
    const testAudioBuffer = Buffer.from([
      0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
    ]);
    
    const formData = new FormData();
    formData.append('file', testAudioBuffer, {
      filename: 'test-audio.mp3',
      contentType: 'audio/mpeg'
    });
    formData.append('type', 'AUDIO');
    formData.append('title', 'Test Audio File');
    formData.append('author', 'Test Author');
    formData.append('source', 'Test Source');
    formData.append('license', 'Test License');
    
    const response = await fetch('http://localhost:3001/api/admin/media/upload', {
      method: 'POST',
      body: formData,
      headers: {
        ...formData.getHeaders(),
        'Authorization': 'Bearer test-token' // You may need to adjust this
      }
    });
    
    const result = await response.json();
    
    if (response.ok) {
      console.log('✅ Media upload successful!');
      console.log('Response:', JSON.stringify(result, null, 2));
      
      // Verify the response structure
      if (result.success && result.mediaAsset) {
        console.log('✅ MediaAsset created successfully');
        console.log('MediaAsset ID:', result.mediaAsset.id);
        console.log('MediaAsset URL:', result.mediaAsset.url);
        console.log('MediaAsset Type:', result.mediaAsset.type);
        console.log('Metadata:', result.mediaAsset.meta);
        
        // Check if URL is HLS format
        if (result.mediaAsset.url.includes('.m3u8')) {
          console.log('✅ HLS conversion successful - URL contains .m3u8');
        } else {
          console.log('⚠️  HLS conversion may have failed - URL does not contain .m3u8');
        }
      } else {
        console.log('❌ MediaAsset creation failed');
      }
    } else {
      console.log('❌ Media upload failed');
      console.log('Status:', response.status);
      console.log('Response:', result);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testMediaUpload();