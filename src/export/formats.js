import {
  Mp4OutputFormat,
  WebMOutputFormat,
  getFirstEncodableVideoCodec,
  getFirstEncodableAudioCodec,
} from 'mediabunny';

/** Elige el mejor contenedor y códecs que el navegador puede codificar (MP4 primero, WebM como respaldo). */
export async function pickOutputFormat(width, height) {
  const mp4Video = await getFirstEncodableVideoCodec(['avc', 'hevc'], { width, height });
  if (mp4Video) {
    return {
      format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
      videoCodec: mp4Video,
      audioCodec: await getFirstEncodableAudioCodec(['aac', 'opus']),
    };
  }
  const webmVideo = await getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], { width, height });
  if (webmVideo) {
    return {
      format: new WebMOutputFormat(),
      videoCodec: webmVideo,
      audioCodec: await getFirstEncodableAudioCodec(['opus', 'vorbis']),
    };
  }
  return null;
}
