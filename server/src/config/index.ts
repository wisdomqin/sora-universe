import yaml from 'js-yaml';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface Config {
  openai: {
    apiKey: string;
    baseURL: string;
  };
  server: {
    port: number;
    mongoUri: string;
  };
  redis: {
    host: string;
    port: number;
  };
  sora: {
    model: string;
    size: string;
    seconds: number;
    promptTemplate: string;
  };
}

const configPath = path.resolve(__dirname, '../../../config.yaml');
const configFile = fs.readFileSync(configPath, 'utf8');
export const config = yaml.load(configFile) as Config;
