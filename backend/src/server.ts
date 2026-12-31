import fs from "node:fs";
import { createApp } from "./app.js";
import { SANDBOX_MERCHANT_ID, createZarinpal, recheckPayments } from "./billing.js";
import { normalizePhone } from "./validation.js";
import { createConsoleSms, createFarazSms, type SmsSender } from "./sms.js";
import { openDatabase } from "./db.js";

// Settings from backend/.env, if there is one (see .env.example)
if (fs.existsSync(".env")) process.loadEnvFile(".env");

const port = Number(process.env.PORT ?? 4000);
// On the server, HOST=127.0.0.1 keeps the API reachable only through nginx
const host = process.env.HOST?.trim() || undefined;
const databasePath = process.env.DATABASE_PATH ?? "./data/ostadyar.db";

const merchantId = process.env.ZARINPAL_MERCHANT_ID?.trim() ?? "";
// Test mode unless a real merchant id is set (or ZARINPAL_SANDBOX=true forces it)
const sandbox = process.env.ZARINPAL_SANDBOX === "true" || !merchantId;
const isProduction = process.env.NODE_ENV === "production";

if (sandbox && isProduction) {
    console.warn("Zarinpal is in TEST mode: no real payments. Set ZARINPAL_MERCHANT_ID in .env.");
}

// Who may open the admin panel: mobile numbers, separated by commas
const adminPhones = (process.env.ADMIN_PHONES ?? "")
    .split(",")
    .map((phone) => normalizePhone(phone.trim()))
    .filter((phone): phone is string => phone !== null);

// SMS codes (phone check at sign-up, forgot password): on only with SMS_VERIFICATION=true,
// so it can stay off until the SMS pattern has been approved.
let sms: SmsSender | null = null;
if (process.env.SMS_VERIFICATION === "true") {
    const apiKey = process.env.FARAZSMS_API_KEY?.trim() ?? "";
    if (apiKey) {
        sms = createFarazSms({
            apiKey,
            patternCode: process.env.FARAZSMS_PATTERN_CODE?.trim() ?? "",
            line: process.env.FARAZSMS_LINE?.trim() || "90008361",
        });
    } else if (!isProduction) {
        sms = createConsoleSms();
    } else {
        console.warn("SMS_VERIFICATION is on but FARAZSMS_API_KEY is empty: SMS codes are off.");
    }
}

const db = openDatabase(databasePath);
const gateway = createZarinpal({ merchantId: merchantId || SANDBOX_MERCHANT_ID, sandbox });
const app = createApp(db, {
    trialDays: Number(process.env.TRIAL_DAYS ?? 7),
    appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
    adminPhones,
    gateway,
    sms,
    foreignSignup: process.env.FOREIGN_SIGNUP === "true",
    smsDailyLimit: Number(process.env.SMS_DAILY_LIMIT ?? 300),
});

const onListening = () => {
    console.log(
        `OstadNegar API listening on http://localhost:${port} (database: ${databasePath}, Zarinpal: ${sandbox ? "test mode" : "live"}, SMS codes: ${sms ? "on" : "off"})`
    );
};
const server = host ? app.listen(port, host, onListening) : app.listen(port, onListening);

// Payments without an answer: new ones every 2 minutes, all of them once an hour (and now)
let round = 0;
const recheck = () => void recheckPayments(db, gateway, { all: round++ % 30 === 0 });
recheck();
const recheckTimer = setInterval(recheck, 2 * 60 * 1000);

function shutdown() {
    clearInterval(recheckTimer);
    server.close(() => {
        db.close();
        process.exit(0);
    });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
