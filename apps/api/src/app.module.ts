import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { MlModule } from './ml/ml.module';
import { TrialsModule } from './trials/trials.module';
import { SearchModule } from './search/search.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    DatabaseModule,
    MlModule,
    TrialsModule,
    SearchModule,
    HealthModule,
  ],
})
export class AppModule {}
