MERGE INTO matches (match_uuid, map_name, duration_seconds, patch_version, played_at)
KEY (match_uuid)
VALUES
  ('aoe2-rm-1v1-001', 'Arabia', 1845, '141935', TIMESTAMP WITH TIME ZONE '2026-12-19 18:10:00Z'),
  ('aoe2-tg-4v4-002', 'Arena', 2510, '141935', TIMESTAMP WITH TIME ZONE '2026-12-20 12:40:00Z'),
  ('aoe2-rm-1v1-003', 'Arabia', 1420, '141935', TIMESTAMP WITH TIME ZONE '2026-12-20 15:05:00Z'),
  ('aoe2-ew-1v1-004', 'Nomad', 2190, '141935', TIMESTAMP WITH TIME ZONE '2026-12-20 16:50:00Z');
