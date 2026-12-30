UPDATE `tyres`
SET `condition` = 'replace_soon', `updated_at` = CURRENT_TIMESTAMP
WHERE `tread_depth_mm` < 1.6 AND `condition` <> 'unsafe';
