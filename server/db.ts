import { logger } from "./lib/logger.js";
import pg from "pg";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

function buildPoolConfig() {
  const dbUrl = process.env.DATABASE_URL!;
  if (process.env.NODE_ENV === "production") {
    // Strip sslmode from the URL so pg-connection-string doesn't trigger its
    // deprecation warning, then supply the SSL config directly on the Pool.
    const url = new URL(dbUrl);
    url.searchParams.delete("sslmode");
    return {
      connectionString: url.toString(),
      ssl: { rejectUnauthorized: false },
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };
  }
  return {
    connectionString: dbUrl,
    ssl: false as false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };
}

export const pool = new Pool(buildPoolConfig());

// Log queries that take longer than 300 ms, so slow spots show up in the logs instead of being guessed at.
const SLOW_MS = Number(process.env.SLOW_QUERY_MS || 300);
const rawQuery = pool.query.bind(pool) as (...a: unknown[]) => unknown;
(pool as unknown as { query: (...a: unknown[]) => unknown }).query = (...args: unknown[]) => {
  const started = Date.now();
  const out = rawQuery(...args);
  if (out && typeof (out as Promise<unknown>).then === "function") {
    (out as Promise<unknown>).then(() => {
      const ms = Date.now() - started;
      if (ms >= SLOW_MS) {
        const text = typeof args[0] === "string" ? args[0] : (args[0] as { text?: string } | undefined)?.text ?? "";
        logger.warn("Database: slow query", { ms, statement: text.replace(/\s+/g, " ").slice(0, 160) });
      }
    }, () => undefined);
  }
  return out;
};

// Auto-apply any missing column migrations on startup
export async function runMigrations() {
  const client = await pool.connect();
  // Each step is independent: a failing step is logged and the rest still run,
  // so one bad statement can no longer silently skip every later migration.
  const step = async (sql: string) => {
    try {
      await client.query(sql);
    } catch (err: any) {
      logger.error("Database: migration step failed", { error: err.message, statement: sql.trim().slice(0, 120) });
    }
  };
  try {
    await step(`
      ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS sender_id     UUID REFERENCES users(id) ON DELETE SET NULL;
      ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS is_deleted    BOOLEAN DEFAULT false;
      ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS edited_at     TIMESTAMPTZ;
      ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS reactions     JSONB DEFAULT '{}';

      ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ DEFAULT now();

      ALTER TABLE chat_conversations ADD COLUMN IF NOT EXISTS last_message_preview TEXT;
    `);

    // Handle the type constraint separately (can't use IF NOT EXISTS on constraints)
    await step(`
      DO $$
      BEGIN
        ALTER TABLE chat_conversations DROP CONSTRAINT IF EXISTS chat_conversations_type_check;
        ALTER TABLE chat_conversations ADD CONSTRAINT chat_conversations_type_check
          CHECK (type IN ('ai','user','group'));
      EXCEPTION WHEN others THEN NULL;
      END $$;
    `);

    await step(`
      CREATE INDEX IF NOT EXISTS idx_chat_msgs_sender ON chat_messages(sender_id);
      CREATE INDEX IF NOT EXISTS idx_users_last_seen   ON users(last_seen_at);
      CREATE INDEX IF NOT EXISTS idx_chat_conv_updated ON chat_conversations(updated_at DESC);
    `);

    // Course locking
    await step(`
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT false;
    `);

    // Course payments
    await step(`
      CREATE TABLE IF NOT EXISTS course_payments (
        id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        course_id              UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        amount                 NUMERIC NOT NULL,
        currency               TEXT NOT NULL DEFAULT 'GBP',
        tx_ref                 TEXT NOT NULL UNIQUE,
        gateway_transaction_id TEXT,
        gateway_amount         NUMERIC,
        gateway_currency       TEXT,
        status                 TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','successful','failed')),
        created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_course_payments_user    ON course_payments(user_id);
      CREATE INDEX IF NOT EXISTS idx_course_payments_course  ON course_payments(course_id);
      CREATE INDEX IF NOT EXISTS idx_course_payments_status  ON course_payments(status);
    `);

    // Migrate: rename Flutterwave-specific columns to gateway-agnostic names
    await step(`
      DO $$ BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'course_payments' AND column_name = 'flw_transaction_id'
        ) THEN
          ALTER TABLE course_payments RENAME COLUMN flw_transaction_id TO gateway_transaction_id;
          ALTER TABLE course_payments RENAME COLUMN flw_amount TO gateway_amount;
          ALTER TABLE course_payments RENAME COLUMN flw_currency TO gateway_currency;
        END IF;
      END $$;
    `);

    // Notification read-tracking
    await step(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS last_notifications_viewed_at TIMESTAMPTZ;
    `);

    // Brute-force / account lockout tracking
    await step(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
    `);

    // Email verification. Everyone who has an account when this first runs is marked verified,
    // exactly once (recorded in legacy_users_verified). After that, every new sign-up must
    // verify their email. Never make this repeat on start-up.
    await step(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
    `);
    await step(`
      DO $$
      BEGIN
        IF to_regclass('public.legacy_users_verified') IS NULL THEN
          UPDATE users SET email_verified = true WHERE email_verified = false;
          CREATE TABLE legacy_users_verified (done_at TIMESTAMPTZ NOT NULL DEFAULT now());
          INSERT INTO legacy_users_verified DEFAULT VALUES;
        END IF;
      END $$;
    `);
    await step(`

      CREATE TABLE IF NOT EXISTS email_verification_tokens (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token      TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);

    // Public cybersecurity interest form submissions, readable only by admins.
    await step(`
      CREATE TABLE IF NOT EXISTS cybersecurity_interest_submissions (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        full_name  TEXT NOT NULL,
        email      TEXT NOT NULL,
        country    TEXT NOT NULL,
        background TEXT NOT NULL,
        goal       TEXT,
        consent    BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_cyber_interest_created ON cybersecurity_interest_submissions(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cyber_interest_email ON cybersecurity_interest_submissions(email);
      -- Same form now serves every programme; existing rows are cybersecurity.
      ALTER TABLE cybersecurity_interest_submissions ADD COLUMN IF NOT EXISTS programme TEXT NOT NULL DEFAULT 'Cybersecurity Bootcamp';
      ALTER TABLE cybersecurity_interest_submissions ADD COLUMN IF NOT EXISTS user_id TEXT;
    `);

  } finally {
    client.release();
  }
}
