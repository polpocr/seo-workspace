import { Module } from '@nestjs/common';
import { IssuesController } from './issues.controller';
import { IssuesService } from './issues.service';
import { AuthModule } from '../auth/auth.module';
import { SitesModule } from '../sites/sites.module';

@Module({
  imports: [AuthModule, SitesModule],
  controllers: [IssuesController],
  providers: [IssuesService],
})
export class IssuesModule {}
