ALTER TABLE `vehicles` ADD `wheel_layout` text DEFAULT 'car' NOT NULL CHECK (`wheel_layout` in ('car', 'motorcycle'));
--> statement-breakpoint
CREATE TABLE `road_tax_records` (
  `id` text PRIMARY KEY NOT NULL,
  `vehicle_id` text NOT NULL,
  `renewal_date` text NOT NULL,
  `expiry_date` text NOT NULL,
  `amount_paid` real NOT NULL,
  `reference_number` text,
  `payment_method` text,
  `notes` text,
  `attachment_path` text,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL,
  CONSTRAINT `road_tax_amount_paid_nonnegative` CHECK (`amount_paid` >= 0),
  FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `nct_records` (
  `id` text PRIMARY KEY NOT NULL,
  `vehicle_id` text NOT NULL,
  `test_date` text NOT NULL,
  `expiry_date` text NOT NULL,
  `result` text DEFAULT 'not_recorded' NOT NULL,
  `test_centre` text,
  `certificate_number` text,
  `odometer` integer,
  `cost` real,
  `notes` text,
  `attachment_path` text,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL,
  CONSTRAINT `nct_result_valid` CHECK (`result` in ('pass', 'fail', 'conditional', 'not_recorded')),
  CONSTRAINT `nct_odometer_nonnegative` CHECK (`odometer` is null or `odometer` >= 0),
  CONSTRAINT `nct_cost_nonnegative` CHECK (`cost` is null or `cost` >= 0),
  FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tyres` (
  `id` text PRIMARY KEY NOT NULL,
  `vehicle_id` text NOT NULL,
  `position` text NOT NULL,
  `manufacturer` text NOT NULL,
  `model` text,
  `size` text,
  `dot_code` text,
  `manufactured_date` text,
  `fitted_date` text NOT NULL,
  `fitted_odometer` integer,
  `tread_depth_mm` real,
  `pressure_value` real,
  `pressure_unit` text DEFAULT 'psi' NOT NULL,
  `condition` text DEFAULT 'good' NOT NULL,
  `status` text DEFAULT 'active' NOT NULL,
  `replacement_date` text,
  `replacement_odometer` integer,
  `replacement_reason` text,
  `cost` real,
  `notes` text,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL,
  CONSTRAINT `tyre_position_valid` CHECK (`position` in ('front_left', 'front_right', 'rear_left', 'rear_right', 'front', 'rear')),
  CONSTRAINT `tyre_pressure_unit_valid` CHECK (`pressure_unit` in ('psi', 'bar')),
  CONSTRAINT `tyre_condition_valid` CHECK (`condition` in ('good', 'monitor', 'replace_soon', 'unsafe')),
  CONSTRAINT `tyre_status_valid` CHECK (`status` in ('active', 'replaced')),
  CONSTRAINT `tyre_fitted_odometer_nonnegative` CHECK (`fitted_odometer` is null or `fitted_odometer` >= 0),
  CONSTRAINT `tyre_tread_depth_positive` CHECK (`tread_depth_mm` is null or `tread_depth_mm` > 0),
  CONSTRAINT `tyre_pressure_value_positive` CHECK (`pressure_value` is null or `pressure_value` > 0),
  CONSTRAINT `tyre_replacement_odometer_nonnegative` CHECK (`replacement_odometer` is null or `replacement_odometer` >= 0),
  CONSTRAINT `tyre_cost_nonnegative` CHECK (`cost` is null or `cost` >= 0),
  FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tyres_vehicle_position_active_unique` ON `tyres` (`vehicle_id`,`position`) WHERE `status` = 'active';
--> statement-breakpoint
INSERT OR IGNORE INTO `configs` (`key`, `value`, `description`, `created_at`, `updated_at`) VALUES
  ('featureRoadTax', 'true', 'Enable Road Tax tracking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('featureNct', 'true', 'Enable NCT tracking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('featureTyreHealth', 'true', 'Enable tyre health tracking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
