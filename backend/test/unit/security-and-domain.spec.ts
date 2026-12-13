import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { detectImageMagicBytes } from '../../src/common/utils/magic-bytes.util';
import { createActivitySlug, generateCheckInCode } from '../../src/common/utils/slug.util';
import { escapeHtml, isSyntheticEmail } from '../../src/modules/mail/mail.service';
import { AuthService } from '../../src/modules/auth/auth.service';

describe('Security, Media, Mail & Protected Owner Domain Rules', () => {
  describe('Binary Magic-Byte Image Validation', () => {
    it('detects valid JPEG, PNG, and WebP buffers', () => {
      const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
      const webp = Buffer.from('RIFF1234WEBPabcd', 'ascii');

      expect(detectImageMagicBytes(jpeg)).toBe('image/jpeg');
      expect(detectImageMagicBytes(png)).toBe('image/png');
      expect(detectImageMagicBytes(webp)).toBe('image/webp');
    });

    it('rejects disguised HTML/SVG or short payloads', () => {
      const svg = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');
      expect(detectImageMagicBytes(svg)).toBeNull();
      expect(detectImageMagicBytes(Buffer.from([0xff, 0xd8]))).toBeNull();
    });
  });

  describe('Slug & Venue Check-In Code Helpers', () => {
    it('produces URL-safe slugs and GATHERLY-* check-in codes', () => {
      const slug = createActivitySlug('NestJS & Prisma Summit: London!', 'ab12cd');
      expect(slug).toBe('nestjs-prisma-summit-london-ab12cd');

      const code = generateCheckInCode();
      expect(code).toMatch(/^GATHERLY-[A-F0-9]{4}-[A-F0-9]{4}$/);
    });
  });

  describe('Email Deliverability & XSS Safety', () => {
    it('flags synthetic domains and escapes HTML entities', () => {
      expect(isSyntheticEmail('user@example.com')).toBe(true);
      expect(isSyntheticEmail('dev@test.com')).toBe(true);
      expect(isSyntheticEmail('ops@service.local')).toBe(true);
      expect(isSyntheticEmail('maya@gatherly.dev')).toBe(false);
      expect(escapeHtml('<script>alert("x")</script>')).toBe(
        '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;',
      );
    });
  });

  describe('Protected Owner & Self-Demotion RBAC Guards', () => {
    it('blocks demoting a protected owner account from Admin role', async () => {
      const prismaMock = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'owner-1',
            username: 'alex_admin',
            roles: [Role.Admin, Role.User],
            isProtectedOwner: true,
          }),
        },
      };

      const service = new AuthService(
        prismaMock as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );

      await expect(
        service.updateUserRoles(
          'alex_admin',
          { roles: [Role.User] },
          {
            userId: 'other-admin',
            email: 'other@gatherly.dev',
            username: 'other_admin',
            displayName: 'Other Admin',
            roles: [Role.Admin, Role.User],
          },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks an acting admin from removing their own Admin role', async () => {
      const prismaMock = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'admin-2',
            username: 'acting_admin',
            roles: [Role.Admin, Role.User],
            isProtectedOwner: false,
          }),
        },
      };

      const service = new AuthService(
        prismaMock as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );

      await expect(
        service.updateUserRoles(
          'acting_admin',
          { roles: [Role.Organizer] },
          {
            userId: 'admin-2',
            email: 'acting@gatherly.dev',
            username: 'acting_admin',
            displayName: 'Acting Admin',
            roles: [Role.Admin, Role.User],
          },
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
