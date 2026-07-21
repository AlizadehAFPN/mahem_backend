import { plainToInstance } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  IsUrl,
  Max,
  Min,
  validateSync,
} from 'class-validator';

enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

class EnvironmentVariables {
  @IsIn(Object.values(NodeEnv))
  NODE_ENV: NodeEnv;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number;

  @IsString()
  API_PREFIX: string;

  @IsString()
  CORS_ORIGIN: string;

  @IsUrl({ require_tld: false })
  APP_URL: string;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  JWT_ACCESS_SECRET: string;

  @IsString()
  JWT_ACCESS_EXPIRES_IN: string;

  @IsString()
  JWT_REFRESH_SECRET: string;

  @IsString()
  JWT_REFRESH_EXPIRES_IN: string;

  @IsBoolean()
  OTP_MOCK: boolean;

  @IsInt()
  @Min(1)
  OTP_TTL_SECONDS: number;

  @IsInt()
  @Min(1)
  OTP_CODE_LENGTH: number;
}

export function validate(config: Record<string, unknown>) {
  const normalized = {
    ...config,
    OTP_MOCK: config.OTP_MOCK === 'true' || config.OTP_MOCK === true,
  };

  const validatedConfig = plainToInstance(EnvironmentVariables, normalized, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n${errors.toString()}`,
    );
  }

  return validatedConfig;
}
