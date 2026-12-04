import 'reflect-metadata';
import { NotFoundException, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { Readable } from 'node:stream';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Environment } from '../config/environment';
import { AccessGuard } from '../identity/access.guard';
import { SecurityAuditService } from '../identity/security-audit.service';
import { SessionService } from '../identity/session.service';
import { MediaService } from '../media/media.service';
import { PublicScientificContentController } from './public-scientific-content.controller';
import { PublicScientificContentService } from './public-scientific-content.service';

describe('public scientific HTTP boundary', () => {
  let app: NestFastifyApplication;
  const publicId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const content = {
    listCategories: vi.fn(),
    getCategory: vi.fn(),
    listRecords: vi.fn(),
    getRecord: vi.fn(),
    getRecordBySlug: vi.fn(),
    getCategoryImageAssetId: vi.fn(),
    getRecordImageAssetId: vi.fn(),
    getRecordAttachmentImageAssetId: vi.fn(),
  };
  const media = { publicInlineImage: vi.fn() };
  const sessions = { authenticate: vi.fn() };
  const audit = { record: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PublicScientificContentController],
      providers: [
        { provide: PublicScientificContentService, useValue: content },
        { provide: MediaService, useValue: media },
        { provide: SessionService, useValue: sessions },
        { provide: SecurityAuditService, useValue: audit },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: keyof Environment) => {
              if (key === 'AUTH_SESSION_COOKIE_NAME') return 'session';
              return undefined;
            }),
          },
        },
        { provide: APP_GUARD, useClass: AccessGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        forbidUnknownValues: true,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    vi.clearAllMocks();
    content.listCategories.mockResolvedValue({ items: [], total: 0, limit: 50, offset: 0 });
    content.getCategory.mockResolvedValue({ slug: 'rocks' });
    content.listRecords.mockResolvedValue({ items: [], total: 0, limit: 20, offset: 0 });
    content.getRecord.mockResolvedValue({ publicId });
    content.getRecordBySlug.mockResolvedValue({ publicId });
    content.getCategoryImageAssetId.mockResolvedValue('image-1');
    content.getRecordImageAssetId.mockResolvedValue('image-1');
    content.getRecordAttachmentImageAssetId.mockResolvedValue('image-2');
    media.publicInlineImage.mockResolvedValue({
      etag: '"test-image"',
      stream: Readable.from(Buffer.from('public-image')),
      contentType: 'image/webp',
      contentLength: 12,
    });
  });

  it('allows signed-out category and record reads without authenticating a session', async () => {
    const categories = await app.inject({
      method: 'GET',
      url: '/api/v1/public/scientific/categories',
    });
    const records = await app.inject({
      method: 'GET',
      url: '/api/v1/public/scientific/records',
    });
    expect(categories.statusCode).toBe(200);
    expect(records.statusCode).toBe(200);
    expect(categories.headers['cache-control']).toBe('public, max-age=0, must-revalidate');
    expect(sessions.authenticate).not.toHaveBeenCalled();
  });

  it.each([
    '/api/v1/public/scientific/categories?limit=0',
    '/api/v1/public/scientific/categories?limit=20abc',
    '/api/v1/public/scientific/records?offset=-1',
    '/api/v1/public/scientific/records?locale=ckb',
    '/api/v1/public/scientific/records?category=../private',
    '/api/v1/public/scientific/records?q=one&q=two',
    '/api/v1/public/scientific/records?scope=all',
    '/api/v1/public/scientific/records?include=internal',
    '/api/v1/public/scientific/records/by-slug?category=rocks',
    '/api/v1/public/scientific/records/by-slug?category=rocks&slug=../private',
    `/api/v1/public/scientific/records?q=${'a'.repeat(121)}`,
  ])('rejects malformed public list input: %s', async (url) => {
    const response = await app.inject({ method: 'GET', url });
    expect(response.statusCode).toBe(400);
  });

  it('passes a trimmed keyword to the published record list for anonymous search', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/public/scientific/records?limit=5&q=%20Calcite%20&category=rocks&type=Rock%20specimen&scope=direct&include=types',
    });
    expect(response.statusCode).toBe(200);
    expect(content.listRecords).toHaveBeenCalledWith('en', 5, 0, 'rocks', 'Calcite', {
      type: 'Rock specimen',
      direct: true,
      includeTypes: true,
    });
    expect(sessions.authenticate).not.toHaveBeenCalled();
  });

  it.each(['sample-record', 'a'.repeat(160)])(
    'resolves a signed-out public record by its catalogue path: %s',
    async (slug) => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/scientific/records/by-slug?category=rocks&slug=${slug}`,
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ publicId });
      expect(content.getRecordBySlug).toHaveBeenCalledWith('rocks', slug, 'en');
      expect(sessions.authenticate).not.toHaveBeenCalled();
    },
  );

  it('rejects malformed category paths and record public IDs', async () => {
    const badSlug = await app.inject({
      method: 'GET',
      url: '/api/v1/public/scientific/categories/Bad_Category',
    });
    const badId = await app.inject({
      method: 'GET',
      url: '/api/v1/public/scientific/records/not-a-uuid',
    });
    expect(badSlug.statusCode).toBe(400);
    expect(badId.statusCode).toBe(400);
  });

  it('returns a neutral 404 for unavailable public content', async () => {
    content.getCategory.mockRejectedValueOnce(
      new NotFoundException('Published category not found.'),
    );
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/public/scientific/categories/hidden-category',
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).not.toHaveProperty('stack');
  });

  it('resolves public image viewing only after content eligibility succeeds', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/public/scientific/records/${publicId}/image`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('private, no-cache, max-age=0, must-revalidate');
    expect(response.headers['content-type']).toContain('image/webp');
    expect(response.body).toBe('public-image');
    expect(content.getRecordImageAssetId).toHaveBeenCalledWith(publicId);
    expect(media.publicInlineImage).toHaveBeenCalledWith('image-1', 'display', undefined);
  });

  it('streams an attached image only after record and attachment eligibility succeed', async () => {
    const mediaAssetId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/public/scientific/records/${publicId}/images/${mediaAssetId}`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('private, no-cache, max-age=0, must-revalidate');
    expect(content.getRecordAttachmentImageAssetId).toHaveBeenCalledWith(publicId, mediaAssetId);
    expect(media.publicInlineImage).toHaveBeenCalledWith('image-2', 'display', undefined);
  });

  it('does not call media delivery when a category image is not publicly eligible', async () => {
    content.getCategoryImageAssetId.mockRejectedValueOnce(
      new NotFoundException('Published image not found.'),
    );
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/public/scientific/categories/rocks/image',
    });
    expect(response.statusCode).toBe(404);
    expect(media.publicInlineImage).not.toHaveBeenCalled();
  });

  it('revalidates thumbnails with an empty private 304 response', async () => {
    media.publicInlineImage.mockResolvedValueOnce({ etag: '"test-image"', stream: null });
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/public/scientific/records/${publicId}/image?size=thumbnail`,
      headers: { 'if-none-match': '"test-image"' },
    });
    expect(response.statusCode).toBe(304);
    expect(response.body).toBe('');
    expect(response.headers.etag).toBe('"test-image"');
    expect(response.headers['cache-control']).toBe('private, no-cache, max-age=0, must-revalidate');
    expect(media.publicInlineImage).toHaveBeenCalledWith('image-1', 'thumbnail', '"test-image"');
  });

  it('denies an unpublished record before considering a matching image validator', async () => {
    content.getRecordImageAssetId.mockRejectedValueOnce(new NotFoundException());
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/public/scientific/records/${publicId}/image`,
      headers: { 'if-none-match': '"test-image"' },
    });
    expect(response.statusCode).toBe(404);
    expect(media.publicInlineImage).not.toHaveBeenCalled();
  });

  it('rejects an original/unknown image size', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/public/scientific/records/${publicId}/image?size=original`,
    });
    expect(response.statusCode).toBe(400);
    expect(media.publicInlineImage).not.toHaveBeenCalled();
  });
});
