CREATE TABLE `search_actions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_id` integer NOT NULL,
	`action` text NOT NULL,
	`resource_id` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `search_events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `search_actions_event_idx` ON `search_actions` (`event_id`);--> statement-breakpoint
CREATE TABLE `search_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`day` text NOT NULL,
	`query` text,
	`county` text,
	`needs` text NOT NULL,
	`result_count` integer NOT NULL,
	`matched_count` integer NOT NULL,
	`repeat_in_visit` integer DEFAULT false NOT NULL,
	`source` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `search_events_day_idx` ON `search_events` (`day`);--> statement-breakpoint
CREATE INDEX `search_events_county_idx` ON `search_events` (`county`);