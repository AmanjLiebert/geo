import 'reflect-metadata';
import cookie from '@fastify/cookie';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { AddressInfo, createServer as createScanner } from 'node:net';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Environment } from '../config/environment';
import { ResearchSubmissions1792827600000 } from '../database/migrations/1792827600000-research-submissions';
import { UserRole, UserStatus } from '../identity/access-control';
import { AccessGuard } from '../identity/access.guard';
import type { AuthContext } from '../identity/auth-context';
import { hashToken } from '../identity/identity.utils';
import { SecurityAuditService } from '../identity/security-audit.service';
import { SessionService } from '../identity/session.service';
import { JobQueueService } from '../jobs/job-queue.service';
import { MediaController } from '../media/media.controller';
import { MediaProcessorService } from '../media/media-processor.service';
import { MediaService } from '../media/media.service';
import { RESEARCH_PDF_MAX_BYTES } from '../media/research-upload-policy';
import { ResearchController } from './research.controller';
import {
  PublicResearchController,
  ResearchReviewController,
  ResearchSubmissionsController,
} from './research-submissions.controller';
import { ResearchSubmissionsService } from './research-submissions.service';
import { ResearchService } from './research.service';

// Build the backend first. Use an empty, disposable PostGIS database and local Poppler.
const connectionString = process.env.RESEARCH_SUBMISSIONS_TEST_DATABASE_URL;
const csrf = 'research-test-csrf';
const actors = {
  visitor: { id: randomUUID(), role: UserRole.VISITOR },
  other: { id: randomUUID(), role: UserRole.VISITOR },
  teacher: { id: randomUUID(), role: UserRole.TEACHER },
  admin: { id: randomUUID(), role: UserRole.ADMIN },
};
type Actor = keyof typeof actors;
let database: DataSource;
let app: NestFastifyApplication;
let processor: MediaProcessorService;
let scanResponse = 'stream: OK\0';
let enqueued = '';
let pageStorageReads = 0;
const enqueueMedia = vi.fn((id: string) => {
  enqueued = id;
  return Promise.resolve(randomUUID());
});
const objects = new Map<string, { bytes: Buffer; contentType: string; assetId: string }>();
const storage = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const key = url.pathname;
  if (req.method === 'PUT') {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      objects.set(key, {
        bytes: Buffer.concat(chunks),
        contentType: req.headers['content-type'] ?? '',
        assetId: url.searchParams.get('x-amz-meta-asset-id') ?? '',
      });
      res.end();
    });
    return;
  }
  if (req.method === 'DELETE') {
    objects.delete(key);
    res.writeHead(204).end();
    return;
  }
  const object = objects.get(key);
  if (!object) {
    res.writeHead(404).end();
    return;
  }
  if (req.method === 'GET' && key.includes('/processed/') && key.includes('/pages/')) {
    pageStorageReads++;
  }
  const bytes = req.headers.range ? object.bytes.subarray(0, 128) : object.bytes;
  res
    .writeHead(200, {
      'Content-Type': object.contentType,
      'Content-Length': bytes.length,
      'x-amz-meta-asset-id': object.assetId,
    })
    .end(req.method === 'HEAD' ? undefined : bytes);
});
const scanner = createScanner((socket) => {
  let received = Buffer.alloc(0);
  socket.on('data', (chunk: Buffer) => {
    received = Buffer.concat([received, chunk]);
    if (received.length >= 17 && received.readUInt32BE(received.length - 4) === 0)
      socket.end(scanResponse);
  });
});

function listen(server: typeof storage | typeof scanner) {
  return new Promise<number>((resolve, reject) => {
    server
      .once('error', reject)
      .listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port));
  });
}

