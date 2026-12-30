-- 20260727135500 was meant to allow a spare, but had no breakpoints, so only its first line ever ran.
CREATE TABLE `tyres__new` (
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
  `created_by` text,
  CONSTRAINT `tyre_position_valid` CHECK (
    `position` in ('front_left','front_right','rear_left','rear_right','spare','front','rear')
  ),
  CONSTRAINT `tyre_pressure_unit_valid` CHECK (`pressure_unit` in ('psi','bar')),
  CONSTRAINT `tyre_condition_valid` CHECK (`condition` in ('good','monitor','replace_soon','unsafe')),
  CONSTRAINT `tyre_status_valid` CHECK (`status` in ('active','replaced')),
  CONSTRAINT `tyre_fitted_odometer_nonnegative` CHECK (`fitted_odometer` is null or `fitted_odometer` >= 0),
  CONSTRAINT `tyre_tread_depth_positive` CHECK (`tread_depth_mm` is null or `tread_depth_mm` > 0),
  CONSTRAINT `tyre_pressure_value_positive` CHECK (`pressure_value` is null or `pressure_value` > 0),
  CONSTRAINT `tyre_replacement_odometer_nonnegative` CHECK (`replacement_odometer` is null or `replacement_odometer` >= 0),
  CONSTRAINT `tyre_cost_nonnegative` CHECK (`cost` is null or `cost` >= 0),
  FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `tyres__new` (
  `id`,`vehicle_id`,`position`,`manufacturer`,`model`,`size`,`dot_code`,`manufactured_date`,
  `fitted_date`,`fitted_odometer`,`tread_depth_mm`,`pressure_value`,`pressure_unit`,`condition`,
  `status`,`replacement_date`,`replacement_odometer`,`replacement_reason`,`cost`,`notes`,
  `created_at`,`updated_at`,`created_by`
)
SELECT
  `id`,`vehicle_id`,`position`,`manufacturer`,`model`,`size`,`dot_code`,`manufactured_date`,
  `fitted_date`,`fitted_odometer`,`tread_depth_mm`,`pressure_value`,`pressure_unit`,`condition`,
  `status`,`replacement_date`,`replacement_odometer`,`replacement_reason`,`cost`,`notes`,
  `created_at`,`updated_at`,`created_by`
FROM `tyres`;
--> statement-breakpoint
DROP TABLE `tyres`;
--> statement-breakpoint
ALTER TABLE `tyres__new` RENAME TO `tyres`;
--> statement-breakpoint
CREATE UNIQUE INDEX `tyres_vehicle_position_active_unique`
ON `tyres` (`vehicle_id`,`position`)
WHERE `status` = 'active';
