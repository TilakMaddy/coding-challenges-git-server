import { PublicKeyAuthContext, utils } from 'ssh2';
import { KeyManager } from '../keys/manager';

const { parseKey } = utils;
const keyManager = new KeyManager();

export function authenticatePublicKey(
  ctx: PublicKeyAuthContext,
  callback: (err: Error | null, userId: string | null) => void
): void {
  const clientKey = ctx.key;

  // Look up the key in our authorized keys
  const keyInfo = keyManager.findKeyByData(clientKey.data);

  if (!keyInfo) {
    return callback(new Error('Unknown key'), null);
  }

  // If there's a signature, verify it (second phase of auth)
  if (ctx.signature) {
    const allowedPubKey = parseKey(keyInfo.publicKey);

    if (!allowedPubKey || allowedPubKey instanceof Error) {
      return callback(new Error('Invalid stored key'), null);
    }

    // Verify the signature
    const verified = (allowedPubKey as any).verify(
      ctx.blob,
      ctx.signature,
      ctx.hashAlgo
    );

    if (verified) {
      callback(null, keyInfo.userId);
    } else {
      callback(new Error('Signature verification failed'), null);
    }
  } else {
    // Initial check without signature - accept to request signature
    ctx.accept();
  }
}
