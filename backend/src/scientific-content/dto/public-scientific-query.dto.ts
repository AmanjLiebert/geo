import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

const PUBLIC_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function normalizeString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class PublicLocaleQueryDto {
  @IsOptional()
  @IsIn(['en'])
  locale?: 'en';
}

export class PublicImageQueryDto {
  @IsOptional()
  @IsIn(['display', 'thumbnail'])
  size?: 'display' | 'thumbnail';
}

export class PublicCategoryListQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['en'])
  locale?: 'en';
}

export class PublicRecordListQueryDto extends PublicCategoryListQueryDto {
  @IsOptional()
  @Transform(({ value }) => normalizeString(value as unknown))
  @IsString()
  @MaxLength(160)
  type?: string;

  @IsOptional()
  @IsIn(['direct'])
  scope?: 'direct';

  @IsOptional()
  @IsIn(['types'])
  include?: 'types';

  @IsOptional()
  @Transform(({ value }) => normalizeString(value as unknown))
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeString(value as unknown))
  @IsString()
  @MaxLength(120)
  @Matches(PUBLIC_SLUG_PATTERN)
  category?: string;
}

export class PublicRecordSlugQueryDto extends PublicLocaleQueryDto {
  @IsString()
  @MaxLength(120)
  @Matches(PUBLIC_SLUG_PATTERN)
  category!: string;

  @IsString()
  @MaxLength(160)
  @Matches(PUBLIC_SLUG_PATTERN)
  slug!: string;
}

export function isPublicSlug(value: string): boolean {
  return value.length <= 120 && PUBLIC_SLUG_PATTERN.test(value);
}
