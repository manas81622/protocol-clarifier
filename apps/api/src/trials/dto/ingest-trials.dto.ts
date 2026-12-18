import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

// Bounds below are sized well above the largest values observed in the 1,870-trial
// TREC CT 2021 pool (e.g. 354 conditions, 10.6k-char eligibility text), so real
// ClinicalTrials.gov records are never rejected, while unbounded payloads are.

export class TrialLocationDto {
  @IsString()
  @MaxLength(500)
  facility!: string;

  @IsString()
  @MaxLength(200)
  city!: string;

  @IsString()
  @MaxLength(200)
  state!: string;

  @IsString()
  @MaxLength(200)
  country!: string;
}

export class TrialInputDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  @Matches(/^NCT\d{8}$/, { message: 'nctId must be a ClinicalTrials.gov identifier like NCT01234567' })
  nctId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  briefTitle!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  officialTitle?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  briefSummary!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  conditions?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  interventions?: string[];

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  overallStatus!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  phases?: string[];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(150)
  minAgeYears?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(150)
  maxAgeYears?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  sex?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => TrialLocationDto)
  locations?: TrialLocationDto[];

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  locationSearch?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50000)
  eligibilityCriteria?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(300)
  @IsString({ each: true })
  @MaxLength(10000, { each: true })
  inclusionLines?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(300)
  @IsString({ each: true })
  @MaxLength(10000, { each: true })
  exclusionLines?: string[];

  // Only canonical ClinicalTrials.gov HTTPS links are accepted, so a stored
  // sourceUrl can never become a javascript:/data: or off-site link in the UI.
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @IsUrl(
    { protocols: ['https'], require_protocol: true, host_whitelist: ['clinicaltrials.gov'] },
    { message: 'sourceUrl must be an https://clinicaltrials.gov/ URL' },
  )
  @Matches(/^https:\/\/clinicaltrials\.gov\//, {
    message: 'sourceUrl must start with https://clinicaltrials.gov/',
  })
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
