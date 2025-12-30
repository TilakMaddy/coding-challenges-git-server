import { execSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, chmodSync, cpSync } from 'fs';
import { join, resolve } from 'path';
import { serverConfig } from '../config';
import { logger } from '../logger';

export class RepositoryManager {
  /**
   * Initialize a bare repository for a challenge
   */
  initBareRepo(challengeId: string): string {
    const repoPath = join(serverConfig.reposDir, `${challengeId}.git`);

    if (existsSync(repoPath)) {
      logger.info(`Repository already exists: ${repoPath}`);
      this.installHooks(repoPath);
      return repoPath;
    }

    // Create bare repository
    mkdirSync(repoPath, { recursive: true });
    execSync('git init --bare', { cwd: repoPath, stdio: 'pipe' });

    // Set default branch to main
    execSync('git symbolic-ref HEAD refs/heads/main', { cwd: repoPath, stdio: 'pipe' });

    // Install hooks
    this.installHooks(repoPath);

    logger.info(`Created bare repository: ${repoPath}`);
    return repoPath;
  }

  /**
   * Install server-side hooks
   */
  private installHooks(repoPath: string): void {
    const hooksDir = join(repoPath, 'hooks');

    if (!existsSync(hooksDir)) {
      mkdirSync(hooksDir, { recursive: true });
    }

    const projectRoot = resolve(__dirname, '../..');

    // Pre-receive hook - runs before refs are updated
    // Save the absolute repo path before cd'ing away
    const preReceiveHook = `#!/bin/bash
# Pre-receive hook - validates push before accepting
REPO_PATH="$(cd "$GIT_DIR" && pwd)"
export GIT_CHALLENGE_REPO_PATH="$REPO_PATH"
cd "${projectRoot}"
exec npx ts-node src/git/hooks/pre-receive.ts "$@"
`;

    // Post-receive hook - runs after refs are updated
    const postReceiveHook = `#!/bin/bash
# Post-receive hook - runs tests and sends feedback
REPO_PATH="$(cd "$GIT_DIR" && pwd)"
export GIT_CHALLENGE_REPO_PATH="$REPO_PATH"
cd "${projectRoot}"
exec npx ts-node src/git/hooks/post-receive.ts "$@"
`;

    writeFileSync(join(hooksDir, 'pre-receive'), preReceiveHook);
    writeFileSync(join(hooksDir, 'post-receive'), postReceiveHook);

    // Make hooks executable
    chmodSync(join(hooksDir, 'pre-receive'), '755');
    chmodSync(join(hooksDir, 'post-receive'), '755');

    logger.info(`Installed hooks in: ${hooksDir}`);
  }

  /**
   * Clone user's pushed code to a temporary directory
   */
  checkoutToTemp(repoPath: string, commitHash: string, userId: string): string {
    const tempDir = join(serverConfig.submissionsDir, `${userId}-${Date.now()}`);

    // Ensure repo path is absolute
    const absoluteRepoPath = resolve(repoPath);

    mkdirSync(tempDir, { recursive: true });

    // Create env without GIT_DIR to avoid interference from hook environment
    const cleanEnv = { ...process.env };
    delete cleanEnv.GIT_DIR;
    delete cleanEnv.GIT_WORK_TREE;

    // Clone from bare repo
    execSync(`git clone "${absoluteRepoPath}" .`, { cwd: tempDir, stdio: 'pipe', env: cleanEnv });

    // Checkout the specific commit
    execSync(`git checkout ${commitHash}`, { cwd: tempDir, stdio: 'pipe', env: cleanEnv });

    return tempDir;
  }

  /**
   * Copy starter code to a directory (for users to clone initially)
   */
  initStarterCode(challengeId: string): void {
    const challengeDir = join(serverConfig.challengesDir, challengeId);
    const repoPath = join(serverConfig.reposDir, `${challengeId}.git`);

    if (!existsSync(challengeDir)) {
      logger.warn(`Challenge directory not found: ${challengeId}`);
      return;
    }

    // Check if repo already has commits
    try {
      execSync('git rev-parse --verify HEAD', { cwd: repoPath, stdio: 'pipe' });
      logger.info(`Starter code already exists for: ${challengeId}`);
      return;
    } catch {
      // No commits yet, continue with initialization
    }

    // Create a temporary working directory
    const tempDir = join(serverConfig.submissionsDir, `init-${challengeId}-${Date.now()}`);
    mkdirSync(tempDir, { recursive: true });

    try {
      // Initialize a new git repo (don't clone empty bare repo)
      execSync('git init', { cwd: tempDir, stdio: 'pipe' });
      execSync('git checkout -b main', { cwd: tempDir, stdio: 'pipe' });

      // Configure git user for this repo
      execSync('git config user.email "challenge@git-challenge-server"', { cwd: tempDir, stdio: 'pipe' });
      execSync('git config user.name "Git Challenge Server"', { cwd: tempDir, stdio: 'pipe' });

      // Copy challenge files (excluding tests/ and config.json which are server-side only)
      const entries = require('fs').readdirSync(challengeDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'tests' || entry.name === 'config.json') continue;
        const srcPath = join(challengeDir, entry.name);
        const destPath = join(tempDir, entry.name);
        cpSync(srcPath, destPath, { recursive: true });
      }

      // Add remote and commit
      execSync(`git remote add origin "${repoPath}"`, { cwd: tempDir, stdio: 'pipe' });
      execSync('git add -A', { cwd: tempDir, stdio: 'pipe' });
      execSync('git commit -m "Initial starter code"', { cwd: tempDir, stdio: 'pipe' });
      execSync('git push -u origin main', { cwd: tempDir, stdio: 'pipe' });

      logger.info(`Initialized starter code for: ${challengeId}`);
    } catch (error) {
      logger.error(`Failed to initialize starter code: ${(error as Error).message}`);
    } finally {
      // Clean up temp directory
      try {
        execSync(`rm -rf "${tempDir}"`, { stdio: 'pipe' });
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
