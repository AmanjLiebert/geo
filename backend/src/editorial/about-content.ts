import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AboutContentDto } from './dto/about-page.dto';

const format = 'about-v1';

export function serializeAbout(input: AboutContentDto): string {
  const content = validateAbout(input);
  if (!content)
    throw new BadRequestException('Check the About page text and public contact links.');
  const body = JSON.stringify({ format, content });
  if (body.length > 100_000) throw new BadRequestException('The About page is too long.');
  return body;
}

function validateAbout(value: unknown): AboutContentDto | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const content = plainToInstance(AboutContentDto, value);
  if (validateSync(content, { whitelist: true, forbidNonWhitelisted: true }).length) return null;
  if (
    !content.title.trim() ||
    content.activities.some((item) => !item?.title.trim()) ||
    content.profiles.some((item) => !item?.name.trim())
  )
    return null;
  return content;
}

export function readAbout(title: string, body: string): AboutContentDto | null {
  if (body.startsWith(`{"format":"${format}"`)) {
    try {
      return validateAbout((JSON.parse(body) as { content?: unknown }).content);
    } catch {
      return null;
    }
  }
  return {
    title,
    introduction: body,
    tagline: '',
    activitiesTitle: '',
    activitiesIntro: '',
    activities: [],
    visionTitle: '',
    vision: '',
    profilesTitle: '',
    profiles: [],
    contactTitle: '',
    contactEmail: '',
    closing: '',
  };
}
