import ffmpeg from 'fluent-ffmpeg';

const videoPath = 'uploads/1759818524341.mp4';
const gifPath = 'public/gifs/test2.gif';

console.log('Testing FFmpeg with fluent-ffmpeg...');

ffmpeg(videoPath)
  .outputOptions([
    '-vf', 'colorkey=0x00FF00:0.3:0.2,fps=15,scale=192:192:flags=lanczos',
    '-loop', '0'
  ])
  .output(gifPath)
  .on('start', (cmd) => {
    console.log('FFmpeg command:', cmd);
  })
  .on('end', () => {
    console.log('✅ Success!');
    process.exit(0);
  })
  .on('error', (err) => {
    console.error('❌ Error:', err.message);
    process.exit(1);
  })
  .run();
