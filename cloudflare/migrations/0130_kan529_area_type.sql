-- KAN-529. `area_type`: what each area holds, for POST /poi/areas. Small (one row
-- per area and type, ~15k for Portugal). Filled by the statements below, which are
-- the same as `area_type_build.sql`; re-run that file to rebuild.
CREATE TABLE IF NOT EXISTS area_type (
  area_id  TEXT NOT NULL REFERENCES area(area_id),
  poi_type TEXT NOT NULL,
  members  INTEGER NOT NULL,
  lat      REAL NOT NULL,
  lng      REAL NOT NULL,
  PRIMARY KEY (area_id, poi_type)
) WITHOUT ROWID;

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
    UNION ALL
    SELECT area_id, primary_poi_type, lat, lng
      FROM curated_poi
     WHERE status = 'active' AND area_id IS NOT NULL AND poi_id NOT LIKE 'multibanco:%'
    UNION ALL
    SELECT p.area_id, x.value, p.lat, p.lng
      FROM curated_poi p
      JOIN curated_poi_attribute x ON x.poi_id = p.poi_id AND x.dimension = 'poi_type'
     WHERE p.status = 'active' AND p.area_id IS NOT NULL AND p.poi_id NOT LIKE 'multibanco:%'
       AND x.value <> p.primary_poi_type
    UNION ALL
    SELECT area_id, primary_poi_type, lat, lng
      FROM multibanco_poi
     WHERE area_id IS NOT NULL
  ) m
  JOIN area a ON a.area_id = m.area_id
)
WHERE rn = 1;
