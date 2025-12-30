import { rmSync, existsSync } from 'fs';

/**
 * Safely remove a directory and its contents
 */
export async function cleanup(dirPath: string): Promise<void> {
  try {
    if (existsSync(dirPath)) {
      rmSync(dirPath, { recursive: true, force: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}