beforeAll(async () => {
  if (!connectionString) return;
  const url = new URL(connectionString);
  if (
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.pathname !== '/research_submissions_test' ||
    url.search
  ) {
    throw new Error('Use an empty loopback database named research_submissions_test.');
  }
  database = new DataSource({
    type: 'postgres',
    url: connectionString,
    entities: [],
    migrations: [join(process.cwd(), 'dist', 'database', 'migrations', '[0-9]*-*.js')],
  });
  await database.initialize();
  const [schema] = await database.query<Array<{ table_name: string | null }>>(
    "SELECT to_regclass('research_submissions') AS table_name",
  );
  if (schema?.table_name) throw new Error('Use an empty disposable verification database.');
  const migrations = await database.runMigrations();
  expect(migrations.at(-1)?.name).toBe('ResearchRevisionPdf1792834800000');
  await database.undoLastMigration();
  await database.runMigrations();

  const [storagePort, scannerPort] = await Promise.all([listen(storage), listen(scanner)]);
  const config: Partial<Environment> = {
    AUTH_SESSION_COOKIE_NAME: 'gk_session',
    AUTH_CSRF_COOKIE_NAME: 'gk_csrf',
    AUTH_PRIVILEGED_MFA_REQUIRED: false,
    MEDIA_STORAGE_BUCKET: 'private-fixtures',
    MEDIA_STORAGE_ENDPOINT: `http://127.0.0.1:${storagePort}`,
    MEDIA_STORAGE_REGION: 'us-east-1',
    MEDIA_STORAGE_KEY_ID: 'fixture-key',
    MEDIA_STORAGE_APPLICATION_KEY: 'fixture-secret',
    MEDIA_MAX_PDF_PAGES: 100,
    MEDIA_SCANNER_HOST: '127.0.0.1',
    MEDIA_SCANNER_PORT: scannerPort,
    MEDIA_SCANNER_TIMEOUT_MS: 3000,
  };
  const module = await Test.createTestingModule({
    controllers: [
      MediaController,
      ResearchController,
      ResearchSubmissionsController,
      ResearchReviewController,
      PublicResearchController,
    ],
    providers: [
      MediaService,
      MediaProcessorService,
      ResearchService,
      ResearchSubmissionsService,
      { provide: DataSource, useValue: database },
      { provide: JobQueueService, useValue: { enqueueMedia } },
      { provide: ConfigService, useValue: { get: (key: keyof Environment) => config[key] } },
      {
        provide: SessionService,
        useValue: {
          authenticate: (token?: Actor) => {
            if (!token || !Object.hasOwn(actors, token))
              return Promise.reject(new UnauthorizedException());
            return Promise.resolve({
              user: { ...actors[token], status: UserStatus.ACTIVE },
              session: { csrfTokenHash: hashToken(csrf) },
            } as AuthContext);
          },
        },
      },
      { provide: SecurityAuditService, useValue: { record: () => Promise.resolve() } },
      { provide: APP_GUARD, useClass: AccessGuard },
    ],
  }).compile();
  app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter({ logger: false }));
  processor = app.get(MediaProcessorService);
  await app.register(cookie);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  for (const { id, role } of Object.values(actors)) {
    await database.query('INSERT INTO users (id, role) VALUES ($1,$2)', [id, role]);
  }
  await database.query('UPDATE users SET display_name=$2, email=$3 WHERE id=$1', [
    actors.visitor.id,
    'Fixture Submitter',
    'submitter@example.test',
  ]);
}, 60_000);

afterAll(async () => {
  await app?.close();
  if (database?.isInitialized) await database.destroy();
  storage.close();
  scanner.close();
});

