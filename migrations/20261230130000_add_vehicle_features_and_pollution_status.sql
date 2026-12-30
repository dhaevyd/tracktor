ALTER TABLE `vehicles` ADD `hidden_features` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `pollution_certificates` ADD `is_completed` integer DEFAULT false NOT NULL;
--> statement-breakpoint
-- An earlier migration stored a spelling the settings form refuses, so settings could not be saved.
UPDATE `configs` SET `value` = 'liter' WHERE `key` = 'unitOfLpg' AND `value` = 'litre';
