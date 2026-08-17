-- CreateTable
CREATE TABLE `Organization` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `crawlPageCap` INTEGER NOT NULL DEFAULT 500,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Membership` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `role` ENUM('admin', 'editor', 'viewer') NOT NULL,
    `siteIds` JSON NOT NULL,

    UNIQUE INDEX `Membership_organizationId_userId_key`(`organizationId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Invite` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `role` ENUM('admin', 'editor', 'viewer') NOT NULL,
    `siteIds` JSON NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `invitedById` VARCHAR(191) NOT NULL,
    `acceptedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Invite_token_key`(`token`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Site` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `startUrl` VARCHAR(2048) NOT NULL,
    `normalizedHost` VARCHAR(191) NOT NULL,
    `brand` VARCHAR(191) NOT NULL DEFAULT '',
    `language` VARCHAR(191) NOT NULL DEFAULT 'es',
    `market` VARCHAR(191) NOT NULL DEFAULT '',
    `description` TEXT NOT NULL,
    `maxPages` INTEGER NOT NULL DEFAULT 500,
    `respectRobots` BOOLEAN NOT NULL DEFAULT true,
    `includePaths` JSON NOT NULL,
    `excludePaths` JSON NOT NULL,
    `includeSubdomains` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CrawlRun` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `status` ENUM('pending', 'running', 'completed', 'cancelled', 'failed') NOT NULL DEFAULT 'pending',
    `configJson` JSON NOT NULL,
    `scoreFormulaVersion` INTEGER NOT NULL DEFAULT 1,
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `progressDiscovered` INTEGER NOT NULL DEFAULT 0,
    `progressCrawled` INTEGER NOT NULL DEFAULT 0,
    `progressFailed` INTEGER NOT NULL DEFAULT 0,
    `errorMessage` TEXT NULL,
    `projectScore` DOUBLE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CrawledPage` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `crawlRunId` VARCHAR(191) NOT NULL,
    `url` VARCHAR(2048) NOT NULL,
    `finalUrl` VARCHAR(2048) NOT NULL,
    `httpStatus` INTEGER NOT NULL DEFAULT 0,
    `redirectChain` JSON NOT NULL,
    `title` VARCHAR(512) NOT NULL DEFAULT '',
    `metaDescription` VARCHAR(512) NOT NULL DEFAULT '',
    `canonical` VARCHAR(2048) NOT NULL DEFAULT '',
    `metaRobots` VARCHAR(191) NOT NULL DEFAULT '',
    `h1` JSON NOT NULL,
    `h2` JSON NOT NULL,
    `h3` JSON NOT NULL,
    `language` VARCHAR(191) NOT NULL DEFAULT '',
    `inLinks` INTEGER NOT NULL DEFAULT 0,
    `outLinks` JSON NOT NULL,
    `images` JSON NOT NULL,
    `jsonLd` JSON NOT NULL,
    `htmlSize` INTEGER NOT NULL DEFAULT 0,
    `depth` INTEGER NOT NULL DEFAULT 0,
    `discoveredFrom` VARCHAR(2048) NOT NULL DEFAULT '',
    `wordCount` INTEGER NOT NULL DEFAULT 0,
    `textHash` VARCHAR(191) NOT NULL DEFAULT '',
    `visibleText` TEXT NOT NULL,
    `indexable` BOOLEAN NOT NULL DEFAULT true,
    `pageType` ENUM('home', 'listing', 'detail', 'other') NOT NULL DEFAULT 'other',
    `fetchError` TEXT NULL,
    `jsShell` BOOLEAN NOT NULL DEFAULT false,
    `jsonLdValid` BOOLEAN NOT NULL DEFAULT true,
    `schemaTypes` JSON NOT NULL,
    `reachableFromHome` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CrawledPage_crawlRunId_idx`(`crawlRunId`),
    INDEX `CrawledPage_siteId_crawlRunId_idx`(`siteId`, `crawlRunId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PageScore` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `crawlRunId` VARCHAR(191) NOT NULL,
    `crawledPageId` VARCHAR(191) NOT NULL,
    `seo` INTEGER NOT NULL,
    `aiReadiness` INTEGER NOT NULL,
    `richResults` INTEGER NOT NULL,
    `aggregate` INTEGER NOT NULL,
    `breakdown` JSON NOT NULL,
    `formulaVersion` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `PageScore_crawledPageId_key`(`crawledPageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditIssue` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `crawlRunId` VARCHAR(191) NOT NULL,
    `crawledPageId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `severity` ENUM('critical', 'high', 'medium', 'low') NOT NULL,
    `field` VARCHAR(191) NOT NULL,
    `value` TEXT NOT NULL,
    `recommendation` TEXT NOT NULL,
    `example` TEXT NOT NULL,
    `description` TEXT NOT NULL,
    `impact` ENUM('S', 'M', 'L') NOT NULL,
    `effort` ENUM('S', 'M', 'L') NOT NULL,
    `status` ENUM('open', 'in_progress', 'resolved', 'ignored') NOT NULL DEFAULT 'open',
    `url` VARCHAR(2048) NOT NULL,

    INDEX `AuditIssue_crawlRunId_idx`(`crawlRunId`),
    INDEX `AuditIssue_siteId_code_idx`(`siteId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IssueSuppression` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `canonicalUrl` VARCHAR(384) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `IssueSuppression_siteId_code_canonicalUrl_key`(`siteId`, `code`, `canonicalUrl`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `meta` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_organizationId_idx`(`organizationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Membership` ADD CONSTRAINT `Membership_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Membership` ADD CONSTRAINT `Membership_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invite` ADD CONSTRAINT `Invite_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invite` ADD CONSTRAINT `Invite_invitedById_fkey` FOREIGN KEY (`invitedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Site` ADD CONSTRAINT `Site_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CrawlRun` ADD CONSTRAINT `CrawlRun_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CrawlRun` ADD CONSTRAINT `CrawlRun_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `Site`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CrawledPage` ADD CONSTRAINT `CrawledPage_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CrawledPage` ADD CONSTRAINT `CrawledPage_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `Site`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CrawledPage` ADD CONSTRAINT `CrawledPage_crawlRunId_fkey` FOREIGN KEY (`crawlRunId`) REFERENCES `CrawlRun`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PageScore` ADD CONSTRAINT `PageScore_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PageScore` ADD CONSTRAINT `PageScore_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `Site`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PageScore` ADD CONSTRAINT `PageScore_crawlRunId_fkey` FOREIGN KEY (`crawlRunId`) REFERENCES `CrawlRun`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PageScore` ADD CONSTRAINT `PageScore_crawledPageId_fkey` FOREIGN KEY (`crawledPageId`) REFERENCES `CrawledPage`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditIssue` ADD CONSTRAINT `AuditIssue_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditIssue` ADD CONSTRAINT `AuditIssue_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `Site`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditIssue` ADD CONSTRAINT `AuditIssue_crawlRunId_fkey` FOREIGN KEY (`crawlRunId`) REFERENCES `CrawlRun`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditIssue` ADD CONSTRAINT `AuditIssue_crawledPageId_fkey` FOREIGN KEY (`crawledPageId`) REFERENCES `CrawledPage`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IssueSuppression` ADD CONSTRAINT `IssueSuppression_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IssueSuppression` ADD CONSTRAINT `IssueSuppression_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `Site`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

