import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { PrismaService } from './prisma.service';
import { rootEnvPaths } from './load-root-env';
import { AuthModule } from './auth/auth.module';
import { SitesModule } from './sites/sites.module';
import { CrawlsModule } from './crawls/crawls.module';
import { PagesModule } from './pages/pages.module';
import { IssuesModule } from './issues/issues.module';
import { OrgModule } from './org/org.module';
import { HealthController } from './health.controller';

const webDist = join(__dirname, '..', '..', 'web', 'dist');

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: rootEnvPaths() }),
    ...(existsSync(webDist)
      ? [
          ServeStaticModule.forRoot({
            rootPath: webDist,
            exclude: ['/api/{*splat}'],
          }),
        ]
      : []),
    AuthModule,
    SitesModule,
    CrawlsModule,
    PagesModule,
    IssuesModule,
    OrgModule,
  ],
  controllers: [HealthController],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
