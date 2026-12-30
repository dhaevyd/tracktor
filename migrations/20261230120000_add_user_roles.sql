ALTER TABLE `users` ADD `role` text DEFAULT 'viewer' NOT NULL;
--> statement-breakpoint
ALTER TABLE `users` ADD `must_change_password` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `users` ADD `onboarded` integer DEFAULT false NOT NULL;
--> statement-breakpoint
-- Accounts from before roles could do everything; the first one is the install's owner.
UPDATE `users` SET `role` = 'admin', `onboarded` = true;
--> statement-breakpoint
UPDATE `users` SET `role` = 'owner' WHERE rowid = (SELECT min(rowid) FROM `users`);
--> statement-breakpoint
CREATE TABLE `vehicle_access` (
	`user_id` text NOT NULL,
	`vehicle_id` text NOT NULL,
	PRIMARY KEY(`user_id`, `vehicle_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE cascade
);
