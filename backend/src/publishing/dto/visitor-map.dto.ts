import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';

export class MapListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  offset?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;
}

export class ManagedMapListQueryDto extends MapListQueryDto {
  @IsOptional()
  @IsIn(['published', 'draft', 'unavailable'])
  status?: 'published' | 'draft' | 'unavailable';
}

export class PublicMapListQueryDto extends MapListQueryDto {
  @IsOptional()
  @IsIn(['record', 'image', 'video', 'document'])
  content?: 'record' | 'image' | 'video' | 'document';

  @IsOptional()
  @IsIn(['recent', 'name'])
  sort?: 'recent' | 'name';

  @IsOptional()
  @IsString()
  @MaxLength(52)
  @Matches(/^-?\d{1,3}(?:\.\d{1,5})?(?:,-?\d{1,3}(?:\.\d{1,5})?){3}$/)
  bounds?: string;

  @IsOptional()
  @IsUUID()
  entry?: string;
}

export class MapDocumentPageDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page!: number;
}

export class SaveMapEntryDto {
  @IsOptional()
  @IsUUID()
  recordId?: string;

  @IsOptional()
  @IsUUID()
  locationId?: string;

  @IsOptional()
  @IsUUID()
  mediaId?: string;

  @IsString()
  @MaxLength(240)
  placeName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(-85)
  @Max(85)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsBoolean()
  approximate?: boolean;

  @IsBoolean()
  published!: boolean;
}
