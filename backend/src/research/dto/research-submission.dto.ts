import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { RESEARCH_PDF_MAX_BYTES, RESEARCH_PDF_MAX_PAGES } from '../../media/research-upload-policy';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const singleLine = /^[^\p{Cc}]+$/u;

export class ResearchMetadataDto {
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  @Matches(singleLine)
  title!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 100)
  @Matches(singleLine)
  researchType!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 240)
  @Matches(singleLine)
  author!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  @Matches(/^(?:[^\p{Cc}]|[\r\n\t])*$/u)
  summary?: string | null;
}

export class ResearchSubmissionMetadataDto extends ResearchMetadataDto {
  @Equals(true)
  publishPermission!: true;
}

export class ResearchUploadDto extends ResearchSubmissionMetadataDto {
  @Transform(trim)
  @IsString()
  @Length(5, 255)
  @Matches(/^[^\p{Cc}]+\.pdf$/iu)
  filename!: string;

  @IsInt()
  @Min(1)
  @Max(RESEARCH_PDF_MAX_BYTES)
  byteSize!: number;
}

export class RejectResearchSubmissionDto {
  @Transform(trim)
  @IsString()
  @Length(1, 2000)
  @Matches(/^(?:[^\p{Cc}]|[\r\n\t])+$/u)
  feedback!: string;
}

export class ApproveResearchSubmissionDto extends ResearchMetadataDto {
  @Equals(true)
  publicationChecksComplete!: true;
}

export class ResearchSubmissionListDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  offset = 0;
}

export class PublicResearchListDto extends ResearchSubmissionListDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 120)
  @Matches(/^[^\p{Cc}]*$/u)
  q = '';
}

export class PublicResearchCatalogueDto extends PublicResearchListDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  @Matches(/^[^\p{Cc}]*$/u)
  type = '';

  @IsOptional()
  @IsIn(['newest', 'oldest', 'title'])
  sort: 'newest' | 'oldest' | 'title' = 'newest';
}

export class ResearchPageDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(RESEARCH_PDF_MAX_PAGES)
  page!: number;

  @IsOptional()
  @IsIn(['text'])
  format?: 'text';
}
