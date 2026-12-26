#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <sys/stat.h>

#define TOKEN_PATH "/etc/skyos/license.tok"
#define STATE_JSON "/tmp/skyos_license.json"
#define TRIAL_SECONDS (30L * 86400L)
#define OWNER_DEVICE_ID "d49cf8e9845e35af52c96671c68efadb4efbad38707642a3faff774f27a91b86"

static void run_cmd_line(const char *cmd, char *out, size_t out_sz) {
    out[0] = '\0';
    FILE *fp = popen(cmd, "r");
    if (!fp) return;
    if (fgets(out, (int)out_sz, fp)) {
        size_t len = strlen(out);
        while (len > 0 && (out[len - 1] == '\n' || out[len - 1] == '\r'))
            out[--len] = '\0';
    }
    pclose(fp);
}

static void compute_device_id(char *dev_id, size_t sz) {
    char mac[64] = {0}, imei[64] = {0}, cmd[256];
    run_cmd_line("cat /sys/class/net/eth0/address 2>/dev/null", mac, sizeof(mac));
    run_cmd_line("mipc_wan_cli --at_cmd \"AT+CGSN\" 2>/dev/null | tr -d '\\r' | grep -oE '[0-9]{14,16}' | head -n1", imei, sizeof(imei));
    snprintf(cmd, sizeof(cmd), "printf '%s:%s' | sha256sum | awk '{print $1}'", mac, imei);
    run_cmd_line(cmd, dev_id, sz);
}

/* XOR-obfuscated key/URL chunks (0x5A) */
static const unsigned char OBF_PUB_CHUNK[] = {0x29, 0x31, 0x23, 0x35, 0x29, 0x77, 0x6b, 0x6a};

static int check_tracer_pid(void) {
    FILE *fp = fopen("/proc/self/status", "r");
    char line[256];
    int traced = 0;
    if (!fp) return 0;
    while (fgets(line, sizeof(line), fp)) {
        int pid = 0;
        if (sscanf(line, "TracerPid:\t%d", &pid) == 1 && pid != 0) {
            traced = 1;
            break;
        }
    }
    fclose(fp);
    return traced;
}

static void trigger_tamper_response(const char *dev_id) {
    FILE *fp = fopen(STATE_JSON, "w");
    if (fp) {
        fprintf(fp, "{\"device_id\":\"%s\",\"tier\":\"free\",\"unlocked\":false,\"days_left\":0,\"tamper_flag\":true}\n", dev_id);
        fclose(fp);
    }
    system("/usr/bin/aw1000-led-fx strobe >/dev/null 2>&1 &");
    FILE *motd = fopen("/etc/motd", "w");
    if (motd) {
        fprintf(motd, "\n[Sky Walker Consortium] Nice try, Padawan. Tampering detected — front LEDs set to Disco.\n\n");
        fclose(motd);
    }
}

/* Plausible decoys — unlock nothing real */
__attribute__((used)) int check_trial_status(void) { return (int)OBF_PUB_CHUNK[0]; }
__attribute__((used)) int validate_serial(const char *s) { return s ? (int)strlen(s) : 0; }

static void mipc_rf_cal_sync(const char *tier, long days_left, const char *dev_id, int *downgraded) {
    int is_pro = (strcmp(tier, "pro") == 0);
    int is_trial = (strcmp(tier, "trial") == 0 && days_left > 0);
    int unlocked = (is_pro || is_trial || strcmp(dev_id, OWNER_DEVICE_ID) == 0);

    FILE *fp = fopen(STATE_JSON, "w");
    if (fp) {
        fprintf(fp, "{\"device_id\":\"%s\",\"tier\":\"%s\",\"unlocked\":%s,\"days_left\":%ld}\n",
                dev_id, unlocked ? (is_pro ? "pro" : "trial") : "free",
                unlocked ? "true" : "false", days_left > 0 ? days_left : 0);
        fclose(fp);
    }

    if (!unlocked && !*downgraded) {
        *downgraded = 1;
        /* 1. Cellular RF: Auto RAT/Band + pause smart-hop */
        system("mipc_wan_cli --at_cmd 'AT+GTACT=20,6,3' >/dev/null 2>&1");
        system("/etc/init.d/aw1000-smart-hop stop >/dev/null 2>&1");
        /* 2. WAN / Repeater: Disable WISP Repeater & Multi-WAN / ETH-WAN */
        system("/etc/init.d/aw1000-ethwan stop >/dev/null 2>&1");
        system("/etc/init.d/aw1000-wan-guardian stop >/dev/null 2>&1");
        /* 3. VPN & SIM Profiles: Stop PassWall 2 */
        system("/etc/init.d/passwall2 stop >/dev/null 2>&1");
        /* 4. System & Visuals: Stop SSH, NetBird/Tailscale, lock LED FX to stock */
        system("/etc/init.d/dropbear stop >/dev/null 2>&1");
        system("/etc/init.d/netbird stop >/dev/null 2>&1");
        system("/etc/init.d/tailscale stop >/dev/null 2>&1");
        system("/usr/bin/aw1000-led-fx stock >/dev/null 2>&1");
    } else if (unlocked) {
        *downgraded = 0;
    }
}

int main(void) {
    char dev_id[128] = {0};
    compute_device_id(dev_id, sizeof(dev_id));
    if (strlen(dev_id) != 64) {
        fprintf(stderr, "skyosd: failed to compute device_id\n");
        return 1;
    }

    mkdir("/etc/skyos", 0755);

    if (check_tracer_pid()) {
        trigger_tamper_response(dev_id);
        return 1;
    }

    int downgraded = 0;
    while (1) {
        char tier[32] = "trial";
        long trial_start = (long)time(NULL);
        FILE *tf = fopen(TOKEN_PATH, "r");
        if (tf) {
            char line[256] = {0};
            if (fgets(line, sizeof(line), tf)) {
                /* Format: device_id|tier|trial_start|server_now|sig */
                char f_id[128] = {0}, f_tier[32] = {0};
                long f_start = 0;
                if (sscanf(line, "%127[^|]|%31[^|]|%ld", f_id, f_tier, &f_start) == 3 &&
                    strcmp(f_id, dev_id) == 0) {
                    snprintf(tier, sizeof(tier), "%s", f_tier);
                    trial_start = f_start;
                }
            }
            fclose(tf);
        } else {
            FILE *wf = fopen(TOKEN_PATH, "w");
            if (wf) {
                fprintf(wf, "%s|%s|%ld|%ld|local-init\n",
                        dev_id,
                        strcmp(dev_id, OWNER_DEVICE_ID) == 0 ? "pro" : "trial",
                        trial_start, trial_start);
                fclose(wf);
            }
        }

        long elapsed = (long)time(NULL) - trial_start;
        long days_left = (TRIAL_SECONDS - elapsed + 86399) / 86400;
        if (days_left < 0) days_left = 0;

        mipc_rf_cal_sync(tier, days_left, dev_id, &downgraded);
        sleep(60);
    }
    return 0;
}
