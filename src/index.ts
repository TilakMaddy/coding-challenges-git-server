import { startServer } from './ssh/server';
import { RepositoryManager } from './git/repository';
import { serverConfig } from './config';
import { logger } from './logger';
import { mkdirSync, existsSync } from 'fs';

async function main() {
  logger.info('Starting Git Challenge Server...');
  logger.info('');

  // Ensure required directories exist
  const directories = [
    serverConfig.reposDir,
    serverConfig.keysDir,
    serverConfig.submissionsDir,
  ];

  for (const dir of directories) {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
      logger.info(`Created directory: ${dir}`);
    }
  }

  // Check for host key
  if (!existsSync(serverConfig.hostKeyPath)) {
    logger.error(`Host key not found at: ${serverConfig.hostKeyPath}`);
    logger.error('Run: npm run setup to generate one');
    process.exit(1);
  }

  // Initialize repositories for all challenges
  const repoManager = new RepositoryManager();
  const challengeId = 'challenge-1'; // For single challenge setup

  try {
    repoManager.initBareRepo(challengeId);
    // Initialize starter code so users have something to clone
    repoManager.initStarterCode(challengeId);
  } catch (error) {
    logger.error(`Failed to initialize repository: ${(error as Error).message}`);
    process.exit(1);
  }

  // Start SSH server
  startServer();
}

main().catch((error) => {
  logger.error(`Fatal error: ${error}`);
  process.exit(1);
});
