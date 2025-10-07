import ffmpeg from 'fluent-ffmpeg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
const GIF_DIR = path.resolve(__dirname, '../../public/gifs');

// Ensure directories exist
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(GIF_DIR)) fs.mkdirSync(GIF_DIR, { recursive: true });

export interface ProcessVideoResult {
  gifPath: string;
  gifUrl: string;
}

export const videoToGifWithChromaKey = async (
  videoBuffer: Buffer,
  objectId: string
): Promise<ProcessVideoResult> => {
  const videoPath = path.join(UPLOAD_DIR, `${objectId}.mp4`);
  const outputVideoPath = path.join(GIF_DIR, `${objectId}.mp4`);
  const gifUrl = `/gifs/${objectId}.mp4`;

  // Save video buffer to file
  fs.writeFileSync(videoPath, videoBuffer);

  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .outputOptions([
        '-vf', 'scale=192:192:flags=lanczos',
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart'
      ])
      .output(outputVideoPath)
      .on('end', () => {
        // Clean up original video file
        fs.unlinkSync(videoPath);
        resolve({ gifPath: outputVideoPath, gifUrl });
      })
      .on('error', (err) => {
        console.error('FFmpeg error:', err);
        reject(err);
      })
      .run();
  });
};
