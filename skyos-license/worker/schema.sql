-- SkyOS 30-Day Pro Trial & Lifetime License D1 Schema
CREATE TABLE IF NOT EXISTS devices (
  device_id    TEXT PRIMARY KEY,
  tier         TEXT NOT NULL DEFAULT 'trial', -- 'trial' | 'pro' | 'revoked'
  trial_start  INTEGER NOT NULL,
  license_key  TEXT,
  activated_at INTEGER,
  last_seen    INTEGER NOT NULL,
  fw_version   TEXT
);

CREATE TABLE IF NOT EXISTS license_keys (
  license_key  TEXT PRIMARY KEY,
  tier         TEXT NOT NULL DEFAULT 'pro',
  bound_device TEXT,
  created_at   INTEGER NOT NULL,
  redeemed_at  INTEGER
);

-- Whitelist owner's AW1000 Ultra (c8:99:b2:fe:8e:95 + 359667091070089) as permanent Pro
INSERT OR IGNORE INTO devices (device_id, tier, trial_start, license_key, activated_at, last_seen, fw_version)
VALUES (
  'd49cf8e9845e35af52c96671c68efadb4efbad38707642a3faff774f27a91b86',
  'pro',
  strftime('%s', 'now'),
  'SKYWALKER-OWNER-PRO',
  strftime('%s', 'now'),
  strftime('%s', 'now'),
  'v1.0.17-universal'
);

-- Sample test key for activation testing
INSERT OR IGNORE INTO license_keys (license_key, tier, created_at)
VALUES ('SKYOS-TEST-PRO-2026', 'pro', strftime('%s', 'now'));
