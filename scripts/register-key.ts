import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { KeyManager } from '../src/keys/manager';

const args = process.argv.slice(2);

function printUsage() {
  console.log('');
  console.log('Git Challenge Server - SSH Key Registration');
  console.log('============================================');
  console.log('');
  console.log('Usage: npm run register-key -- <user-id> <path-to-public-key> [label]');
  console.log('');
  console.log('Arguments:');
  console.log('  user-id            Unique identifier for the user');
  console.log('  path-to-public-key Path to the SSH public key file (.pub)');
  console.log('  label              Optional description for the key');
  console.log('');
  console.log('Examples:');
  console.log('  npm run register-key -- john ~/.ssh/id_ed25519.pub');
  console.log('  npm run register-key -- alice /path/to/key.pub "Alice laptop"');
  console.log('');
}

if (args.length < 2) {
  printUsage();
  process.exit(1);
}

if (args[0] === '--help' || args[0] === '-h') {
  printUsage();
  process.exit(0);
}

const [userId, keyPath, label] = args;

// Resolve the key path
const resolvedPath = resolve(keyPath.replace(/^~/, process.env.HOME || ''));

if (!existsSync(resolvedPath)) {
  console.error(`Error: Key file not found: ${resolvedPath}`);
  process.exit(1);
}

try {
  const publicKey = readFileSync(resolvedPath, 'utf-8').trim();

  // Validate it looks like an SSH key
  if (!publicKey.startsWith('ssh-') && !publicKey.startsWith('ecdsa-')) {
    console.error('Error: File does not appear to be an SSH public key');
    console.error('SSH public keys typically start with: ssh-rsa, ssh-ed25519, ecdsa-sha2-nistp256, etc.');
    process.exit(1);
  }

  const keyManager = new KeyManager();
  const keyInfo = keyManager.registerKey(userId, publicKey, label);

  console.log('');
  console.log('Key registered successfully!');
  console.log('');
  console.log('  User ID:     ' + keyInfo.userId);
  console.log('  Algorithm:   ' + keyInfo.algorithm);
  console.log('  Fingerprint: ' + keyInfo.fingerprint);
  if (keyInfo.label) {
    console.log('  Label:       ' + keyInfo.label);
  }
  console.log('');
  console.log('The user can now push with:');
  console.log('');
  console.log('  git clone ssh://git@localhost:2222/challenge-1 fizzbuzz');
  console.log('  cd fizzbuzz');
  console.log('  # ... make changes ...');
  console.log('  git push origin main');
  console.log('');
} catch (error) {
  console.error(`Error: ${(error as Error).message}`);
  process.exit(1);
}
