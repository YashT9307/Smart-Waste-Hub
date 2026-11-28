USE smart_waste_hub;

-- ---- Environmental-impact based point config ----
-- HIGH impact (15 pts): most harmful to surroundings if not disposed properly
INSERT INTO waste_point_config (category, impact_level, points) VALUES
  ('Plastic',        'high',   15),
  ('E-Waste',        'high',   15),
  ('Hazardous Waste','high',   15),
  ('Medical Waste',  'high',   15)
ON DUPLICATE KEY UPDATE impact_level = VALUES(impact_level), points = VALUES(points);

-- MEDIUM impact (10 pts)
INSERT INTO waste_point_config (category, impact_level, points) VALUES
  ('Metal',        'medium', 10),
  ('Glass',        'medium', 10),
  ('Paper',        'medium', 10),
  ('Dry Waste',    'medium', 10),
  ('Mixed Waste',  'medium', 10)
ON DUPLICATE KEY UPDATE impact_level = VALUES(impact_level), points = VALUES(points);

-- LOW impact (5 pts): biodegradable / compostable
INSERT INTO waste_point_config (category, impact_level, points) VALUES
  ('Organic',  'low', 5),
  ('Wet Waste','low', 5)
ON DUPLICATE KEY UPDATE impact_level = VALUES(impact_level), points = VALUES(points);

-- ---- Demo bins (same coordinates/types as the frontend mock, Nagpur) ----
INSERT INTO bins (id, name, type, distance, fill, status, lat, lng) VALUES
  ('SWB-0001', 'Bin A - Green Park',        'Wet Waste',     '0.3 km', 25, 'Available',    21.1466, 79.0882),
  ('SWB-0002', 'Bin B - Market Road',       'Dry Waste',     '0.6 km', 60, 'Available',    21.1490, 79.0900),
  ('SWB-0003', 'Bin C - Community Center',  'Plastic Waste', '0.8 km', 95, 'Almost Full',  21.1440, 79.0860),
  ('SWB-0004', 'Bin D - Tech Park',         'E-Waste',       '1.1 km', 40, 'Available',    21.1510, 79.0930),
  ('SWB-0005', 'Bin E - Central Avenue',    'Mixed Waste',   '1.3 km', 100,'Full',         21.1420, 79.0845)
ON DUPLICATE KEY UPDATE name = VALUES(name);
