import { readFileSync } from 'fs';
import { loadChallengeConfig, getChallengeIdFromRepoPath } from '../../config';
import { formatMessage } from '../../feedback/formatter';

interface RefUpdate {
  oldOid: string;
  newOid: string;
  refName: string;
}

/**
 * Parse stdin from git pre-receive hook
 * Format: <old-oid> <new-oid> <ref-name>
 */
function parseStdin(): RefUpdate[] {
  const input = readFileSync(0, 'utf-8'); // Read from stdin (fd 0)
  const lines = input.trim().split('\n').filter(Boolean);

  return lines.map((line) => {
    const [oldOid, newOid, refName] = line.split(' ');
    return { oldOid, newOid, refName };
  });
}

/**
 * Main pre-receive hook logic
 */
async function preReceiveHook(): Promise<number> {
  // GIT_CHALLENGE_REPO is set by SSH server, GIT_CHALLENGE_REPO_PATH is set by hook script
  const repoPath = process.env.GIT_CHALLENGE_REPO || process.env.GIT_CHALLENGE_REPO_PATH || '';
  const userId = process.env.GIT_CHALLENGE_USER || 'local';

  // Extract challenge ID from repo path
  const challengeId = getChallengeIdFromRepoPath(repoPath);

  try {
    const updates = parseStdin();

    // Only allow pushes to main/master branch
    for (const update of updates) {
      if (!['refs/heads/main', 'refs/heads/master'].includes(update.refName)) {
        console.error(
          formatMessage('error', `Only pushes to main or master branch are allowed`)
        );
        console.error(formatMessage('info', `You tried to push to: ${update.refName}`));
        return 1;
      }
    }

    // Validate challenge exists
    const challengeConfig = loadChallengeConfig(challengeId);

    console.log('');
    console.log(formatMessage('info', `Receiving submission from ${userId}`));
    console.log(formatMessage('info', `Challenge: "${challengeConfig.name}"`));
    console.log(formatMessage('info', 'Validating submission...'));

    return 0; // Accept the push
  } catch (error) {
    console.error('');
    console.error(
      formatMessage('error', `Validation failed: ${(error as Error).message}`)
    );
    return 1;
  }
}

// Run if executed directly
preReceiveHook()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(formatMessage('error', err.message));
    process.exit(1);
  });
