import 'reflect-metadata';
import cookie from '@fastify/cookie';
import { NotFoundException, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { Readable } from 'node:stream';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Environment } from '../config/environment';
import { UserRole, UserStatus } from '../identity/access-control';
import { AccessGuard } from '../identity/access.guard';
import type { AuthContext } from '../identity/auth-context';
import { hashToken } from '../identity/identity.utils';
import { SecurityAuditService } from '../identity/security-audit.service';
import { SessionService } from '../identity/session.service';
import { MediaService } from '../media/media.service';
import { ManagedVisitorMapController, PublicVisitorMapController } from './visitor-map.controller';
import { VisitorMapService } from './visitor-map.service';

const mapId = '11111111-1111-4111-8111-111111111111';
const mediaId = '22222222-2222-4222-8222-222222222222';
const csrf = 'fixture-csrf';
const map = {
  listPublic: vi.fn().mockResolvedValue({ items: [], hasMore: false }),
  listManaged: vi.fn().mockResolvedValue({ items: [], hasMore: false }),
  save: vi.fn().mockResolvedValue({ id: mapId }),
  hide: vi.fn().mockResolvedValue({ id: mapId }),
  publicMedia: vi.fn(),
};
const media = { publicInlineMapVideo: vi.fn() };
const config: Partial<Environment> = {
  AUTH_SESSION_COOKIE_NAME: 'gk_session',
  AUTH_CSRF_COOKIE_NAME: 'gk_csrf',
  AUTH_REAUTH_MAX_AGE_SECONDS: 300,
  AUTH_PRIVILEGED_MFA_REQUIRED: false,
};
let app: NestFastifyApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [ManagedVisitorMapController, PublicVisitorMapController],
    providers: [
      { provide: VisitorMapService, useValue: map },
      { provide: MediaService, useValue: media },
      {
        provide: SessionService,
        useValue: {
          authenticate(token?: string): Promise<AuthContext> {
            if (token !== 'teacher' && token !== 'verified-teacher' && token !== 'visitor')
              return Promise.reject(new UnauthorizedException());
            return Promise.resolve({
              user: {
                id: mapId,
                role: token === 'visitor' ? UserRole.VISITOR : UserRole.TEACHER,
                status: UserStatus.ACTIVE,
              },
              session: {
                csrfTokenHash: hashToken(csrf),
                reauthenticatedAt: new Date(),
                mfaVerifiedAt: token === 'verified-teacher' ? new Date() : null,
              },
            } as AuthContext);
          },
        },
      },
      {
        provide: ConfigService,
        useValue: {
          get: (key: keyof Environment) => config[key],
        },
      },
      { provide: SecurityAuditService, useValue: { record: vi.fn().mockResolvedValue(undefined) } },
      { provide: APP_GUARD, useClass: AccessGuard },
    ],
  }).compile();
  app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  await app.register(cookie);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app?.close();
});

it('validates the public browse options without extending managed browse', async () => {
  const url = '/api/v1/public/map/entries';
  const response = await app.inject({
    method: 'GET',
    url: url + '?content=image&sort=name&bounds=43,35,45,37',
  });
  expect(response.statusCode).toBe(200);
  expect(map.listPublic).toHaveBeenLastCalledWith(
    expect.objectContaining({
      content: 'image',
      sort: 'name',
      bounds: '43,35,45,37',
    }),
  );
  for (const query of ['content=anything', 'sort=unknown', 'bounds=bad', 'entry=invalid']) {
    expect((await app.inject({ method: 'GET', url: url + '?' + query })).statusCode).toBe(400);
  }
  expect(
    (
      await app.inject({
        method: 'GET',
        url: '/api/v1/map/entries?content=image',
        cookies: { gk_session: 'teacher' },
      })
    ).statusCode,
  ).toBe(400);
});

