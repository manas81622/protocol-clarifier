import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class TrialLocationDto {
  @IsString()
  facility!: string;

  @IsString()
  city!: string;

  @IsString()
  state!: string;

  @IsString()
  country!: string;
}

export class TrialInputDto {
  @IsString()
  @IsNotEmpty()
  nctId!: string;

  @IsString()
  @IsNotEmpty()
  briefTitle!: string;

  @IsOptional()
  @IsString()
  officialTitle?: string | null;

  @IsString()
  @IsNotEmpty()
  briefSummary!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  conditions?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  interventions?: string[];

  @IsString()
  @IsNotEmpty()
  overallStatus!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  phases?: string[];

  @IsOptional()
  @IsInt()
  minAgeYears?: number | null;

  @IsOptional()
  @IsInt()
  maxAgeYears?: number | null;

  @IsOptional()
  @IsString()
  sex?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TrialLocationDto)
  locations?: TrialLocationDto[];

  @IsOptional()
  @IsString()
  locationSearch?: string;

  @IsOptional()
  @IsString()
  eligibilityCriteria?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  inclusionLines?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  exclusionLines?: string[];

  @IsString()
  @IsNotEmpty()
  sourceUrl!: string;
}

export class IngestTrialsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TrialInputDto)
  trials!: TrialInputDto[];
}
