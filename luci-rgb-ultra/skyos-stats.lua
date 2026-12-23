#!/usr/bin/lua
-- SkyOS TrueNAS-Style Overview Live Telemetry Endpoint
-- Returns all 6 dashboard cards' real-time JSON in a single fast call.

local jsonc = require("luci.jsonc")
local ubus_mod = require("ubus")

local function read_file(path)
    local f = io.open(path, "r")
    if not f then return "" end
    local c = f:read("*a") or ""
    f:close()
    return c
end

local function exec_cmd(cmd)
    local p = io.popen(cmd)
    if not p then return "" end
    local c = p:read("*a") or ""
    p:close()
    return c
end

-- 1. CPU /proc/stat
local stat_line = read_file("/proc/stat"):match("([^\n]+)") or ""
local cpu_total, cpu_idle = 0, 0
local idx = 0
for n in stat_line:gmatch("%d+") do
    local v = tonumber(n) or 0
    idx = idx + 1
    cpu_total = cpu_total + v
    if idx == 4 or idx == 5 then cpu_idle = cpu_idle + v end
end

-- Load avg
local load_raw = read_file("/proc/loadavg")
local l1, l5, l15 = load_raw:match("([%d%.]+)%s+([%d%.]+)%s+([%d%.]+)")
local load_str = (l1 and (l1 .. " / " .. l5 .. " / " .. l15)) or "0.00 / 0.00 / 0.00"

-- SoC Temp
local soc_raw = tonumber((read_file("/sys/class/thermal/thermal_zone0/temp") or ""):match("%d+")) or 0
local soc_temp = soc_raw > 1000 and string.format("%.1f", soc_raw / 1000) or tostring(soc_raw)

-- 2. Memory /proc/meminfo (MiB)
local meminfo = read_file("/proc/meminfo")
local function mem_kb(k) return tonumber(meminfo:match(k .. ":%s+(%d+)")) or 0 end
local m_total = mem_kb("MemTotal") / 1024
local m_free  = mem_kb("MemFree") / 1024
local m_buf   = mem_kb("Buffers") / 1024
local m_cache = mem_kb("Cached") / 1024
local m_used  = m_total - m_free - m_buf - m_cache
if m_used < 0 then m_used = 0 end

-- 3. Storage df -m
local storage = {}
local df_out = exec_cmd("/bin/df -m 2>/dev/null")
for line in df_out:gmatch("[^\n]+") do
    local fs, sz, used, avail, pct, mnt = line:match("^(%S+)%s+(%d+)%s+(%d+)%s+(%d+)%s+(%d+)%%%s+(%S+)")
    if mnt then
        if mnt == "/overlay" or mnt == "/tmp" or mnt == "/data" or fs:match("^/dev/sd") or mnt:match("^/mnt/sd") then
            local label = mnt
            if mnt == "/overlay" then label = "/overlay (Flash)"
            elseif mnt == "/tmp" then label = "/tmp (RAM)"
            elseif mnt == "/data" then label = "/data (eMMC)"
            else label = "USB: " .. mnt end
            table.insert(storage, {
                mount = mnt, label = label,
                size_mb = tonumber(sz) or 0,
                used_mb = tonumber(used) or 0,
                pct = tonumber(pct) or 0
            })
        end
    end
end

-- 4. Cellular 3ginfo (with 10s /tmp cache so rapid polling stays instant)
local ginfo_raw = ""
local cache_path = "/tmp/skyos-3ginfo.cache"
local cache_age = tonumber(exec_cmd("[ -f " .. cache_path .. " ] && echo $(( $(date +%s) - $(date -r " .. cache_path .. " +%s) )) || echo 999")) or 999
if cache_age < 10 then
    ginfo_raw = read_file(cache_path)
else
    ginfo_raw = exec_cmd("sh /usr/share/3ginfo-lite/3ginfo.sh 2>/dev/null")
    if ginfo_raw and #ginfo_raw > 40 then
        local cf = io.open(cache_path, "w")
        if cf then cf:write(ginfo_raw); cf:close() end
    end
end
local ginfo = jsonc.parse(ginfo_raw) or {}

-- 5. Active WAN / Cellular interface & /proc/net/dev
local ip_out = exec_cmd("/sbin/ip -4 -o addr show 2>/dev/null")
local candidates = { "ccmni1", "ccmni2", "wwan0", "eth0", "usb0" }
local active_iface = "ccmni1"
for _, c in ipairs(candidates) do
    if ip_out:match("%s" .. c .. "%s") then
        active_iface = c
        break
    end
end
local net_raw = read_file("/proc/net/dev")
local rx_bytes, tx_bytes = 0, 0
for line in net_raw:gmatch("[^\n]+") do
    local name, rest = line:match("^%s*([^:]+):%s*(.+)$")
    if name == active_iface then
        local vals = {}
        for v in rest:gmatch("%d+") do table.insert(vals, tonumber(v) or 0) end
        rx_bytes = vals[1] or 0
        tx_bytes = vals[9] or 0
        break
    end
end

-- 6. Clients: /tmp/dhcp.leases + iwinfo
local leases = {}
for line in read_file("/tmp/dhcp.leases"):gmatch("[^\n]+") do
    local _, mac, ip, host = line:match("^(%d+)%s+(%S+)%s+(%S+)%s+(%S+)")
    if mac then
        leases[mac:lower()] = { ip = ip, host = (host == "*" and "" or host) }
    end
end