it('allows public browse and requires a staff role, valid CSRF and valid input for editing', async () => {
  expect((await app.inject({ method: 'GET', url: '/api/v1/public/map/entries' })).statusCode).toBe(
    200,
  );
  expect((await app.inject({ method: 'GET', url: '/api/v1/map/entries' })).statusCode).toBe(401);
  expect(
    (
      await app.inject({
        method: 'GET',
        url: '/api/v1/map/entries',
        cookies: { gk_session: 'visitor' },
      })
    ).statusCode,
  ).toBe(403);
  expect(
    (
      await app.inject({
        method: 'GET',
        url: '/api/v1/map/entries',
        cookies: { gk_session: 'teacher' },
      })
    ).statusCode,
  ).toBe(200);
  const write = {
    method: 'POST' as const,
    url: '/api/v1/map/entries',
    cookies: { gk_session: 'teacher', gk_csrf: csrf },
    payload: { placeName: 'Ridge', latitude: 36, longitude: 44, published: false },
  };
  expect((await app.inject(write)).statusCode).toBe(403);
  expect(
    (
      await app.inject({
        ...write,
        headers: { 'x-csrf-token': csrf },
        payload: { ...write.payload, exactGeometry: 'ignored' },
      })
    ).statusCode,
  ).toBe(400);
  expect((await app.inject({ ...write, headers: { 'x-csrf-token': csrf } })).statusCode).toBe(201);
  expect(map.save).toHaveBeenCalledTimes(1);
});

it('requires configured MFA before staff can publish, change, or hide a public map entry', async () => {
  config.AUTH_PRIVILEGED_MFA_REQUIRED = true;
  const entry = { placeName: 'Ridge', latitude: 36, longitude: 44, published: true };
  const requests = [
    { method: 'POST', url: '/api/v1/map/entries', payload: entry, status: 201, action: map.save },
    {
      method: 'PATCH',
      url: `/api/v1/map/entries/${mapId}`,
      payload: entry,
      status: 200,
      action: map.save,
    },
    { method: 'POST', url: `/api/v1/map/entries/${mapId}/hide`, status: 201, action: map.hide },
  ] as const;
  try {
    for (const { status, action, ...write } of requests) {
      action.mockClear();
      const request = { ...write, headers: { 'x-csrf-token': csrf } };
      const denied = await app.inject({
        ...request,
        cookies: { gk_session: 'teacher', gk_csrf: csrf },
      });
      expect(denied.statusCode).toBe(403);
      expect(action).not.toHaveBeenCalled();
      const allowed = await app.inject({
        ...request,
        cookies: { gk_session: 'verified-teacher', gk_csrf: csrf },
      });
      expect(allowed.statusCode).toBe(status);
      expect(action).toHaveBeenCalledTimes(1);
    }
  } finally {
    config.AUTH_PRIVILEGED_MFA_REQUIRED = false;
  }
});

it('checks map eligibility before every video request and streams approved byte ranges', async () => {
  const request = {
    method: 'GET' as const,
    url: `/api/v1/public/map/entries/${mapId}/video`,
    headers: { range: 'bytes=2-4' },
  };
  map.publicMedia.mockRejectedValueOnce(new NotFoundException());
  expect((await app.inject(request)).statusCode).toBe(404);
  expect(media.publicInlineMapVideo).not.toHaveBeenCalled();
  map.publicMedia.mockResolvedValueOnce(mediaId);
  media.publicInlineMapVideo.mockResolvedValueOnce({
    stream: Readable.from([Buffer.from('abc')]),
    contentLength: 3,
    contentType: 'video/mp4',
    contentRange: 'bytes 2-4/12',
  });
  const response = await app.inject(request);
  expect(response.statusCode).toBe(206);
  expect(response.headers).toMatchObject({
    'content-type': 'video/mp4',
    'content-range': 'bytes 2-4/12',
    'cache-control': 'private, no-store',
    'accept-ranges': 'bytes',
  });
  expect(response.body).toBe('abc');
  expect(media.publicInlineMapVideo).toHaveBeenCalledWith(mediaId, 'bytes=2-4');
});