it.skipIf(!connectionString)(
  'refuses rollback with type metadata on a standalone publication',
  async () => {
    const runner = database.createQueryRunner();
    await runner.startTransaction();
    try {
      const id = randomUUID();
      await runner.query(
        `INSERT INTO research_publications (id, stable_id, owner_user_id, rights_statement, research_type)
       VALUES ($1, $2, $3, 'Synthetic fixture', 'Field report')`,
        [id, randomUUID(), actors.teacher.id],
      );
      await runner.query('SAVEPOINT before_research_rollback');
      await expect(new ResearchSubmissions1792827600000().down(runner)).rejects.toThrow(
        'Research publication types must be preserved',
      );
      await runner.query('ROLLBACK TO SAVEPOINT before_research_rollback');
      const publications: unknown = await runner.query(
        'SELECT research_type FROM research_publications WHERE id = $1',
        [id],
      );
      expect(publications).toEqual([{ research_type: 'Field report' }]);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  },
);

function samplePdf(pageCount = 2) {
  const contents = '0 0 40 40 re f\nBT /F1 16 Tf 30 130 Td (Synthetic geology) Tj ET\n';
  const pages = Array.from({ length: pageCount }, (_, index) => index + 3);
  const entries = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((page) => `${page} 0 R`).join(' ')}] /Count ${pageCount} >>`,
    ...pages.map(
      (page) =>
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page * 10 + 180} 200]
          /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>
          /Contents ${pageCount + 3} 0 R >>`,
    ),
    `<< /Length ${contents.length} >>\nstream\n${contents}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = entries.map((entry, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${entry}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${entries.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${entries.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

const submitted = {
  title: 'Synthetic strata study',
  researchType: 'Field report',
  author: 'Test Author',
};
const prepare = (byteSize: number) => ({
  ...submitted,
  filename: 'fixture.pdf',
  byteSize,
  publishPermission: true,
});

function request(
  path: string,
  actor?: Actor,
  payload?: object,
  withCsrf = true,
  method?: 'PATCH' | 'HEAD',
) {
  return app.inject({
    method: method ?? (payload ? 'POST' : 'GET'),
    url: '/api/v1/' + path,
    payload,
    cookies: actor ? { gk_session: actor, gk_csrf: csrf } : undefined,
    headers: actor && withCsrf ? { 'x-csrf-token': csrf } : undefined,
  });
}

async function upload(actor: Actor, bytes: Buffer, previous?: string, summary?: string) {
  const start = await request(
    previous ? `research-submissions/${previous}/resubmit` : 'research-submissions',
    actor,
    { ...prepare(bytes.length), ...(summary === undefined ? {} : { summary }) },
  );
  expect(start.statusCode, start.body).toBe(201);
  const ticket = start.json<{
    id: string;
    uploadUrl: string;
    requiredHeaders: Record<string, string>;
  }>();
  const signedHeaders = new URL(ticket.uploadUrl).searchParams.get('X-Amz-SignedHeaders');
  expect(signedHeaders?.split(';')).toEqual(
    expect.arrayContaining(['content-length', 'content-type']),
  );
  expect(
    (
      await fetch(ticket.uploadUrl, {
        method: 'PUT',
        body: new Uint8Array(bytes),
        headers: ticket.requiredHeaders,
      })
    ).ok,
  ).toBe(true);
  return ticket.id;
}

it.skipIf(!connectionString)(
  'enforces the review and public reading lifecycle on migrated PostGIS',
  async () => {
    const bytes = samplePdf();
    expect(
      (await request('research-submissions', undefined, prepare(bytes.length))).statusCode,
    ).toBe(401);
    expect(
      (await request('research-submissions', 'visitor', prepare(bytes.length), false)).statusCode,
    ).toBe(403);
    expect(
      (
        await request('research-submissions', 'visitor', {
          ...prepare(bytes.length),
          summary: 'a'.repeat(2001),
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await request('research-submissions', 'visitor', prepare(RESEARCH_PDF_MAX_BYTES + 1)))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await request('research-submissions', 'visitor', {
          ...prepare(bytes.length),
          filename: 'fixture.zip',
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await request('research-submissions', 'visitor', {
          ...prepare(bytes.length),
          publishPermission: false,
        })
      ).statusCode,
    ).toBe(400);
    expect((await request('research-review', 'visitor')).statusCode).toBe(403);
    expect((await request('research-review', 'teacher')).statusCode).toBe(403);

    const summary = 'Survey across two stratigraphic sections.\nIncludes sample notes.';
    const first = await upload('visitor', bytes, undefined, ` ${summary} `);
    expect((await request(`research-submissions/${first}/confirm`, 'other', {})).statusCode).toBe(
      404,
    );
    expect((await request('research-submissions/mine', 'other')).json()).toEqual({
      items: [],
      hasMore: false,
    });
    expect((await request(`research-review/${first}/page?page=1`, 'admin')).statusCode).toBe(404);
    expect((await request(`research-review/${first}`, 'admin')).statusCode).toBe(404);
    expect((await request(`research-review/${first}`)).statusCode).toBe(401);
    enqueueMedia.mockRejectedValueOnce(new Error('Queue unavailable'));
    expect((await request(`research-submissions/${first}/confirm`, 'visitor', {})).statusCode).toBe(
      503,
    );
    expect((await request(`research-submissions/${first}/confirm`, 'visitor', {})).statusCode).toBe(
      201,
    );
    expect((await request('research-review', 'admin')).json()).toEqual({
      items: [],
      hasMore: false,
    });
    await processor.process(enqueued);
    const reviewDetail = await request(`research-review/${first}`, 'admin');
    expect(reviewDetail.statusCode).toBe(200);
    expect(reviewDetail.headers['cache-control']).toBe('private, no-store');
    expect(reviewDetail.json()).toMatchObject({
      id: first,
      title: submitted.title,
      pageCount: 2,
      summary,
      submitter: { name: 'Fixture Submitter', email: 'submitter@example.test' },
    });
    expect(Object.keys(reviewDetail.json<Record<string, unknown>>()).sort()).toEqual([
      'author',
      'createdAt',
      'decision',
      'feedback',
      'id',
      'mediaStatus',
      'pageCount',
      'publicId',
      'publicationStatus',
      'researchType',
      'submitter',
      'summary',
      'title',
    ]);
    expect((await request(`research-review/${first}`, 'teacher')).statusCode).toBe(403);
    expect((await request(`research-review/${first}`, 'visitor')).statusCode).toBe(403);
    const preview = await request(`research-review/${first}/page?page=1`, 'admin');
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.headers['content-type']).toBe('image/webp');
    const privatePagePath = `research-review/${first}/page?page=2`;
    const ownPagePath = `research-submissions/mine/${first}/page?page=2`;
    const reusePath = `research-submissions/${first}/resubmit-existing`;
    const reuse = { ...submitted, publishPermission: true };
    expect((await request(reusePath, 'visitor', reuse)).statusCode).toBe(409);
    const beforePrivateWarm = pageStorageReads;
    expect((await request(privatePagePath, 'teacher', undefined, true, 'HEAD')).statusCode).toBe(
      403,
    );
    expect(pageStorageReads).toBe(beforePrivateWarm);
    const privateWarm = await request(privatePagePath, 'admin', undefined, true, 'HEAD');
    expect(privateWarm.statusCode).toBe(200);
    expect(privateWarm.rawPayload).toHaveLength(0);
    expect(privateWarm.headers['cache-control']).toBe('private, no-store');
    expect(pageStorageReads).toBe(beforePrivateWarm + 1);
    expect((await request(privatePagePath)).statusCode).toBe(401);
    expect((await request(privatePagePath, 'teacher')).statusCode).toBe(403);
    expect((await request(privatePagePath, 'admin')).statusCode).toBe(200);
    expect(pageStorageReads).toBe(beforePrivateWarm + 1);
    expect(
      (await request(`research-review/${first}/reject`, 'admin', { feedback: '   ' })).statusCode,
    ).toBe(400);
    expect(
      (
        await request(`research-review/${first}/reject`, 'admin', {
          feedback: 'Clarify the source of Figure 1.',
        })
      ).statusCode,
    ).toBe(201);
    const owned = await request('research-submissions/mine', 'visitor');
    expect(owned.json()).toMatchObject({
      items: [{ id: first, feedback: 'Clarify the source of Figure 1.', canReusePdf: true }],
    });
    expect(owned.body).not.toContain('submitter@example.test');
    expect((await request(`research-review/${first}`, 'admin')).json()).toMatchObject({
      decision: 'rejected',
    });
    expect((await request('research-review', 'admin')).json()).toMatchObject({ items: [] });
    expect((await request(privatePagePath, 'admin')).statusCode).toBe(200);
    expect((await request(ownPagePath)).statusCode).toBe(401);
    expect((await request(ownPagePath, 'other')).statusCode).toBe(404);
    expect((await request(ownPagePath, 'admin')).statusCode).toBe(404);
    const ownerPage = await request(ownPagePath, 'visitor');
    expect(ownerPage.statusCode).toBe(200);
    expect(ownerPage.headers['cache-control']).toBe('private, no-store');
    expect(ownerPage.rawPayload.toString('ascii', 8, 12)).toBe('WEBP');
    expect((await request(`${privatePagePath}&format=text`, 'teacher')).statusCode).toBe(403);
    expect((await request(`${ownPagePath}&format=text`, 'other')).statusCode).toBe(404);
    const ownerText = await request(`${ownPagePath}&format=text`, 'visitor');
    expect(ownerText.statusCode, ownerText.body).toBe(200);
    expect(ownerText.headers['content-type']).toBe('text/plain; charset=utf-8');
    expect(ownerText.headers['cache-control']).toBe('private, no-store');
    expect(ownerText.body).toMatch(/Synthetic\s+geology/i);
    expect((await request(reusePath, 'other', reuse)).statusCode).toBe(404);
    expect(
      (await request(reusePath, 'visitor', { ...reuse, publishPermission: false })).statusCode,
    ).toBe(400);
    expect(
      (await request(`research-submissions/${first}/resubmit`, 'other', prepare(bytes.length)))
        .statusCode,
    ).toBe(404);

    const queuedJobs = enqueueMedia.mock.calls.length;
    const objectCount = objects.size;
    const reused = await Promise.all([
      request(reusePath, 'visitor', reuse),
      request(reusePath, 'visitor', reuse),
    ]);
    expect(reused.map(({ statusCode }) => statusCode).sort()).toEqual([201, 409]);
    const reusedId = reused.find(({ statusCode }) => statusCode === 201)!.json<{ id: string }>().id;
    expect(enqueueMedia.mock.calls).toHaveLength(queuedJobs);
    expect(objects.size).toBe(objectCount);
    expect((await request('research-review', 'admin')).json()).toMatchObject({
      items: [
        {
          id: reusedId,
          summary,
          submitter: { name: 'Fixture Submitter', email: 'submitter@example.test' },
        },
      ],
    });
    expect((await request(`research-review/${reusedId}/page?page=2`, 'admin')).rawPayload).toEqual(
      ownerPage.rawPayload,
    );
    expect(
      (
        await request(`research-review/${reusedId}/reject`, 'admin', {
          feedback: 'Replace Figure 1 in the PDF.',
        })
      ).statusCode,
    ).toBe(201);
    const corrected = await upload('visitor', bytes, reusedId);
    expect(
      (await request(`research-submissions/${first}/resubmit`, 'visitor', prepare(bytes.length)))
        .statusCode,
    ).toBe(409);
    expect(
      (await request(`research-submissions/${corrected}/confirm`, 'visitor', {})).statusCode,
    ).toBe(201);
    const decision = {
      ...submitted,
      title: 'Reviewed strata study',
      publicationChecksComplete: true,
    };
    expect(
      (await request(`research-review/${corrected}/approve`, 'admin', decision)).statusCode,
    ).toBe(409);
    await processor.process(enqueued);
    expect(
      (await request(`research-review/${corrected}/approve`, 'teacher', decision)).statusCode,
    ).toBe(403);
    expect(
      (await request(`research-review/${corrected}/approve`, 'admin', decision, false)).statusCode,
    ).toBe(403);
    expect(
      (await request(`research-review/${corrected}/approve`, 'admin', submitted)).statusCode,
    ).toBe(400);
    expect((await request('public/research')).json()).toEqual({ items: [], hasMore: false });
    expect((await request('public/research/catalogue')).json()).toEqual({
      items: [],
      total: 0,
      catalogueTotal: 0,
      types: [],
    });
    const decisions = await Promise.all(
      [1, 2].map(() => request(`research-review/${corrected}/approve`, 'admin', decision)),
    );
    expect(decisions.map((result) => result.statusCode).sort()).toEqual([201, 409]);
    const publicId = decisions
      .find((result) => result.statusCode === 201)
      ?.json<{ publicId: string }>().publicId;
    expect(publicId).toBeTruthy();
    const detail = await request(`public/research/${publicId}`);
    expect(detail.statusCode, detail.body).toBe(200);
    const { publishedAt, ...publicMetadata } = detail.json<Record<string, unknown>>();
    expect(typeof publishedAt).toBe('string');
    expect(publicMetadata).toEqual({
      publicId,
      title: decision.title,
      author: decision.author,
      researchType: decision.researchType,
      pageCount: 2,
      summary,
      licence: null,
      version: 1,
    });
    expect((await request('public/research?q=Reviewed')).json()).toMatchObject({
      items: [{ publicId, summary }],
    });
    expect((await request('public/research?q=missing')).json()).toEqual({
      items: [],
      hasMore: false,
    });
    const publicPagePath = `public/research/${publicId}/page?page=2`;
    const coldPage = await request(publicPagePath);
    const beforePublicWarm = pageStorageReads;
    const publicWarm = await request(publicPagePath, undefined, undefined, true, 'HEAD');
    expect(publicWarm.statusCode).toBe(200);
    expect(publicWarm.rawPayload).toHaveLength(0);
    expect(pageStorageReads).toBe(beforePublicWarm + 1);
    const publicPage = await request(publicPagePath);
    expect(pageStorageReads).toBe(beforePublicWarm + 1);
    expect(publicPage.rawPayload).toEqual(coldPage.rawPayload);
    expect(publicPage.statusCode).toBe(200);
    expect(publicPage.headers).toMatchObject({
      'content-type': 'image/webp',
      'content-disposition': 'inline',
      'cache-control': 'private, no-store',
    });
    expect(publicPage.rawPayload.toString('ascii', 8, 12)).toBe('WEBP');
    const publicText = await request(`${publicPagePath}&format=text`);
    expect(publicText.statusCode, publicText.body).toBe(200);
    expect(publicText.body).toMatch(/Synthetic\s+geology/i);
    expect((await request(`public/research/${publicId}/page?page=3`)).statusCode).toBe(404);
    expect((await request(`public/research/${corrected}/page?page=1`)).statusCode).toBe(404);
    expect((await request(`media/${enqueued}/view`, 'teacher', {})).statusCode).toBe(404);

    const [publication] = await database.query<Array<{ id: string }>>(
      'SELECT id FROM research_publications WHERE stable_id = $1',
      [publicId],
    );
    const managed = await request(`research/${publication!.id}`, 'teacher');
    expect(managed.statusCode).toBe(200);
    expect(managed.body).not.toContain(actors.visitor.id);
    expect((await request(`research/${publication!.id}/archive`, 'teacher', {})).statusCode).toBe(
      403,
    );
    expect((await request(`research/${publication!.id}/archive`, 'admin', {})).statusCode).toBe(
      201,
    );
    expect((await request(`public/research/${publicId}/page?page=2`)).statusCode).toBe(404);
    expect((await request(`${publicPagePath}&format=text`)).statusCode).toBe(404);
    expect((await request('public/research')).json()).toEqual({ items: [], hasMore: false });
    expect((await request('public/research/catalogue')).json()).toMatchObject({
      catalogueTotal: 0,
      types: [],
    });

    const teacherUpload = await upload('teacher', bytes);
    expect(
      (await request(`research-submissions/${teacherUpload}/confirm`, 'teacher', {})).statusCode,
    ).toBe(201);
    scanResponse = 'stream: SyntheticFixture FOUND\0';
    await processor.process(enqueued);
    scanResponse = 'stream: OK\0';
    expect((await request('research-submissions/mine', 'teacher')).json()).toMatchObject({
      items: [{ mediaStatus: 'rejected' }],
    });
    expect(
      (await request(`research-review/${teacherUpload}/page?page=1`, 'admin')).statusCode,
    ).toBe(404);
    expect((await request('research-submissions', 'admin', prepare(bytes.length))).statusCode).toBe(
      201,
    );

    const bad = await upload('visitor', Buffer.from('This content is not a PDF.'));
    expect((await request(`research-submissions/${bad}/confirm`, 'visitor', {})).statusCode).toBe(
      400,
    );
    const attempts = await Promise.all(
      Array.from({ length: 4 }, () =>
        request('research-submissions', 'visitor', prepare(bytes.length)),
      ),
    );
    expect(attempts.map((result) => result.statusCode).sort()).toEqual([201, 429, 429, 429]);
    await expect(database.undoLastMigration()).rejects.toThrow(
      'Research PDF revision history must be preserved',
    );
  },
  60_000,
);

it.skipIf(!connectionString)(
  'supports the staff library, bounded catalogue search, and audited publication maintenance',
  async () => {
    const bytes = samplePdf(12);
    const uploaded = await upload('teacher', bytes);
    expect((await request(`research-submissions/mine/${uploaded}`, 'visitor')).statusCode).toBe(
      404,
    );
    expect((await request(`research-submissions/mine/${uploaded}`, 'teacher')).statusCode).toBe(
      200,
    );
    expect(
      (await request(`research-submissions/${uploaded}/confirm`, 'teacher', {})).statusCode,
    ).toBe(201);
    const asset = enqueued;
    await processor.process(asset);
    const pageRows = await database.query<Array<{ page_number: number }>>(
      `SELECT page_number FROM media_derivatives WHERE media_asset_id=$1 ORDER BY page_number`,
      [asset],
    );
    expect(pageRows.map(({ page_number }) => page_number)).toEqual(
      Array.from({ length: 12 }, (_, index) => index + 1),
    );
    expect((await request(`research-review/${uploaded}`, 'admin')).json()).toMatchObject({
      pageCount: 12,
      summary: null,
    });
    const approved = await request(`research-review/${uploaded}/approve`, 'admin', {
      ...submitted,
      title: 'Teacher field notes',
      publicationChecksComplete: true,
    });
    expect(approved.statusCode).toBe(201);
    const { publicId } = approved.json<{ publicId: string }>();

    await database.query(
      `WITH publications AS (
      INSERT INTO research_publications (id, stable_id, owner_user_id, rights_statement, research_type, doi)
      SELECT gen_random_uuid(), gen_random_uuid(), $1, 'Synthetic catalogue test', 'Inventory report', 'fixture/' || lpad(n::text, 4, '0')
      FROM generate_series(1, 1051) n RETURNING id, doi
    ) INSERT INTO research_translations (research_publication_id, locale, title)
      SELECT id, 'en', 'Catalogue title ' || right(doi, 4) FROM publications`,
      [actors.teacher.id],
    );
    expect((await request('research/library')).statusCode).toBe(401);
    expect((await request('research/library', 'visitor')).statusCode).toBe(403);
    expect((await request('research/library?sort=invalid', 'teacher')).statusCode).toBe(400);
    const search = await request(
      'research/library?q=Inventory&sort=title&limit=25&offset=1000',
      'teacher',
    );
    expect(search.statusCode, search.body).toBe(200);
    const results = search.json<{ items: Array<{ title: string }>; total: number }>();
    expect(results.total).toBe(1051);
    expect(results.items).toHaveLength(25);
    expect(results.items[0]?.title).toBe('Catalogue title 1001');
    expect((await request('research/library?q=fixture%2F1051', 'admin')).json()).toMatchObject({
      total: 1,
    });
    const own = await request('research/library?status=published&q=Test+Author', 'teacher');
    expect(own.statusCode, own.body).toBe(200);
    const { items } = own.json<{
      items: Array<{ id: string; canManage: boolean; version: number; publicId: string }>;
    }>();
    const publication = items[0]!;
    expect(publication).toMatchObject({ publicId, canManage: true });
    const archivedVisitorItem = await request(
      'research/library?status=archived&q=Reviewed',
      'teacher',
    );
    expect(archivedVisitorItem.json()).toMatchObject({ items: [{ canManage: false }] });

    const path = `research/library/${publication.id}`;
    const correction = {
      ...submitted,
      title: 'Corrected teacher field notes',
      version: publication.version,
      summary: 'Updated field observations.',
    };
    expect((await request(path, 'visitor', correction, true, 'PATCH')).statusCode).toBe(403);
    expect((await request(path, 'teacher', correction, false, 'PATCH')).statusCode).toBe(403);
    const edited = await request(path, 'teacher', correction, true, 'PATCH');
    expect(edited.statusCode, edited.body).toBe(200);
    expect((await request(path, 'admin', correction, true, 'PATCH')).statusCode).toBe(409);
    expect((await request(`public/research/${publicId}`)).json()).toMatchObject({
      title: correction.title,
      summary: correction.summary,
    });

    const { version } = edited.json<{ version: number }>();
    expect(
      (await request(`research/${publication.id}/archive`, 'teacher', { version })).statusCode,
    ).toBe(201);
    expect((await request(`public/research/${publicId}/page?page=1`)).statusCode).toBe(404);
    expect(
      (await request('research/library?status=archived&q=Corrected', 'teacher')).json(),
    ).toMatchObject({ total: 1 });
    expect((await request(`${path}/restore`, 'teacher', { version })).statusCode).toBe(409);
    await database.query(
      `UPDATE media_assets SET rights_statement='Rights withdrawn' WHERE id=$1`,
      [asset],
    );
    expect((await request(`${path}/restore`, 'teacher', { version: version + 1 })).statusCode).toBe(
      409,
    );
    await database.query(
      `UPDATE media_assets SET rights_statement=(SELECT rights_statement FROM research_publications WHERE id=$2) WHERE id=$1`,
      [asset, publication.id],
    );
    const restored = await request(`${path}/restore`, 'teacher', { version: version + 1 });
    expect(restored.statusCode, restored.body).toBe(201);
    expect(restored.json()).toMatchObject({ status: 'published', publicId });
    expect((await request(`public/research/${publicId}/page?page=1`)).statusCode).toBe(200);
    const history = await database.query<Array<{ reason: string }>>(
      'SELECT reason FROM research_revisions WHERE research_publication_id=$1 ORDER BY revision',
      [publication.id],
    );
    expect(history.map(({ reason }) => reason)).toEqual([
      'research.submission-approved',
      'research.metadata-updated',
      'research.archived',
      'research.restored',
    ]);
    const cleared = await request(
      path,
      'teacher',
      {
        ...correction,
        version: restored.json<{ version: number }>().version,
        summary: '   ',
      },
      true,
      'PATCH',
    );
    expect(cleared.statusCode, cleared.body).toBe(200);
    expect((await request(`public/research/${publicId}`)).json()).toMatchObject({ summary: null });
    expect((await request('public/research?q=Corrected')).json()).toMatchObject({
      items: [{ publicId, summary: null }],
    });

    const another = await upload('teacher', samplePdf(1));
    expect(
      (await request(`research-submissions/${another}/confirm`, 'teacher', {})).statusCode,
    ).toBe(201);
    await processor.process(enqueued);
    const anotherApproval = await request(`research-review/${another}/approve`, 'admin', {
      ...submitted,
      title: 'Alpine field observations',
      researchType: 'field report',
      author: 'Second Fixture Author',
      publicationChecksComplete: true,
    });
    expect(anotherApproval.statusCode, anotherApproval.body).toBe(201);
    const otherId = anotherApproval.json<{ publicId: string }>().publicId;
    const catalogueRoute = 'public/research/catalogue';
    const catalogue = await request(`${catalogueRoute}?type=FIELD+REPORT&sort=title`);
    expect(catalogue.statusCode, catalogue.body).toBe(200);
    expect(catalogue.headers['cache-control']).toBe('private, no-store');
    expect(catalogue.json()).toMatchObject({
      items: [
        { publicId: otherId, pageCount: 1 },
        { publicId, pageCount: 12 },
      ],
      total: 2,
      catalogueTotal: 2,
      types: [{ count: 2 }],
    });
    expect(
      (await request(`${catalogueRoute}?q=Second+Fixture&type=Field+report`)).json(),
    ).toMatchObject({
      items: [{ publicId: otherId }],
      total: 1,
      catalogueTotal: 2,
    });
    expect((await request(`${catalogueRoute}?offset=20`)).json()).toMatchObject({
      items: [],
      total: 2,
    });
    expect((await request(`${catalogueRoute}?type=Inventory+report`)).json()).toMatchObject({
      items: [],
      total: 0,
    });
    expect((await request(`${catalogueRoute}?sort=invalid`)).statusCode).toBe(400);

    await database.query(
      `UPDATE media_assets SET rights_statement='Rights withdrawn' WHERE id=$1`,
      [asset],
    );
    expect((await request(`${catalogueRoute}?sort=oldest`)).json()).toMatchObject({
      items: [{ publicId: otherId }],
      total: 1,
      catalogueTotal: 1,
      types: [{ count: 1 }],
    });
  },
  60_000,
);
