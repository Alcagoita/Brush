-- KAN-568. An emit run can skip named places: ids the owner decided to leave without an area.
ALTER TABLE area_assign_run ADD COLUMN exclude_ids TEXT;
