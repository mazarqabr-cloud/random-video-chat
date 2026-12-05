import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

const OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

/**
 * Argon2id hashing. A dummy verification keeps unknown-user login timing
 * comparable to a wrong-password login (legacy audit SEC-06).
 */
@Injectable()
export class PasswordService {
  private dummyHash: string | null = null;

  async hash(plain: string): Promise<string> {
    return argon2.hash(plain, OPTIONS);
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  async burnTime(plain: string): Promise<void> {
    if (!this.dummyHash) this.dummyHash = await argon2.hash('dummy-password-for-timing', OPTIONS);
    await this.verify(this.dummyHash, plain);
  }
}
