import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ChatService } from './chat.service';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';

// "فعال کردن چت" is a plain flag inside Advertisement.attributes (the ad-
// creation form has no column of its own for it), which makes it easy to
// treat as decoration the app can hide a button on. It isn't: conversation
// creation is reachable straight from the API and from notification deep
// links, so switching the toggle off has to be refused here or the capability
// was never actually removed.
describe('ChatService.getOrCreateConversation', () => {
  const SELLER = 'seller-id';
  const BUYER = 'buyer-id';
  const AD = 'ad-id';

  function serviceFor(attributes: unknown) {
    const conversation = { id: 'conversation-id' };
    const prisma = {
      advertisement: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            attributes === undefined
              ? null
              : { id: AD, userId: SELLER, attributes },
          ),
      },
      conversation: { upsert: jest.fn().mockResolvedValue(conversation) },
    };
    const service = new ChatService(
      prisma as unknown as PrismaService,
      {} as UploadsService,
    );
    return { service, prisma, conversation };
  }

  it('opens a thread when the owner left chat on', async () => {
    const { service, conversation } = serviceFor({ chatEnabled: true });
    await expect(service.getOrCreateConversation(BUYER, AD)).resolves.toBe(
      conversation,
    );
  });

  // Ads posted before the toggle existed carry no `chatEnabled` at all, and
  // must keep working — only an explicit false takes chat away.
  it.each([
    ['no attributes at all', null],
    ['attributes without the flag', { ad_type: 'فروشی' }],
  ])('opens a thread with %s', async (_label, attributes) => {
    const { service, conversation } = serviceFor(attributes);
    await expect(service.getOrCreateConversation(BUYER, AD)).resolves.toBe(
      conversation,
    );
  });

  it('refuses when the owner turned chat off', async () => {
    const { service, prisma } = serviceFor({ chatEnabled: false });
    await expect(service.getOrCreateConversation(BUYER, AD)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.conversation.upsert).not.toHaveBeenCalled();
  });

  it('still refuses a thread with yourself', async () => {
    const { service } = serviceFor({ chatEnabled: true });
    await expect(service.getOrCreateConversation(SELLER, AD)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('reports a missing advertisement as not found', async () => {
    const { service } = serviceFor(undefined);
    await expect(service.getOrCreateConversation(BUYER, AD)).rejects.toThrow(
      NotFoundException,
    );
  });
});
