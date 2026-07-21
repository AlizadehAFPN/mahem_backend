export interface AppConfig {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
  corsOrigin: string;
  publicUrl: string;
}

export interface DatabaseConfig {
  url: string;
}

export interface JwtConfig {
  accessSecret: string;
  accessExpiresIn: string;
  refreshSecret: string;
  refreshExpiresIn: string;
}

export interface OtpConfig {
  mock: boolean;
  ttlSeconds: number;
  codeLength: number;
}

// process.env access below is asserted non-null: env.validation.ts's `validate()`
// runs first and throws on boot if any of these are missing.
export default () => ({
  app: {
    nodeEnv: process.env.NODE_ENV!,
    port: parseInt(process.env.PORT ?? '3000', 10),
    apiPrefix: process.env.API_PREFIX ?? 'api',
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    publicUrl: process.env.APP_URL!,
  } satisfies AppConfig,
  database: {
    url: process.env.DATABASE_URL!,
  } satisfies DatabaseConfig,
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET!,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN!,
    refreshSecret: process.env.JWT_REFRESH_SECRET!,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN!,
  } satisfies JwtConfig,
  otp: {
    mock: process.env.OTP_MOCK === 'true',
    ttlSeconds: parseInt(process.env.OTP_TTL_SECONDS ?? '120', 10),
    codeLength: parseInt(process.env.OTP_CODE_LENGTH ?? '5', 10),
  } satisfies OtpConfig,
});
