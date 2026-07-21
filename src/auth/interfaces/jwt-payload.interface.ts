import { Role } from '../../generated/prisma/client';

export interface JwtPayload {
  sub: string;
  role: Role;
  // Random per-issuance ID. Without it, two tokens signed for the same user
  // within the same second (e.g. verify immediately followed by a refresh)
  // would be byte-identical — HS256 signing is deterministic and `iat` only
  // has second precision — colliding on RefreshToken.tokenHash's unique index.
  jti: string;
}
