import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ResearchMetadataDto } from './research-submission.dto';

export class ResearchLibraryQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(120)
  @Matches(/^[^\p{Cc}]*$/u)
  q = '';

  @IsOptional()
  @IsIn(['active', 'draft', 'in_review', 'published', 'archived'])
  status: 'active' | 'draft' | 'in_review' | 'published' | 'archived' = 'active';

  @IsOptional()
  @IsIn(['recent', 'title'])
  sort: 'recent' | 'title' = 'recent';
}

export class ResearchMetadataUpdateDto extends ResearchMetadataDto {
  @IsInt()
  @Min(0)
  version!: number;
}

export class ResearchLifecycleDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  version?: number;
}
