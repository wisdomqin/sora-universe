import Bull from 'bull';
import { db } from '../db/jsonDb.js';
import { createVideo, pollVideoStatus, downloadVideoContent } from '../services/soraService.js';
import { videoToGifWithChromaKey } from '../services/videoProcessor.js';
import { config } from '../config/index.js';

export const videoQueue = new Bull('video-generation', {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
  },
});

interface VideoJobData {
  objectId: string;
  prompt: string;
  model?: string;
  inputReference?: string;
}

videoQueue.process(3, async (job: Bull.Job<VideoJobData>) => {
  const { objectId, prompt, model, inputReference } = job.data;

  try {
    console.log(`\n🎬 [${objectId}] Starting video generation`);
    console.log(`   Prompt: ${prompt}`);
    console.log(`   Model: ${model || 'default'}`);

    // Update status to processing
    db.gameObjects.findByIdAndUpdate(objectId, { status: 'processing' });

    // Step 1: Create video with Sora
    console.log(`📤 [${objectId}] Step 1: Submitting to Sora API...`);
    job.progress(10);
    const video = await createVideo({ prompt, model, inputReference });
    console.log(`✅ [${objectId}] Video task created, ID: ${video.id}`);

    db.gameObjects.findByIdAndUpdate(objectId, { videoId: video.id });

    // Step 2: Poll until completed
    console.log(`⏳ [${objectId}] Step 2: Polling for completion...`);
    job.progress(30);
    let videoStatus = await pollVideoStatus(video.id);
    console.log(`   Status: ${videoStatus.status}, Progress: ${videoStatus.progress}%`);

    while (videoStatus.status === 'queued' || videoStatus.status === 'in_progress' ||
           videoStatus.status === 'PENDING' || videoStatus.status === 'IN_PROGRESS') {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5 seconds
      videoStatus = await pollVideoStatus(video.id);

      const progress = videoStatus.progress || 0;
      console.log(`   Status: ${videoStatus.status}, Progress: ${progress}%`);
      job.progress(30 + (progress * 0.5)); // 30% - 80%
    }

    if (videoStatus.status === 'failed' || videoStatus.status === 'FAILED' || videoStatus.status === 'FAILURE') {
      const errorMessage = videoStatus.error?.message || videoStatus.fail_reason || 'Unknown error';
      console.error(`❌ [${objectId}] Video generation failed: ${errorMessage}`);
      throw new Error(`Video generation failed: ${errorMessage}`);
    }

    console.log(`✅ [${objectId}] Video generation completed!`);

    // Step 3: Download video
    console.log(`📥 [${objectId}] Step 3: Downloading video...`);
    job.progress(85);
    const videoContent = await downloadVideoContent(video.id);
    const videoBuffer = Buffer.from(await videoContent.arrayBuffer());
    console.log(`✅ [${objectId}] Downloaded ${videoBuffer.length} bytes`);

    // Step 4: Convert to GIF with chroma key
    console.log(`🎨 [${objectId}] Step 4: Converting to GIF with chroma key...`);
    job.progress(90);
    const { gifUrl } = await videoToGifWithChromaKey(videoBuffer, objectId);
    console.log(`✅ [${objectId}] GIF created: ${gifUrl}`);

    // Step 5: Classify if animal
    console.log(`🤖 [${objectId}] Step 5: Classifying object...`);
    const { isAnimal } = await import('../services/aiService.js');
    const gameObject = db.gameObjects.findById(objectId);
    const isAnimalResult = gameObject ? await isAnimal(gameObject.name) : false;
    console.log(`🤖 [${objectId}] Is animal: ${isAnimalResult}`);

    // Step 6: Update database
    console.log(`💾 [${objectId}] Step 6: Updating database...`);
    job.progress(100);
    db.gameObjects.findByIdAndUpdate(objectId, {
      status: 'completed',
      gifUrl,
      isAnimal: isAnimalResult,
    });

    console.log(`🎉 [${objectId}] All done!`);
    return { success: true, gifUrl, isAnimal: isAnimalResult };
  } catch (error: any) {
    console.error(`❌ [${objectId}] Error: ${error.message}`);
    console.error(error.stack);
    db.gameObjects.findByIdAndUpdate(objectId, {
      status: 'failed',
      error: error.message,
    });
    throw error;
  }
});

export const addVideoJob = async (data: VideoJobData) => {
  return await videoQueue.add(data);
};
