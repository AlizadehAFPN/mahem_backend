import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { App, ServiceAccount, cert, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface PushResult {
  successCount: number;
  failureCount: number;
  // Tokens FCM reported as permanently invalid (unregistered / malformed) so
  // the caller can prune them from the DeviceToken table.
  invalidTokens: string[];
}

// Thin wrapper around firebase-admin messaging. Initialization is optional:
// if FIREBASE_SERVICE_ACCOUNT is not configured, the service stays disabled
// and every send is a no-op (logged once), so the rest of the app — including
// discount approval — keeps working in environments without push credentials.
@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private app?: App;

  onModuleInit() {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
    if (!raw) {
      this.logger.warn(
        'FIREBASE_SERVICE_ACCOUNT not set — push notifications are disabled.',
      );
      return;
    }

    try {
      // Accepts either the service-account JSON inlined in the env var or a
      // filesystem path to the JSON key file.
      const credential = raw.startsWith('{')
        ? cert(JSON.parse(raw) as ServiceAccount)
        : cert(raw);
      // Named app so it never collides with a default app another lib might
      // create.
      this.app = initializeApp({ credential }, 'mahem-push');
      this.logger.log(
        'Firebase Admin initialized — push notifications enabled.',
      );
    } catch (err) {
      this.logger.error(
        `Failed to initialize Firebase Admin; push disabled: ${
          (err as Error).message
        }`,
      );
    }
  }

  get enabled(): boolean {
    return !!this.app;
  }

  async sendToTokens(
    tokens: string[],
    payload: PushPayload,
  ): Promise<PushResult> {
    const empty: PushResult = {
      successCount: 0,
      failureCount: 0,
      invalidTokens: [],
    };
    if (!this.app || tokens.length === 0) {
      return empty;
    }

    // FCM caps a multicast at 500 tokens; chunk to stay under it.
    const chunks: string[][] = [];
    for (let i = 0; i < tokens.length; i += 500) {
      chunks.push(tokens.slice(i, i + 500));
    }

    const result: PushResult = { ...empty, invalidTokens: [] };
    const messaging = getMessaging(this.app);
    for (const chunk of chunks) {
      const res = await messaging.sendEachForMulticast({
        tokens: chunk,
        notification: { title: payload.title, body: payload.body },
        ...(payload.data ? { data: payload.data } : {}),
      });
      result.successCount += res.successCount;
      result.failureCount += res.failureCount;
      res.responses.forEach((r, i) => {
        if (!r.success) {
          const code = r.error?.code;
          if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token' ||
            code === 'messaging/invalid-argument'
          ) {
            result.invalidTokens.push(chunk[i]);
          }
        }
      });
    }
    return result;
  }
}
