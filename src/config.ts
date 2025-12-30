import { readFileSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import dotenv from 'dotenv';

dotenv.config();

export interface ChallengeConfig {
  id: string;
  name: string;
  description: string;
  testCommand: string;
  testTimeout: number;
  requiredFiles: string[];
  passMessage: string;
  failMessage: string;
}

export interface ServerConfig {
  sshPort: number;
  hostKeyPath: string;
  reposDir: string;
  keysDir: string;
  submissionsDir: string;
  challengesDir: string;
  maxConcurrentTests: number;
  testTimeout: number;
}

const baseDir = resolve(__dirname, '..');

export const serverConfig: ServerConfig = {
  sshPort: parseInt(process.env.SSH_PORT || '2222', 10),
  hostKeyPath: resolve(process.env.HOST_KEY_PATH || join(baseDir, 'data/host_key')),
  reposDir: resolve(process.env.REPOS_DIR || join(baseDir, 'data/repos')),
  keysDir: resolve(process.env.KEYS_DIR || join(baseDir, 'data/keys')),
  submissionsDir: resolve(process.env.SUBMISSIONS_DIR || join(baseDir, 'data/submissions')),
  challengesDir: resolve(process.env.CHALLENGES_DIR || join(baseDir, 'challenges')),
  maxConcurrentTests: parseInt(process.env.MAX_CONCURRENT_TESTS || '5', 10),
  testTimeout: parseInt(process.env.TEST_TIMEOUT || '60000', 10),
};

export function loadChallengeConfig(challengeId: string): ChallengeConfig {
  const configPath = join(serverConfig.challengesDir, challengeId, 'config.json');
  if (!existsSync(configPath)) {
    throw new Error(`Challenge config not found: ${challengeId}`);
  }
  return JSON.parse(readFileSync(configPath, 'utf-8'));
}

export function getChallengeIdFromRepoPath(repoPath: string): string {
  // Resolve the path first (in case it's "." or relative)
  const resolvedPath = resolve(repoPath);
  return resolvedPath.split('/').pop()?.replace('.git', '') || '';
}