local clients = {}
local seen = {}
local iw_out = exec_cmd("/usr/bin/iwinfo ra0 assoclist 2>/dev/null; echo ''; /usr/bin/iwinfo rai0 assoclist 2>/dev/null")
for line in iw_out:gmatch("[^\n]+") do
    local mac, sig = line:match("^([0-9A-Fa-f:]+)%s+(-?%d+)%s*dBm")
    if mac then
        local lm = mac:lower()
        local l = leases[lm] or {}
        seen[lm] = true
        table.insert(clients, {
            mac = lm,
            name = (l.host and l.host ~= "" and l.host) or l.ip or mac,
            ip = l.ip or "",
            sig = sig .. " dBm"
        })
    end
end
for mac, l in pairs(leases) do
    if not seen[mac] then
        table.insert(clients, {
            mac = mac,
            name = (l.host and l.host ~= "" and l.host) or l.ip or mac,
            ip = l.ip or "",
            sig = "Connected"
        })
    end
end

-- 6b. Physical port status (only mark up if carrier==1 and speed is a valid positive link speed)
local function port_up(iface)
    local carrier = (read_file("/sys/class/net/" .. iface .. "/carrier") or ""):match("%d+")
    local speed = tonumber((read_file("/sys/class/net/" .. iface .. "/speed") or ""):match("%-?%d+")) or 0
    return (carrier == "1" and speed > 0), speed
end
local usb_up = exec_cmd("ls /dev/sd* 2>/dev/null"):match("/dev/sd") ~= nil
local wan_up, wan_spd = port_up("wan")
local lan1_up, lan1_spd = port_up("lan1")
local lan2_up, lan2_spd = port_up("lan2")
local lan3_up, lan3_spd = port_up("lan3")
local lan4_up, lan4_spd = port_up("lan4")
local ports = {
    { label = "2.5G", up = wan_up, speed = wan_spd },
    { label = "LAN1", up = lan1_up, speed = lan1_spd },
    { label = "LAN2", up = lan2_up, speed = lan2_spd },
    { label = "LAN3", up = lan3_up, speed = lan3_spd },
    { label = "LAN4", up = lan4_up, speed = lan4_spd },
    { label = "USB3", up = usb_up, speed = 0 }
}

-- 7. ubus system + aw1000 status
local conn = ubus_mod.connect()
local board, sysinfo, aw_status, rf_auto = {}, {}, {}, {}
if conn then
    board = conn:call("system", "board", {}) or {}
    sysinfo = conn:call("system", "info", {}) or {}
    aw_status = conn:call("aw1000", "status", {}) or {}
    rf_auto = conn:call("aw1000", "rf_autopilot_get", {}) or {}
    conn:close()
end

local function compute_signal_pct(rsrp_raw, sinr_raw, fallback)
    local r = tonumber(tostring(rsrp_raw or ""):match("(-?%d+%.?%d*)"))
    if not r then return fallback or "--" end
    local rn = (r + 125.0) / 50.0
    if rn < 0 then rn = 0 elseif rn > 1 then rn = 1 end
    local s = tonumber(tostring(sinr_raw or ""):match("(-?%d+%.?%d*)"))
    local score = rn
    if s then
        local sn = (s + 5.0) / 30.0
        if sn < 0 then sn = 0 elseif sn > 1 then sn = 1 end
        score = rn * 0.60 + sn * 0.40
    end
    local pct = math.floor(10 + score * 90 + 0.5)
    if pct < 10 then pct = 10 elseif pct > 100 then pct = 100 end
    return tostring(pct)
end

local unified_signal = compute_signal_pct(ginfo.rsrp, ginfo.sinr, ginfo.signal)

local payload = {
    hostname = board.hostname or "AW1000_5G_ULTRA",
    kernel = board.kernel or "4.19.190",
    uptime = sysinfo.uptime or 0,
    cpu = { total = cpu_total, idle = cpu_idle, load = load_str, soc_temp = soc_temp },
    memory = {
        total_mb = math.floor(m_total + 0.5),
        used_mb = math.floor(m_used + 0.5),
        cache_mb = math.floor(m_cache + 0.5),
        buf_mb = math.floor(m_buf + 0.5),
        free_mb = math.floor(m_free + 0.5)
    },
    storage = storage,
    cellular = {
        modem = ginfo.modem or "Fibocom FG360",
        signal = unified_signal,
        rsrp = ginfo.rsrp or "--",
        rsrq = ginfo.rsrq or "--",
        sinr = ginfo.sinr or "--",
        pci = ginfo.pci or "--",
        earfcn = ginfo.earfcn or "--",
        pband = ginfo.pband or "",
        s1band = (ginfo.s1band and ginfo.s1band ~= "-" and ginfo.s1band) or "",
        mode = ginfo.mode or "LTE / 5G",
        operator = (ginfo.operator_name == "ye" and "Yes 5G") or ginfo.operator_name or "5G / LTE",
        mtemp = ((ginfo.mtemp or ""):gsub("&deg;", "°"):gsub("%s+", " "))
    },
    net = { iface = active_iface, rx_bytes = rx_bytes, tx_bytes = tx_bytes },
    ports = ports,
    clients = clients,
    services = {
        netbird = aw_status.wt0_ip or "offline",
        tailscale = aw_status.tailscale_ip or "offline",
        rf_autopilot = (rf_auto.enabled == true or rf_auto.enabled == 1 or rf_auto.enabled == "1") and true or false
    }
}

print("Content-Type: application/json")
print("Cache-Control: no-store")
print("")
print(jsonc.stringify(payload))
