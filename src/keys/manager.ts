import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { createHash } from 'crypto';
import { utils } from 'ssh2';
import { serverConfig } from '../config';

const { parseKey } = utils;

export interface KeyInfo {
  userId: string;
  publicKey: string;
  fingerprint: string;
  algorithm: string;
  addedAt: string;
  label?: string;
}

export interface KeyStore {
  keys: KeyInfo[];
}

export class KeyManager {
  private storePath: string;
  private store: KeyStore;

  constructor() {
    this.storePath = join(serverConfig.keysDir, 'authorized_keys.json');
    this.store = this.loadStore();
  }

  private loadStore(): KeyStore {
    if (!existsSync(this.storePath)) {
      return { keys: [] };
    }
    try {
      return JSON.parse(readFileSync(this.storePath, 'utf-8'));
    } catch {
      return { keys: [] };
    }
  }

  private saveStore(): void {
    const dir = dirname(this.storePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(this.storePath, JSON.stringify(this.store, null, 2));
  }

  /**
   * Register a new SSH public key for a user
   */
  registerKey(userId: string, publicKeyData: string, label?: string): KeyInfo {
    // Parse and validate the key
    const parsed = parseKey(publicKeyData);

    if (!parsed || parsed instanceof Error) {
      throw new Error('Invalid SSH public key format');
    }

    // Calculate fingerprint
    const pubSSH = (parsed as any).getPublicSSH();
    const fingerprint = this.calculateFingerprint(pubSSH);

    // Check for duplicate
    const existing = this.store.keys.find((k) => k.fingerprint === fingerprint);
    if (existing) {
      throw new Error(`This key is already registered for user: ${existing.userId}`);
    }

    const keyInfo: KeyInfo = {
      userId,
      publicKey: publicKeyData.trim(),
      fingerprint,
      algorithm: (parsed as any).type,
      addedAt: new Date().toISOString(),
      label,
    };

    this.store.keys.push(keyInfo);
    this.saveStore();

    return keyInfo;
  }

  /**
   * Find a key by its raw public key data
   */
  findKeyByData(keyData: Buffer): KeyInfo | null {
    const fingerprint = this.calculateFingerprint(keyData);
    return this.store.keys.find((k) => k.fingerprint === fingerprint) || null;
  }

  /**
   * Remove a key by fingerprint
   */
  removeKey(fingerprint: string): boolean {
    const index = this.store.keys.findIndex((k) => k.fingerprint === fingerprint);

    if (index === -1) {
      return false;
    }

    this.store.keys.splice(index, 1);
    this.saveStore();
    return true;
  }

  /**
   * List all keys for a user
   */
  listUserKeys(userId: string): KeyInfo[] {
    return this.store.keys.filter((k) => k.userId === userId);
  }

  /**
   * List all registered keys
   */
  listAllKeys(): KeyInfo[] {
    return this.store.keys;
  }

  /**
   * Calculate SHA256 fingerprint
   */
  private calculateFingerprint(keyData: Buffer): string {
    const hash = createHash('sha256').update(keyData).digest('base64');
    return `SHA256:${hash}`;
  }
}
