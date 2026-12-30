UPDATE `tyres`
SET
  `condition` = CASE
    WHEN `tread_depth_mm` < 1.6 THEN 'unsafe'
    WHEN `tread_depth_mm` < 2.0 AND `condition` IN ('good', 'monitor') THEN 'replace_soon'
    WHEN `tread_depth_mm` < 3.0 AND `condition` = 'good' THEN 'monitor'
    ELSE `condition`
  END,
  `updated_at` = CURRENT_TIMESTAMP
WHERE `tread_depth_mm` IS NOT NULL
  AND (
    (`tread_depth_mm` < 1.6 AND `condition` <> 'unsafe')
    OR (`tread_depth_mm` >= 1.6 AND `tread_depth_mm` < 2.0 AND `condition` IN ('good', 'monitor'))
    OR (`tread_depth_mm` >= 2.0 AND `tread_depth_mm` < 3.0 AND `condition` = 'good')
  );
