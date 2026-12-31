import crypto from "node:crypto";
import type { DB } from "./db.js";

// ---------- Plans ----------

/** Prices are in toman, as shown to teachers. Zarinpal is charged in rial (×10). */
export const PLANS = [
    { id: "1m", months: 1, days: 30, price: 348_000 },
    { id: "3m", months: 3, days: 90, price: 930_000 },
    { id: "6m", months: 6, days: 180, price: 1_700_000 },
] as const;

export type PlanId = (typeof PLANS)[number]["id"];
export const PLAN_IDS = PLANS.map((plan) => plan.id) as [PlanId, ...PlanId[]];

const DAY = 24 * 60 * 60 * 1000;

// ---------- Subscription state ----------

export type Subscription = {
    /** ISO time the account can be changed until. */
    until: string | null;
    active: boolean;
    /** True while the teacher has never paid (free trial). */
    trial: boolean;
};

export function getSubscription(db: DB, userId: number, now = new Date()): Subscription {
    const row = db.prepare("SELECT subscription_until FROM users WHERE id = ?").get(userId) as
        | { subscription_until: string | null }
        | undefined;
    const until = row?.subscription_until ?? null;
    const paid = db.prepare("SELECT 1 FROM payments WHERE user_id = ? AND status = 'paid' LIMIT 1").get(userId);

    return {
        until,
        active: until !== null && new Date(until) > now,
        trial: !paid,
    };
}

export function trialEnd(trialDays: number, now = new Date()) {
    return new Date(now.getTime() + trialDays * DAY).toISOString();
}

export function listPayments(db: DB, userId: number) {
    const rows = db
        .prepare(
            `SELECT id, plan, amount, status, ref_id, card_pan, created_at, paid_at
             FROM payments WHERE user_id = ? AND status = 'paid' ORDER BY id DESC`
        )
        .all(userId) as {
        id: number;
        plan: string;
        amount: number;
        status: string;
        ref_id: string | null;
        card_pan: string | null;
        created_at: string;
        paid_at: string | null;
    }[];

    return rows.map((row) => ({
        id: row.id,
        plan: row.plan,
        price: row.amount / 10,
        refId: row.ref_id,
        cardPan: row.card_pan,
        paidAt: row.paid_at ?? row.created_at,
    }));
}

// ---------- Payments ----------

export function createPayment(db: DB, userId: number, planId: PlanId, locale: string) {
    const plan = PLANS.find((item) => item.id === planId)!;
    const result = db
        .prepare("INSERT INTO payments (user_id, plan, days, amount, locale, status) VALUES (?, ?, ?, ?, ?, 'pending')")
        .run(userId, plan.id, plan.days, plan.price * 10, locale);
    return { id: Number(result.lastInsertRowid), plan, amountRial: plan.price * 10 };
}

export function setPaymentAuthority(db: DB, paymentId: number, authority: string) {
    db.prepare("UPDATE payments SET authority = ? WHERE id = ?").run(authority, paymentId);
}

export function failPayment(db: DB, paymentId: number) {
    db.prepare("UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'").run(paymentId);
}

export function findPayment(db: DB, authority: string) {
    return db
        .prepare("SELECT id, user_id, amount, days, locale, status FROM payments WHERE authority = ?")
        .get(authority) as
        | { id: number; user_id: number; amount: number; days: number; locale: string; status: string }
        | undefined;
}

/**
 * Marks the payment paid and adds its days to the subscription, once.
 * Days are added after the current end date if it is still in the future.
 */
export function completePayment(
    db: DB,
    paymentId: number,
    details: { refId: string; cardPan: string | null },
    now = new Date()
) {
    db.transaction(() => {
        const payment = db.prepare("SELECT user_id, days, status FROM payments WHERE id = ?").get(paymentId) as
            | { user_id: number; days: number; status: string }
            | undefined;
        if (!payment || payment.status === "paid") return;

        db.prepare("UPDATE payments SET status = 'paid', ref_id = ?, card_pan = ?, paid_at = ? WHERE id = ?").run(
            details.refId,
            details.cardPan,
            now.toISOString(),
            paymentId
        );

        const { until } = getSubscription(db, payment.user_id, now);
        const start = until && new Date(until) > now ? new Date(until) : now;
        db.prepare("UPDATE users SET subscription_until = ? WHERE id = ?").run(
            new Date(start.getTime() + payment.days * DAY).toISOString(),
            payment.user_id
        );
    })();
}

