CREATE TABLE `account` (
	`id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
	`accountId` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`providerId` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`userId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`accessToken` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`refreshToken` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`idToken` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`accessTokenExpiresAt` datetime(3),
	`refreshTokenExpiresAt` datetime(3),
	`scope` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`password` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`createdAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`updatedAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3))
);
--> statement-breakpoint
CREATE TABLE `session` (
	`id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
	`expiresAt` datetime(3) NOT NULL,
	`token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`createdAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`updatedAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`ipAddress` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`userAgent` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`userId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	CONSTRAINT `token_unique` UNIQUE INDEX(`token`)
);
--> statement-breakpoint
CREATE TABLE `user` (
	`id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
	`name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`emailVerified` boolean NOT NULL DEFAULT false,
	`image` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`createdAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`updatedAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	CONSTRAINT `email_unique` UNIQUE INDEX(`email`)
);
--> statement-breakpoint
CREATE TABLE `verification` (
	`id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
	`identifier` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`value` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`expiresAt` datetime(3) NOT NULL,
	`createdAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`updatedAt` datetime(3) NOT NULL DEFAULT (utc_timestamp(3))
);
--> statement-breakpoint
CREATE TABLE `member_mfa` (
	`user_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
	`secret` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`enabled` boolean NOT NULL DEFAULT false,
	`last_step` int NOT NULL DEFAULT 0,
	`failed_attempts` int NOT NULL DEFAULT 0,
	`locked_until` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`updated_at` datetime(3) NOT NULL DEFAULT (utc_timestamp(3))
);
--> statement-breakpoint
CREATE TABLE `member_profiles` (
	`user_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
	`provider` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`provider_email` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`legal_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`name_source` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`birth_date` date,
	`sex` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`policy_version` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`attested_at` datetime(3),
	`refused_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`updated_at` datetime(3) NOT NULL DEFAULT (utc_timestamp(3))
);
--> statement-breakpoint
CREATE TABLE `mfa_sessions` (
	`token_hash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
	`user_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`expires_at` datetime(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `resumes` (
	`id` int AUTO_INCREMENT PRIMARY KEY,
	`slug` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`edit_token` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`owner_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
	`editor_emails` json NOT NULL DEFAULT ('[]'),
	`name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
	`age` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT (''),
	`location` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT (''),
	`headline` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT (''),
	`objective` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT (''),
	`looking_for` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT (''),
	`qualities` json NOT NULL DEFAULT ('[]'),
	`likes` json NOT NULL DEFAULT ('[]'),
	`dislikes` json NOT NULL DEFAULT ('[]'),
	`dealbreakers` json NOT NULL DEFAULT ('[]'),
	`love_languages` json NOT NULL DEFAULT ('[]'),
	`experience` json NOT NULL DEFAULT ('[]'),
	`references` json NOT NULL DEFAULT ('[]'),
	`contact` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT (''),
	`accent` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT ('rose'),
	`name_style` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT ('first-initial'),
	`created_at` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	`updated_at` datetime(3) NOT NULL DEFAULT (utc_timestamp(3)),
	CONSTRAINT `slug_unique` UNIQUE INDEX(`slug`)
);
--> statement-breakpoint
CREATE INDEX `account_user_id_idx` ON `account` (`userId`);--> statement-breakpoint
CREATE INDEX `session_user_id_idx` ON `session` (`userId`);--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
CREATE INDEX `mfa_sessions_user_id_idx` ON `mfa_sessions` (`user_id`);--> statement-breakpoint
ALTER TABLE `account` ADD CONSTRAINT `account_userId_user_id_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `session` ADD CONSTRAINT `session_userId_user_id_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE;