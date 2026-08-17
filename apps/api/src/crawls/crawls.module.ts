import { Module } from '@nestjs/common';
import { CrawlsController } from './crawls.controller';
import { CrawlsService } from './crawls.service';
import { CrawlWorker } from './crawl.worker';
import { AuthModule } from '../auth/auth.module';
import { SitesModule } from '../sites/sites.module';

@Module({
  imports: [AuthModule, SitesModule],
  controllers: [CrawlsController],
  providers: [CrawlsService, CrawlWorker],
  exports: [CrawlsService, CrawlWorker],
})
export class CrawlsModule {}
