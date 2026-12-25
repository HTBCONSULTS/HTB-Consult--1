import { getStripeSync, getUncachableStripeClient } from "./stripeClient.js";
import { pool } from "./db.js";
import { fulfilCheckoutSession } from "./lib/checkoutFulfilment.js";
import { logger } from "./lib/logger.js";
import { withTransaction } from "./lib/tx.js";

const PAID_EVENTS = new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded"]);

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        "STRIPE WEBHOOK ERROR: Payload must be a Buffer. " +
        "Ensure webhook route is registered BEFORE app.use(express.json())."
      );
    }
    const sync = await getStripeSync();
    // Verifies the Stripe signature on the raw body and throws if it is invalid.
    await sync.processWebhook(payload, signature);

    // Only reached for a correctly signed event.
    const event = JSON.parse(payload.toString("utf8"));
    if (!PAID_EVENTS.has(event?.type)) return;

    const sessionId: string | undefined = event?.data?.object?.id;
    if (!sessionId) return;

    // Never trust the event body for money: fetch the session from Stripe again.
    const stripe = await getUncachableStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const result = await withTransaction(pool, (client) => fulfilCheckoutSession(client, session));
    logger.info("Stripe webhook fulfilment", { event: event.type, session_id: sessionId, outcome: result.outcome });
    // A thrown error returns 400, so Stripe retries. Mismatches are logged and need a human.
  }
}
