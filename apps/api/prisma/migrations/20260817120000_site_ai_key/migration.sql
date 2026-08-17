-- AlterTable
ALTER TABLE `Site` ADD COLUMN `aiProvider` VARCHAR(191) NOT NULL DEFAULT 'openai';
ALTER TABLE `Site` ADD COLUMN `aiApiKeyCiphertext` TEXT NULL;

-- AlterTable
ALTER TABLE `CrawlRun` ADD COLUMN `geoLlmUsed` BOOLEAN NOT NULL DEFAULT false;
