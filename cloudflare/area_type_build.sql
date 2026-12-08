-- KAN-529. Rebuilds `area_type`: for each area, each place type it holds, how many
-- served places carry that type, and the member nearest the area's centre (the
-- representative the areas route measures `span` between).
--
-- The served set is the one nearby serves: Overture not retired and not hidden by
-- `poi_source_correction`, curated rows that are active (primary type and any extra
-- `poi_type` attribute), and MULTIBANCO. Re-run after an emit run of the area job
-- and after curated places change type or area: `d1 execute --remote --file`.
-- The distance is a rough planar one (longitude scaled by cos 39 deg, Portugal):
-- it only picks which member is nearest the centre.
-- KAN-578: a place that carries the Historic second type (`heritage_landmark`) is not counted under
-- `historical_landmark` here: the Landmarks chip is the rest, the Historic chip is those.
DELETE FROM area_type;
INSERT INTO area_type (area_id, poi_type, members, lat, lng)
SELECT area_id, poi_type, members, lat, lng FROM (
  SELECT m.area_id, m.poi_type, m.lat, m.lng,
         COUNT(*) OVER (PARTITION BY m.area_id, m.poi_type) AS members,
         ROW_NUMBER() OVER (
           PARTITION BY m.area_id, m.poi_type
           ORDER BY (m.lat - a.lat) * (m.lat - a.lat)
                  + (m.lng - a.lng) * (m.lng - a.lng) * 0.6
         ) AS rn
  FROM (
    SELECT p.area_id, t.poi_type, p.lat, p.lng
      FROM overture_poi p
      JOIN overture_poi_type t ON t.overture_id = p.overture_id
      LEFT JOIN poi_source_correction c ON c.source = 'overture' AND c.source_id = p.overture_id
     WHERE p.area_id IS NOT NULL AND p.retired_in_release IS NULL
       AND (c.visible IS NULL OR c.visible <> 0)
       AND NOT (t.poi_type = 'historical_landmark' AND EXISTS (SELECT 1 FROM overture_poi_type h WHERE h.overture_id = p.overture_id AND h.poi_type = 'heritage_landmark'))
    UNION ALL
    SELECT area_id, primary_poi_type, lat, lng
      FROM curated_poi
     WHERE status = 'active' AND area_id IS NOT NULL AND poi_id NOT LIKE 'multibanco:%'
       AND NOT (primary_poi_type = 'historical_landmark' AND EXISTS (SELECT 1 FROM curated_poi_attribute h WHERE h.poi_id = curated_poi.poi_id AND h.dimension = 'poi_type' AND h.value = 'heritage_landmark'))
    UNION ALL
    SELECT p.area_id, x.value, p.lat, p.lng
      FROM curated_poi p
      JOIN curated_poi_attribute x ON x.poi_id = p.poi_id AND x.dimension = 'poi_type'
     WHERE p.status = 'active' AND p.area_id IS NOT NULL AND p.poi_id NOT LIKE 'multibanco:%'
       AND x.value <> p.primary_poi_type
       AND NOT (x.value = 'historical_landmark' AND EXISTS (SELECT 1 FROM curated_poi_attribute h WHERE h.poi_id = p.poi_id AND h.dimension = 'poi_type' AND h.value = 'heritage_landmark'))
    UNION ALL
    SELECT area_id, primary_poi_type, lat, lng
      FROM multibanco_poi
     WHERE area_id IS NOT NULL
  ) m
  JOIN area a ON a.area_id = m.area_id
)
WHERE rn = 1;
