import { createHash, randomInt } from 'node:crypto';
import { Role } from '../generated/prisma/client';

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function generateOtpCode(length: number): string {
  const min = 10 ** (length - 1);
  const max = 10 ** length - 1;
  return randomInt(min, max + 1).toString();
}

export function isAdminRole(role: Role): boolean {
  return role === Role.ADMIN || role === Role.SUPER_ADMIN;
}
