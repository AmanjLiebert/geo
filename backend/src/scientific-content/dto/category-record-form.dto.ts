import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { FieldDataType } from '../scientific-content.types';

export class RecordFormOptionDto {
  @IsOptional()
  @MaxLength(250)
  @Matches(/\S/u)
  key?: string;

  @MaxLength(160)
  @Matches(/\S/u)
  label!: string;
}

export class RecordFormFieldDto {
  @IsOptional()
  @Matches(/^[a-z][a-z0-9_]{0,99}$/)
  key?: string;

  @MaxLength(160)
  @Matches(/\S/u)
  label!: string;

  @IsEnum(FieldDataType)
  dataType!: FieldDataType;

  @IsBoolean()
  required!: boolean;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => RecordFormOptionDto)
  options!: RecordFormOptionDto[];
}

export class CreateCategoryRecordFormDto {
  @MaxLength(160)
  @Matches(/\S/u)
  name!: string;

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => RecordFormFieldDto)
  fields!: RecordFormFieldDto[];
}

export class EditCategoryRecordFormDto extends CreateCategoryRecordFormDto {
  @IsUUID()
  expectedVersionId!: string;
}

export class ArchiveCategoryRecordFormDto {
  @IsUUID()
  expectedVersionId!: string;

  @IsInt()
  @Min(0)
  expectedRecordCount!: number;
}
