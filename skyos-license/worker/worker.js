// SkyOS License & Trial Cloudflare Worker
// Endpoints: POST /v1/checkin, POST /v1/activate

async function hmacSign(secret, payload) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

    let body;
    try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }

    const deviceId = (body.device_id || "").trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(deviceId)) return json({ error: "invalid_device_id" }, 400);

    const now = Math.floor(Date.now() / 1000);
    const secret = env.SKYOS_HMAC_SECRET || "dev-secret-change-me";

    if (url.pathname === "/v1/checkin") {
      const fw = String(body.fw_version || "unknown").slice(0, 48);
      let row = await env.DB.prepare("SELECT * FROM devices WHERE device_id = ?").bind(deviceId).first();
      if (!row) {
        await env.DB.prepare(
          "INSERT INTO devices (device_id, tier, trial_start, last_seen, fw_version) VALUES (?, 'trial', ?, ?, ?)"
        ).bind(deviceId, now, now, fw).run();
        row = { device_id: deviceId, tier: "trial", trial_start: now };
      } else {
        await env.DB.prepare("UPDATE devices SET last_seen = ?, fw_version = ? WHERE device_id = ?")
          .bind(now, fw, deviceId).run();
      }
      const payload = `${row.device_id}|${row.tier}|${row.trial_start}|${now}`;
      const sig = await hmacSign(secret, payload);
      return json({ device_id: row.device_id, tier: row.tier, trial_start: row.trial_start, server_now: now, sig });
    }

    if (url.pathname === "/v1/activate") {
      const key = String(body.license_key || "").trim();
      if (!key) return json({ error: "missing_license_key" }, 400);

      const kRow = await env.DB.prepare("SELECT * FROM license_keys WHERE license_key = ?").bind(key).first();
      if (!kRow) return json({ error: "invalid_key" }, 403);
      if (kRow.bound_device && kRow.bound_device !== deviceId) return json({ error: "key_already_used" }, 409);

      await env.DB.prepare("UPDATE license_keys SET bound_device = ?, redeemed_at = ? WHERE license_key = ?")
        .bind(deviceId, now, key).run();
      await env.DB.prepare(
        "INSERT INTO devices (device_id, tier, trial_start, license_key, activated_at, last_seen) VALUES (?, 'pro', ?, ?, ?, ?) " +
        "ON CONFLICT(device_id) DO UPDATE SET tier='pro', license_key=excluded.license_key, activated_at=excluded.activated_at, last_seen=excluded.last_seen"
      ).bind(deviceId, now, key, now, now).run();

      const row = await env.DB.prepare("SELECT * FROM devices WHERE device_id = ?").bind(deviceId).first();
      const payload = `${row.device_id}|pro|${row.trial_start}|${now}`;
      const sig = await hmacSign(secret, payload);
      return json({ device_id: row.device_id, tier: "pro", trial_start: row.trial_start, server_now: now, sig });
    }

    if (url.pathname === "/v1/admin/mint") {
      const auth = req.headers.get("Authorization") || "";
      if (!env.ADMIN_SECRET || auth !== `Bearer ${env.ADMIN_SECRET}`) {
        return json({ error: "unauthorized" }, 401);
      }
      const key = String(body.license_key || "").trim();
      if (!/^SKY-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key)) {
        return json({ error: "invalid_key_format" }, 400);
      }
      const bound = body.bound_device ? String(body.bound_device).trim().toLowerCase() : null;
      await env.DB.prepare(
        "INSERT OR IGNORE INTO license_keys (license_key, tier, bound_device, created_at) VALUES (?, 'pro', ?, ?)"
      ).bind(key, bound, now).run();
      return json({ ok: true, license_key: key, bound_device: bound });
    }

    return json({ error: "not_found" }, 404);
  }
};
