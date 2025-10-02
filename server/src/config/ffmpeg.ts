import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';

// Устанавливаем путь к FFmpeg
if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic as unknown as string);
}

// Конфигурация FFmpeg
export const ffmpegConfig = {
  // Настройки для HLS
  hls: {
    segmentDuration: 2, // секунды (2-секундные сегменты как требуется)
    playlistSize: 0, // 0 = бесконечный плейлист
    bitrate: {
      low: '500k',
      medium: '1500k',
      high: '3000k',
    },
    resolution: {
      low: '640x360',
      medium: '1280x720',
      high: '1920x1080',
    },
    audioBitrate: '128k',
    fps: 30,
  },
  
  // Настройки для обычного видео
  video: {
    codec: 'libx264',
    audioCodec: 'aac',
    bitrate: {
      low: '500k',
      medium: '1500k',
      high: '3000k',
    },
    resolution: {
      low: '640x360',
      medium: '1280x720',
      high: '1920x1080',
    },
    audioBitrate: '128k',
    fps: 30,
  },
  
  // Настройки для аудио
  audio: {
    codec: 'mp3',
    bitrate: '128k',
    sampleRate: 44100,
  },
  
  // Настройки для превью
  thumbnail: {
    size: '320x240',
    quality: 80,
    format: 'jpeg',
  },
};

// Предустановленные профили качества
export const qualityProfiles = {
  low: {
    video: {
      bitrate: ffmpegConfig.video.bitrate.low,
      resolution: ffmpegConfig.video.resolution.low,
    },
    hls: {
      bitrate: ffmpegConfig.hls.bitrate.low,
      resolution: ffmpegConfig.hls.resolution.low,
    },
  },
  medium: {
    video: {
      bitrate: ffmpegConfig.video.bitrate.medium,
      resolution: ffmpegConfig.video.resolution.medium,
    },
    hls: {
      bitrate: ffmpegConfig.hls.bitrate.medium,
      resolution: ffmpegConfig.hls.resolution.medium,
    },
  },
  high: {
    video: {
      bitrate: ffmpegConfig.video.bitrate.high,
      resolution: ffmpegConfig.video.resolution.high,
    },
    hls: {
      bitrate: ffmpegConfig.hls.bitrate.high,
      resolution: ffmpegConfig.hls.resolution.high,
    },
  },
};

export default ffmpeg;
