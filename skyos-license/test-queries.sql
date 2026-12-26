-- 1. Simulate Day-31 Expiry for a test device_id (sets trial_start to 31 days ago)
UPDATE devices
SET tier = 'trial',
    trial_start = strftime('%s', 'now') - (31 * 86400),
    license_key = NULL,
    activated_at = NULL
WHERE device_id = '<TEST_DEVICE_ID>';

-- 2. Re-whitelist owner's AW1000 Ultra as permanent Pro
INSERT OR REPLACE INTO devices (device_id, tier, trial_start, license_key, activated_at, last_seen, fw_version)
VALUES (
  'd49cf8e9845e35af52c96671c68efadb4efbad38707642a3faff774f27a91b86',
  'pro',
  strftime('%s', 'now'),
  'SKYWALKER-OWNER-PRO',
  strftime('%s', 'now'),
  strftime('%s', 'now'),
  'v1.0.17-universal'
);

-- 3. Insert a fresh test activation key
INSERT OR REPLACE INTO license_keys (license_key, tier, bound_device, created_at, redeemed_at)
VALUES ('SKYOS-TEST-PRO-2026', 'pro', NULL, strftime('%s', 'now'), NULL);
