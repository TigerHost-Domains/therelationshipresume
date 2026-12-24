CREATE TABLE `member_mfa` (
	`user_id` varchar(255) PRIMARY KEY,
	`secret` text NOT NULL,
	`enabled` boolean NOT NULL DEFAULT false,
	`last_step` int NOT NULL DEFAULT 0,
	`failed_attempts` int NOT NULL DEFAULT 0,
	`locked_until` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT (now()),
	`updated_at` datetime(3) NOT NULL DEFAULT (now())
);
--> statement-breakpoint
CREATE TABLE `member_profiles` (
	`user_id` varchar(255) PRIMARY KEY,
	`provider` varchar(20) NOT NULL,
	`provider_email` varchar(254),
	`legal_name` varchar(80),
	`name_source` varchar(20),
	`birth_date` date,
	`sex` varchar(20),
	`policy_version` varchar(40),
	`attested_at` datetime(3),
	`refused_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT (now()),
	`updated_at` datetime(3) NOT NULL DEFAULT (now())
);
--> statement-breakpoint
CREATE TABLE `mfa_sessions` (
	`token_hash` varchar(64) PRIMARY KEY,
	`user_id` varchar(255) NOT NULL,
	`expires_at` datetime(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `resumes` (
	`id` int AUTO_INCREMENT PRIMARY KEY,
	`slug` varchar(60) NOT NULL,
	`edit_token` varchar(64) NOT NULL,
	`owner_id` varchar(255),
	`editor_emails` json NOT NULL,
	`name` varchar(80) NOT NULL,
	`age` varchar(10) NOT NULL DEFAULT '',
	`location` varchar(80) NOT NULL DEFAULT '',
	`headline` varchar(120) NOT NULL DEFAULT '',
	`objective` text NOT NULL,
	`looking_for` text NOT NULL,
	`qualities` json NOT NULL,
	`likes` json NOT NULL,
	`dislikes` json NOT NULL,
	`dealbreakers` json NOT NULL,
	`love_languages` json NOT NULL,
	`experience` json NOT NULL,
	`references` json NOT NULL,
	`contact` varchar(160) NOT NULL DEFAULT '',
	`accent` varchar(20) NOT NULL DEFAULT 'rose',
	`name_style` varchar(20) NOT NULL DEFAULT 'first-initial',
	`created_at` datetime(3) NOT NULL DEFAULT (now()),
	`updated_at` datetime(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `slug_unique` UNIQUE INDEX(`slug`)
);
--> statement-breakpoint
CREATE INDEX `mfa_sessions_user_id_idx` ON `mfa_sessions` (`user_id`);