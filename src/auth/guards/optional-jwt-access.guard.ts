import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Like JwtAccessGuard, but never rejects: a missing or invalid token simply
// leaves req.user undefined instead of throwing. Used on endpoints that are
// public but need to behave differently for the owner/an admin (e.g. letting
// an owner view their own not-yet-approved listing).
@Injectable()
export class OptionalJwtAccessGuard extends AuthGuard('jwt-access') {
  handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser {
    return (user || undefined) as TUser;
  }
}
