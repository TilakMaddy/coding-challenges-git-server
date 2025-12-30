import { readFileSync } from 'fs';
import { loadChallengeConfig, getChallengeIdFromRepoPath } from '../../config';
import { RepositoryManager } from '../repository';
import { TestRunner } from '../../runner/test-runner';
import { formatMessage, formatTestResults } from '../../feedback/formatter';
import { cleanup } from '../../utils/cleanup';

interface RefUpdate {
  oldOid: string;
  newOid: string;
  refName: string;
}

function parseStdin(): RefUpdate[] {
  const input = readFileSync(0, 'utf-8');
  const lines = input.trim().split('\n').filter(Boolean);

  return lines.map((line) => {
    const [oldOid, newOid, refName] = line.split(' ');
    return { oldOid, newOid, refName };
  });
}

async function postReceiveHook(): Promise<void> {
  // GIT_CHALLENGE_REPO is set by SSH server, GIT_CHALLENGE_REPO_PATH is set by hook script
  const repoPath = process.env.GIT_CHALLENGE_REPO || process.env.GIT_CHALLENGE_REPO_PATH || '';
  const userId = process.env.GIT_CHALLENGE_USER || 'local';

  const challengeId = getChallengeIdFromRepoPath(repoPath);
  const challengeConfig = loadChallengeConfig(challengeId);

  const updates = parseStdin();
  const latestUpdate = updates[updates.length - 1];

  console.log('');
  console.log(formatMessage('success', 'Push accepted!'));
  console.log(formatMessage('info', 'Running tests...'));
  console.log('');

  const repoManager = new RepositoryManager();
  let tempDir: string | null = null;

  try {
    // Checkout pushed code to temp directory
    tempDir = repoManager.checkoutToTemp(repoPath, latestUpdate.newOid, userId);

    // Run tests
    const testRunner = new TestRunner(challengeConfig);
    const result = await testRunner.run(tempDir, challengeId);

    // Format and output results
    console.log(formatTestResults(result));

    if (result.passed) {
      console.log('');
      console.log(formatMessage('success', challengeConfig.passMessage));
      console.log('');
    } else {
      console.log('');
      console.log(formatMessage('failure', challengeConfig.failMessage));
      console.log('');
    }
  } catch (error) {
    console.error('');
    console.error(
      formatMessage('error', `Test execution failed: ${(error as Error).message}`)
    );
    console.error('');
  } finally {
    // Cleanup temp directory
    if (tempDir) {
      await cleanup(tempDir);
    }
  }
}

postReceiveHook().catch((err) => {
  console.error(formatMessage('error', err.message));
});
