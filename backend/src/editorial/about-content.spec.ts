import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { readAbout, serializeAbout } from './about-content';
import type { AboutContentDto } from './dto/about-page.dto';

const sampleProfile = { name: 'A teacher', description: '', email: '', link: '' };

const content: AboutContentDto = {
  title: 'About Geo-Kurdistan',
  tagline: 'Science in the field',
  introduction: 'Introduction',
  activitiesTitle: 'What we do',
  activitiesIntro: '',
  activities: [],
  visionTitle: 'Vision',
  vision: '',
  profilesTitle: 'Team',
  profiles: [sampleProfile],
  contactTitle: 'Contact',
  contactEmail: '',
  closing: '',
};

describe('About page content', () => {
  it('round trips a structured About page and handles legacy plain text', () => {
    expect(readAbout(content.title, serializeAbout(content))).toEqual(content);
    expect(readAbout('Legacy', 'Legacy introduction')).toMatchObject({
      title: 'Legacy',
      introduction: 'Legacy introduction',
      profiles: [],
      activities: [],
      contactEmail: '',
    });
  });

  it('rejects missing names, forbidden link schemes, and extra profile data', () => {
    for (const profile of [
      { ...sampleProfile, name: '   ' },
      { ...sampleProfile, link: 'javascript:alert(1)' },
      { ...sampleProfile, email: 'wrong-address' },
      { ...sampleProfile, role: 'admin' },
    ]) {
      expect(() => serializeAbout({ ...content, profiles: [profile] })).toThrow(
        BadRequestException,
      );
    }
  });

  it('discards malformed structured content and rejects excessively large pages', () => {
    expect(readAbout('Title', '{"format":"about-v1","content":{}}')).toBeNull();
    expect(() =>
      serializeAbout({
        ...content,
        activities: Array.from({ length: 12 }, () => ({
          title: 'An activity',
          description: 'x'.repeat(10_000),
        })),
      }),
    ).toThrow('The About page is too long.');
  });
});
