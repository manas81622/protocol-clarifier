import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const SEARCH_MODES = [
  'lexical',
  'vector',
  'hybrid',
  'hybrid_rerank',
] as const;

export type SearchMode = (typeof SEARCH_MODES)[number];

export const CONSTRAINT_MODES = ['audit_only', 'boost', 'filter'] as const;
export type ConstraintMode = (typeof CONSTRAINT_MODES)[number];

export class SearchFiltersDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  phase?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(120)
  age?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(120)
  minAge?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(120)
  maxAge?: number;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  sex?: string;
}

export class PatientProfileDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(120)
  age?: number;

  @IsOptional()
  @IsIn(['MALE', 'FEMALE', 'ALL'])
  sex?: 'MALE' | 'FEMALE' | 'ALL';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  ecog?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(2)
  @Max(25)
  hba1c?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(200)
  egfr?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(50000)
  anc?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(2000000)
  platelets?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(2)
  @Max(25)
  hemoglobin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(5)
  @Max(90)
  lvef?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  conditions?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  biomarkers?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  priorTherapies?: string[];
}

export class SearchRequestDto {
  @IsString()
  @IsNotEmpty()
  query!: string;

  @IsIn(SEARCH_MODES)
  mode!: SearchMode;

  @IsOptional()
  @ValidateNested()
  @Type(() => SearchFiltersDto)
  filters?: SearchFiltersDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => PatientProfileDto)
  patientProfile?: PatientProfileDto;

  @IsOptional()
  @IsIn(CONSTRAINT_MODES)
  constraintMode?: ConstraintMode = 'audit_only';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  topK?: number = 10;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(200)
  candidateK?: number = 25;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  rrfK?: number = 60;

  @IsOptional()
  @IsBoolean()
  includeEligibilityHighlights?: boolean = false;
}
