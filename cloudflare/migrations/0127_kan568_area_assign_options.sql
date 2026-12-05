-- KAN-568. A narrow follow-up pass of the area job: a wider nearest-area radius
-- (capped at 1 km in the Worker), limited to some tables and some cells. Null
-- means "as configured": 150 m, all three tables, the whole country.
ALTER TABLE area_assign_run ADD COLUMN nearest_m INTEGER;
ALTER TABLE area_assign_run ADD COLUMN tables TEXT;
