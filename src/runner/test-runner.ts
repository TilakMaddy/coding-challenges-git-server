import { spawn } from 'child_process';
import { join } from 'path';
import { existsSync, mkdirSync, cpSync, readFileSync } from 'fs';
import { ChallengeConfig, serverConfig } from '../config';

export interface TestResult {
  passed: boolean;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  output: string;
  errors: string[];
  duration: number;
}

export class TestRunner {
  private config: ChallengeConfig;
  private static activeTests = 0;

  constructor(config: ChallengeConfig) {
    this.config = config;
  }

  async run(submissionDir: string, challengeId: string): Promise<TestResult> {
    // Wait for semaphore if too many concurrent tests
    await this.acquireSemaphore();

    try {
      // Copy test files to submission directory
      await this.copyTestFiles(submissionDir, challengeId);

      // Install dependencies if needed
      await this.installDependencies(submissionDir);

      // Execute tests
      return await this.executeTests(submissionDir);
    } finally {
      this.releaseSemaphore();
    }
  }

  private async acquireSemaphore(): Promise<void> {
    while (TestRunner.activeTests >= serverConfig.maxConcurrentTests) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    TestRunner.activeTests++;
  }

  private releaseSemaphore(): void {
    TestRunner.activeTests--;
  }

  private async copyTestFiles(
    submissionDir: string,
    challengeId: string
  ): Promise<void> {
    const testsSource = join(serverConfig.challengesDir, challengeId, 'tests');
    const testsDest = join(submissionDir, '__challenge_tests__');

    if (!existsSync(testsSource)) {
      throw new Error(`Test files not found for challenge: ${challengeId}`);
    }

    // Copy test files recursively
    mkdirSync(testsDest, { recursive: true });
    cpSync(testsSource, testsDest, { recursive: true });

    // Also copy jest config if it exists in the challenge directory
    const jestConfigSource = join(serverConfig.challengesDir, challengeId, 'jest.config.js');
    if (existsSync(jestConfigSource)) {
      cpSync(jestConfigSource, join(submissionDir, 'jest.config.js'));
    }

    // Copy tsconfig.json for ts-jest
    const tsconfigSource = join(serverConfig.challengesDir, challengeId, 'tsconfig.json');
    if (existsSync(tsconfigSource)) {
      cpSync(tsconfigSource, join(submissionDir, 'tsconfig.json'));
    }
  }

  private async installDependencies(submissionDir: string): Promise<void> {
    const packageJson = join(submissionDir, 'package.json');

    if (!existsSync(packageJson)) {
      // Create a minimal package.json for running tests
      const minimalPackage = {
        name: 'submission',
        version: '1.0.0',
        scripts: {
          test: 'jest',
        },
        devDependencies: {
          jest: '^29.7.0',
          '@types/jest': '^29.5.0',
          typescript: '^5.3.0',
          'ts-jest': '^29.1.0',
        },
      };
      require('fs').writeFileSync(packageJson, JSON.stringify(minimalPackage, null, 2));
    }

    return new Promise((resolve, reject) => {
      const npm = spawn('npm', ['install', '--silent', '--no-audit', '--no-fund'], {
        cwd: submissionDir,
        timeout: 60000,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      npm.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error('Failed to install dependencies'));
        }
      });

      npm.on('error', reject);
    });
  }

  private async executeTests(submissionDir: string): Promise<TestResult> {
    const startTime = Date.now();

    return new Promise((resolve) => {
      const testProcess = spawn(
        'npx',
        ['jest', '--json', '--testPathPattern=__challenge_tests__', '--passWithNoTests'],
        {
          cwd: submissionDir,
          timeout: this.config.testTimeout,
          env: {
            ...process.env,
            NODE_ENV: 'test',
            // Prevent user code from reading sensitive env vars
            GIT_CHALLENGE_USER: undefined,
            GIT_CHALLENGE_REPO: undefined,
          },
        }
      );

      let stdout = '';
      let stderr = '';

      testProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      testProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      testProcess.on('close', (code) => {
        const duration = Date.now() - startTime;

        try {
          // Jest outputs JSON to stdout
          const jestResult = JSON.parse(stdout);
          resolve({
            passed: jestResult.success,
            totalTests: jestResult.numTotalTests || 0,
            passedTests: jestResult.numPassedTests || 0,
            failedTests: jestResult.numFailedTests || 0,
            output: this.formatJestOutput(jestResult),
            errors: this.extractErrors(jestResult),
            duration,
          });
        } catch {
          // Jest output wasn't JSON (might have crashed)
          resolve({
            passed: false,
            totalTests: 0,
            passedTests: 0,
            failedTests: 0,
            output: stderr || stdout || 'Test execution failed',
            errors: ['Test execution failed unexpectedly'],
            duration,
          });
        }
      });

      testProcess.on('error', (err) => {
        resolve({
          passed: false,
          totalTests: 0,
          passedTests: 0,
          failedTests: 0,
          output: '',
          errors: [err.message],
          duration: Date.now() - startTime,
        });
      });
    });
  }

  private formatJestOutput(jestResult: any): string {
    const lines: string[] = [];

    for (const testResult of jestResult.testResults || []) {
      for (const assertion of testResult.assertionResults || []) {
        const status = assertion.status === 'passed' ? '\u2713' : '\u2717';
        lines.push(`  ${status} ${assertion.title}`);
      }
    }

    return lines.join('\n');
  }

  private extractErrors(jestResult: any): string[] {
    const errors: string[] = [];

    for (const testResult of jestResult.testResults || []) {
      for (const assertion of testResult.assertionResults || []) {
        if (assertion.status === 'failed') {
          const message = assertion.failureMessages?.[0] || 'Test failed';
          // Clean up Jest's verbose error messages - get first line only
          const cleanMessage = message.split('\n')[0].replace(/^Error:\s*/, '');
          errors.push(`${assertion.title}: ${cleanMessage}`);
        }
      }
    }

    return errors;
  }
}
