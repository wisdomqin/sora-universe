import fetch from 'node-fetch';
import { config } from '../config/index.js';

export interface CreateVideoParams {
  prompt: string;
  model?: string;
  inputReference?: string;
}

interface VideoGenerationResponse {
  task_id: string;
}

interface VideoStatusResponse {
  task_id: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'FAILURE';
  progress: string;
  fail_reason?: string;
  data: {
    output: string;
  };
}

export const createVideo = async (params: CreateVideoParams) => {
  const fullPrompt = config.sora.promptTemplate.replace('{prompt}', params.prompt);

  const response = await fetch(`${config.openai.baseURL}/v2/videos/generations`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.openai.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: fullPrompt,
      model: params.model || config.sora.model,
      aspect_ratio: config.sora.aspectRatio,
      hd: config.sora.hd,
      duration: config.sora.duration,
    }),
  });

  const data = await response.json() as VideoGenerationResponse;
  return { id: data.task_id };
};

export const pollVideoStatus = async (taskId: string) => {
  const response = await fetch(`${config.openai.baseURL}/v2/videos/generations/${taskId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${config.openai.apiKey}`,
      'Content-Type': 'application/json',
    },
  });

  const data = await response.json() as VideoStatusResponse;

  // 转换为OpenAI格式
  return {
    id: data.task_id,
    status: data.status === 'SUCCESS' ? 'completed' :
            (data.status === 'FAILED' || data.status === 'FAILURE') ? 'failed' :
            data.status === 'IN_PROGRESS' ? 'in_progress' : 'queued',
    progress: parseInt(data.progress) || 0,
    error: data.fail_reason ? { message: data.fail_reason } : undefined,
    output_url: data.data?.output,
    fail_reason: data.fail_reason,
  };
};

export const downloadVideoContent = async (taskId: string) => {
  const status = await pollVideoStatus(taskId);

  if (!status.output_url) {
    throw new Error('Video URL not available');
  }

  const response = await fetch(status.output_url);
  const buffer = await response.buffer();

  return {
    arrayBuffer: async () => buffer,
  };
};
