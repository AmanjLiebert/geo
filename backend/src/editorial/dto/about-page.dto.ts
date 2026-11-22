import { Type } from 'class-transformer';
import {
  IsArray,
  IsDefined,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

class AboutActivityDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title!: string;

  @IsString()
  @MaxLength(10_000)
  description!: string;
}

class AboutProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  name!: string;

  @IsString()
  @MaxLength(10_000)
  description!: string;

  @ValidateIf((_: object, value: unknown) => value !== '')
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ValidateIf((_: object, value: unknown) => value !== '')
  @IsUrl({ require_protocol: true, protocols: ['https'], disallow_auth: true })
  @MaxLength(2048)
  link!: string;
}

export class AboutContentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title!: string;

  @IsString()
  @MaxLength(300)
  tagline!: string;

  @IsString()
  @MaxLength(10_000)
  introduction!: string;

  @IsString()
  @MaxLength(300)
  activitiesTitle!: string;

  @IsString()
  @MaxLength(3000)
  activitiesIntro!: string;

  @IsArray()
  @Type(() => AboutActivityDto)
  @ValidateNested({ each: true })
  activities!: AboutActivityDto[];

  @IsString()
  @MaxLength(300)
  visionTitle!: string;

  @IsString()
  @MaxLength(10_000)
  vision!: string;

  @IsString()
  @MaxLength(300)
  profilesTitle!: string;

  @IsArray()
  @Type(() => AboutProfileDto)
  @ValidateNested({ each: true })
  profiles!: AboutProfileDto[];

  @IsString()
  @MaxLength(300)
  contactTitle!: string;

  @ValidateIf((_: object, value: unknown) => value !== '')
  @IsEmail()
  @MaxLength(254)
  contactEmail!: string;

  @IsString()
  @MaxLength(300)
  closing!: string;
}

export class AboutRevisionDto {
  @IsInt()
  @Min(0)
  expectedRevision!: number;
}

export class SaveAboutDto extends AboutRevisionDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => AboutContentDto)
  content!: AboutContentDto;
}
