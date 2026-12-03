-- KAN-475 — "get a haircut" searches both kinds of place.
--
-- A haircut task does not say whose hair, and the app does not guess or ask
-- about the person. So the task type `haircut` searches barbershops and
-- hairdressers together; a pill on the task narrows it to `barber` or
-- `hairdresser`, which keep their own relations (KAN-401) unchanged.
--
-- `haircut` is a search type only: no row is ever typed `haircut`. It still
-- gets the self edge every search type has (KAN-398's guard), which matches
-- nothing. barber and hairdresser still have no edge between them.
INSERT OR IGNORE INTO type_relation (search_type, include_type) VALUES
  ('haircut', 'haircut'),
  ('haircut', 'barber'),
  ('haircut', 'barber_shop'),
  ('haircut', 'hairdresser'),
  ('haircut', 'hair_care');
