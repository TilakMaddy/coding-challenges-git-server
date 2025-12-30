import { Session, ExecInfo } from 'ssh2';
import { spawn } from 'child_process';
import { join } from 'path';
import { existsSync } from 'fs';
import { serverConfig } from '../config';
import { logger } from '../logger';

export function handleSession(session: Session, userId: string): void {
  session.on('exec', (accept, reject, info: ExecInfo) => {
    const command = info.command;
    logger.info(`Exec request from ${userId}: ${command}`);

    // Parse the Git command
    // Handles: git-receive-pack 'repo.git' or git-receive-pack '/repo.git'
    const gitMatch = command.match(/^git-(receive|upload)-pack ['"]?\/?(.+?)['"]?$/);

    if (!gitMatch) {
      const channel = accept();
      channel.stderr.write('Error: Only git operations are allowed\n');
      channel.exit(1);
      channel.close();
      return;
    }

    const [, operation, repoPath] = gitMatch;

    // Validate repository path (security: prevent directory traversal)
    const normalizedPath = repoPath.replace(/^\//, '').replace(/\.git$/, '');
    if (normalizedPath.includes('..') || normalizedPath.includes('/')) {
      const channel = accept();
      channel.stderr.write('Error: Invalid repository path\n');
      channel.exit(1);
      channel.close();
      return;
    }

    const fullRepoPath = join(serverConfig.reposDir, `${normalizedPath}.git`);

    // Check if repository exists
    if (!existsSync(fullRepoPath)) {
      const channel = accept();
      channel.stderr.write(`Error: Repository '${normalizedPath}' not found\n`);
      channel.stderr.write('Available challenges can be found in the challenges directory.\n');
      channel.exit(1);
      channel.close();
      return;
    }

    // Execute git-receive-pack or git-upload-pack
    executeGitCommand(accept, operation, fullRepoPath, userId);
  });

  session.on('pty', (accept) => {
    accept();
  });
}

function executeGitCommand(
  accept: () => any,
  operation: string,
  repoPath: string,
  userId: string
): void {
  const channel = accept();

  // Set environment variables for hooks
  const env = {
    ...process.env,
    GIT_CHALLENGE_USER: userId,
    GIT_CHALLENGE_REPO: repoPath,
  };

  const gitProcess = spawn(`git-${operation}-pack`, [repoPath], {
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  // Handle data from SSH channel to git process stdin
  channel.on('data', (data: Buffer) => {
    gitProcess.stdin.write(data);
  });

  channel.on('eof', () => {
    gitProcess.stdin.end();
  });

  // Handle data from git process to SSH channel
  gitProcess.stdout.on('data', (data: Buffer) => {
    channel.write(data);
  });

  gitProcess.stderr.on('data', (data: Buffer) => {
    channel.stderr.write(data);
  });

  gitProcess.on('close', (code) => {
    channel.exit(code || 0);
    channel.close();
  });

  gitProcess.on('error', (err) => {
    logger.error(`Git process error: ${err.message}`);
    channel.stderr.write(`Error: ${err.message}\n`);
    channel.exit(1);
    channel.close();
  });
}