const HOUR = 60 * 60 * 1000;

/**
 * Asks Zarinpal again about payments whose result we never heard: the payer
 * closed the page before coming back, or Zarinpal didn't answer in time.
 * Without this someone could pay and get no subscription. Older ones are
 * only asked about when `all` is set; after a day an unpaid one is closed.
 */
export async function recheckPayments(db: DB, gateway: PaymentGateway, { all = true, now = new Date() } = {}) {
    const since = new Date(now.getTime() - (all ? 72 : 1) * HOUR).toISOString();
    // Someone may still be on the payment page
    const until = new Date(now.getTime() - 60 * 1000).toISOString();
    const waiting = db
        .prepare(
            `SELECT id, authority, amount, created_at FROM payments
             WHERE status = 'pending' AND authority IS NOT NULL AND created_at BETWEEN ? AND ?`
        )
        .all(since, until) as { id: number; authority: string; amount: number; created_at: string }[];

    for (const payment of waiting) {
        try {
            const result = await gateway.verify({ amountRial: payment.amount, authority: payment.authority });
            if (result.ok) completePayment(db, payment.id, { refId: result.refId, cardPan: result.cardPan });
            else if (now.getTime() - Date.parse(payment.created_at) > 24 * HOUR) failPayment(db, payment.id);
        } catch (error) {
            // The next round asks again; no use trying the others if Zarinpal is unreachable
            console.error("Zarinpal recheck failed:", error);
            if (!(error instanceof GatewayError)) return;
        }
    }
}

// ---------- Zarinpal ----------

export type PaymentGateway = {
    /** Starts a payment; returns the code Zarinpal gave it and the page to send the payer to. */
    request(input: {
        amountRial: number;
        description: string;
        callbackUrl: string;
        mobile?: string;
    }): Promise<{ authority: string; payUrl: string }>;
    /** Asks Zarinpal whether the payment went through. */
    verify(input: { amountRial: number; authority: string }): Promise<
        { ok: true; refId: string; cardPan: string | null } | { ok: false; code: number | null }
    >;
};

export class GatewayError extends Error {
    constructor(public code: number | null) {
        super(`zarinpal error ${code}`);
    }
}

/**
 * Zarinpal payment gateway, API v4 (https://www.zarinpal.com/docs/paymentGateway/).
 * In sandbox mode no real money moves and any UUID works as the merchant id.
 */
export function createZarinpal({ merchantId, sandbox }: { merchantId: string; sandbox: boolean }): PaymentGateway {
    const host = sandbox ? "https://sandbox.zarinpal.com" : "https://payment.zarinpal.com";

    async function post(path: string, body: object) {
        const response = await fetch(`${host}/pg/v4/payment/${path}`, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ merchant_id: merchantId, ...body }),
            signal: AbortSignal.timeout(20_000),
        });
        const json = (await response.json().catch(() => ({}))) as {
            data?: { code?: number; authority?: string; ref_id?: number | string; card_pan?: string } | unknown[];
            errors?: { code?: number } | unknown[];
        };
        const data = json.data && !Array.isArray(json.data) ? json.data : {};
        const errorCode =
            json.errors && !Array.isArray(json.errors) && typeof json.errors.code === "number" ? json.errors.code : null;
        return { data, code: typeof data.code === "number" ? data.code : errorCode };
    }

    return {
        async request({ amountRial, description, callbackUrl, mobile }) {
            const { data, code } = await post("request.json", {
                amount: amountRial,
                currency: "IRR",
                description,
                callback_url: callbackUrl,
                ...(mobile ? { metadata: { mobile } } : {}),
            });
            if (code !== 100 || !data.authority) throw new GatewayError(code);
            return { authority: data.authority, payUrl: `${host}/pg/StartPay/${data.authority}` };
        },

        async verify({ amountRial, authority }) {
            const { data, code } = await post("verify.json", { amount: amountRial, authority });
            // 100 = paid, 101 = already confirmed before
            if ((code === 100 || code === 101) && data.ref_id !== undefined) {
                return { ok: true, refId: String(data.ref_id), cardPan: data.card_pan ?? null };
            }
            // No clear answer (an error page, say): the payer may well have paid
            if (code === null) throw new GatewayError(null);
            return { ok: false, code };
        },
    };
}

/** Any well-formed UUID is accepted by the sandbox. */
export const SANDBOX_MERCHANT_ID = crypto.randomUUID();
