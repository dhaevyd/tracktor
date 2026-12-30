ALTER TABLE `road_tax_records` ADD `is_completed` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `nct_records` ADD `renewal_status` text DEFAULT 'active' NOT NULL;
