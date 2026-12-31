/**
 * Versioned database migrations.
 *
 * Each migration has a unique, sortable id and runs once, inside a transaction. The ids that have run
 * are recorded in `schema_migrations`. Never edit a migration that has shipped: add a new one.
 * The older start-up schema in schema.ts is still there and runs first; these build on top of it.
 */
import { templateSeedSql } from "../lib/templates.js";

export interface Migration {
  id: string;
  description: string;
  sql: string;
}

export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export const migrations: Migration[] = [
  {
    id: "001_permissions_and_audit",
    description: "Permissions per role and an audit log of administrator activity",
    sql: `
      CREATE TABLE IF NOT EXISTS permissions (
        key         TEXT PRIMARY KEY,
        description TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS role_permissions (
        role           TEXT NOT NULL,
        permission_key TEXT NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
        PRIMARY KEY (role, permission_key)
      );

      INSERT INTO permissions (key, description) VALUES
        ('courses.manage',     'Create, edit and delete courses'),
        ('courses.publish',    'Publish, unpublish and archive courses'),
        ('cohorts.manage',     'Create and manage training cohorts'),
        ('learners.manage',    'View and manage learner records and enrolments'),
        ('payments.view',      'View payments and invoices'),
        ('payments.refund',    'Issue refunds and credits'),
        ('reports.view',       'View operational and financial reports'),
        ('users.manage',       'Create users, assign roles and suspend accounts'),
        ('audit.view',         'View the audit log'),
        ('content.manage',     'Manage website content, banners, FAQs and templates'),
        ('assessments.mark',   'Mark assessments for assigned courses'),
        ('attendance.manage',  'Record attendance for assigned cohorts')
      ON CONFLICT (key) DO NOTHING;

      INSERT INTO role_permissions (role, permission_key)
        SELECT 'admin', key FROM permissions
      ON CONFLICT DO NOTHING;
      INSERT INTO role_permissions (role, permission_key) VALUES
        ('instructor', 'assessments.mark'),
        ('instructor', 'attendance.manage'),
        ('mentor',     'assessments.mark')
      ON CONFLICT DO NOTHING;

      CREATE TABLE IF NOT EXISTS audit_logs (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,
        actor_role  TEXT,
        action      TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id   TEXT,
        details     JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_entity  ON audit_logs(entity_type, entity_id);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_actor   ON audit_logs(actor_id);
    `,
  },
  {
    id: "002_enrolment_status_fields",
    description: "Keep enrolment, payment and completion status as separate fields",
    sql: `
      ALTER TABLE enrollments
        ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
          CHECK (status IN ('pending','active','waitlisted','deferred','transferred','cancelled'));
      ALTER TABLE enrollments
        ADD COLUMN IF NOT EXISTS completion_status TEXT NOT NULL DEFAULT 'not_started'
          CHECK (completion_status IN ('not_started','in_progress','completed','withdrawn'));

      UPDATE enrollments SET completion_status = 'completed'
        WHERE completed = true AND completion_status = 'not_started';
      UPDATE enrollments SET completion_status = 'in_progress'
        WHERE completed = false AND progress > 0 AND completion_status = 'not_started';

      CREATE INDEX IF NOT EXISTS idx_enrollments_status ON enrollments(status);
    `,
  },
  {
    id: "003_course_publication_and_fields",
    description: "Course publication status, reference, UK and Nigerian pricing and descriptive fields",
    sql: `
      ALTER TABLE courses
        ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft'
          CHECK (status IN ('draft','published','unpublished','archived'));
      UPDATE courses SET status = 'published' WHERE published = true AND status = 'draft';

      ALTER TABLE courses ADD COLUMN IF NOT EXISTS reference           TEXT;
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS price_ngn           NUMERIC;
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS learning_objectives TEXT[] NOT NULL DEFAULT '{}';
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS target_audience     TEXT NOT NULL DEFAULT '';
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS entry_requirements  TEXT NOT NULL DEFAULT '';
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS prerequisites       TEXT NOT NULL DEFAULT '';
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS delivery_method     TEXT NOT NULL DEFAULT '';
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS faqs                JSONB NOT NULL DEFAULT '[]'::jsonb;
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS category_id         UUID REFERENCES categories(id) ON DELETE SET NULL;

      UPDATE courses SET reference = 'HTB-' || upper(substr(replace(id::text, '-', ''), 1, 8))
        WHERE reference IS NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_courses_reference ON courses(reference);

      UPDATE courses c SET category_id = cat.id
        FROM categories cat WHERE cat.name = c.category AND c.category_id IS NULL;
      CREATE INDEX IF NOT EXISTS idx_courses_status ON courses(status);
      CREATE INDEX IF NOT EXISTS idx_courses_category_id ON courses(category_id);

      -- Older code only sets the "published" flag and newer code sets "status". This keeps them
      -- in step so the public site (which reads published = true) always matches the status.
      CREATE OR REPLACE FUNCTION courses_sync_publication() RETURNS trigger AS $$
      BEGIN
        IF NEW.reference IS NULL THEN
          NEW.reference := 'HTB-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 8));
        END IF;
        IF TG_OP = 'INSERT' THEN
          IF NEW.published AND NEW.status = 'draft' THEN
            NEW.status := 'published';
          END IF;
          NEW.published := (NEW.status = 'published');
        ELSE
          IF NEW.status IS DISTINCT FROM OLD.status THEN
            NEW.published := (NEW.status = 'published');
          ELSIF NEW.published IS DISTINCT FROM OLD.published THEN
            IF NEW.published THEN
              NEW.status := 'published';
            ELSIF OLD.status = 'published' THEN
              NEW.status := 'unpublished';
            END IF;
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;

      DROP TRIGGER IF EXISTS trg_courses_sync_publication ON courses;
      CREATE TRIGGER trg_courses_sync_publication
        BEFORE INSERT OR UPDATE ON courses
        FOR EACH ROW EXECUTE FUNCTION courses_sync_publication();
    `,
  },
  {
    id: "004_required_categories",
    description: "Add the six core training categories from the requirements",
    sql: `
      INSERT INTO categories (name) VALUES
        ('Business Analysis & Digital Transformation'),
        ('Cybersecurity & Information Security'),
        ('Agile, Product & Project Management'),
        ('Artificial Intelligence & Emerging Technologies'),
        ('Leadership & Professional Development'),
        ('Process Improvement & Change Management')
      ON CONFLICT (name) DO NOTHING;
    `,
  },
  {
    id: "005_rename_pathway_categories",
    description: "Move courses from the old pathway names to the six core categories",
    sql: `
      UPDATE courses SET category = 'Agile, Product & Project Management'
        WHERE category IN ('Agile, Product & Project Delivery Management', 'Agile, Product & Delivery Management');
      UPDATE courses SET category = 'Process Improvement & Change Management'
        WHERE category IN ('Business Process Improvement & Operational Excellence', 'Change Management & Business Transformation');
      UPDATE courses SET category = 'Artificial Intelligence & Emerging Technologies'
        WHERE category = 'AI, Large Language Models & Prompt Engineering';

      INSERT INTO categories (name) VALUES
        ('Cybersecurity & Information Security'),
        ('Agile, Product & Project Management'),
        ('Artificial Intelligence & Emerging Technologies'),
        ('Leadership & Professional Development'),
        ('Process Improvement & Change Management')
      ON CONFLICT (name) DO NOTHING;

      UPDATE courses c SET category_id = cat.id
        FROM categories cat WHERE cat.name = c.category AND c.category_id IS DISTINCT FROM cat.id;

      DELETE FROM categories WHERE name IN (
        'Agile, Product & Project Delivery Management',
        'Agile, Product & Delivery Management',
        'Business Process Improvement & Operational Excellence',
        'Change Management & Business Transformation',
        'AI, Large Language Models & Prompt Engineering'
      );
    `,
  },
  {
    id: "006_six_categories_only",
    description: "Keep only the six core categories; fold the Cybersecurity Bootcamp category into Cybersecurity & Information Security",
    sql: `
      UPDATE courses SET category = 'Cybersecurity & Information Security'
        WHERE category = 'Cybersecurity Bootcamp';

      UPDATE courses c SET category_id = cat.id
        FROM categories cat WHERE cat.name = c.category AND c.category_id IS DISTINCT FROM cat.id;

      DELETE FROM categories WHERE name NOT IN (
        'Business Analysis & Digital Transformation',
        'Cybersecurity & Information Security',
        'Agile, Product & Project Management',
        'Artificial Intelligence & Emerging Technologies',
        'Leadership & Professional Development',
        'Process Improvement & Change Management'
      );
    `,
  },
  {
    id: "007_cohorts",
    description: "Cohorts: scheduled deliveries of a course, with capacity, dates, tutor and delivery details",
    sql: `
      CREATE TABLE IF NOT EXISTS cohorts (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id           UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        reference           TEXT UNIQUE,
        name                TEXT NOT NULL,
        start_date          DATE,
        end_date            DATE,
        registration_opens  DATE,
        registration_closes DATE,
        session_days        TEXT NOT NULL DEFAULT '',
        session_time        TEXT NOT NULL DEFAULT '',
        timezone            TEXT NOT NULL DEFAULT 'Africa/Lagos',
        tutor_id            UUID REFERENCES users(id) ON DELETE SET NULL,
        tutor_name          TEXT NOT NULL DEFAULT '',
        capacity            INTEGER NOT NULL DEFAULT 0 CHECK (capacity >= 0),
        delivery_method     TEXT NOT NULL DEFAULT '',
        meeting_url         TEXT NOT NULL DEFAULT '',
        venue               TEXT NOT NULL DEFAULT '',
        status              TEXT NOT NULL DEFAULT 'upcoming'
                              CHECK (status IN ('upcoming','open','in_progress','completed','cancelled')),
        is_published        BOOLEAN NOT NULL DEFAULT false,
        created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
        CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
        CHECK (registration_closes IS NULL OR registration_opens IS NULL OR registration_closes >= registration_opens)
      );
      CREATE INDEX IF NOT EXISTS idx_cohorts_course ON cohorts(course_id);
      CREATE INDEX IF NOT EXISTS idx_cohorts_public ON cohorts(is_published, status, start_date);

      CREATE OR REPLACE FUNCTION cohorts_set_reference() RETURNS trigger AS $$
      BEGIN
        IF NEW.reference IS NULL OR NEW.reference = '' THEN
          NEW.reference := 'COH-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 8));
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      DROP TRIGGER IF EXISTS trg_cohorts_reference ON cohorts;
      CREATE TRIGGER trg_cohorts_reference BEFORE INSERT ON cohorts
        FOR EACH ROW EXECUTE FUNCTION cohorts_set_reference();

      ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS cohort_id UUID REFERENCES cohorts(id) ON DELETE SET NULL;
      CREATE INDEX IF NOT EXISTS idx_enrollments_cohort ON enrollments(cohort_id);
    `,
  },
  {
    id: "008_enrolment_operations",
    description: "Enrolment types, status note and waiting-list ordering",
    sql: `
      ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS enrol_type TEXT NOT NULL DEFAULT 'standard'
        CHECK (enrol_type IN ('standard','complimentary','sponsored','manual'));
      ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS sponsor_name TEXT NOT NULL DEFAULT '';
      ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS status_note TEXT NOT NULL DEFAULT '';
      ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS status_changed_at TIMESTAMPTZ NOT NULL DEFAULT now();
      ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
      ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS waitlisted_at TIMESTAMPTZ;
      CREATE INDEX IF NOT EXISTS idx_enrollments_waitlist ON enrollments(cohort_id, waitlisted_at) WHERE status = 'waitlisted';
    `,
  },
  {
    id: "009_payments_ledger",
    description: "Discount codes, payment statuses, transactions ledger, invoices and receipts",
    sql: `
      INSERT INTO permissions (key, description) VALUES
        ('payments.verify',  'Confirm bank transfers and record payments received'),
        ('discounts.manage', 'Create and manage discount codes')
      ON CONFLICT (key) DO NOTHING;
      INSERT INTO role_permissions (role, permission_key) SELECT 'admin', key FROM permissions ON CONFLICT DO NOTHING;

      CREATE TABLE IF NOT EXISTS discount_codes (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code          TEXT NOT NULL,
        discount_type TEXT NOT NULL CHECK (discount_type IN ('percent','fixed')),
        value         NUMERIC NOT NULL CHECK (value > 0),
        currency      TEXT,
        course_id     UUID REFERENCES courses(id) ON DELETE CASCADE,
        max_uses      INTEGER NOT NULL DEFAULT 0 CHECK (max_uses >= 0),
        used_count    INTEGER NOT NULL DEFAULT 0,
        valid_from    DATE,
        valid_until   DATE,
        active        BOOLEAN NOT NULL DEFAULT true,
        note          TEXT NOT NULL DEFAULT '',
        created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_discount_code ON discount_codes (upper(code));

      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (payment_status IN ('pending','partially_paid','paid','failed','refunded','waived'));
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS method TEXT NOT NULL DEFAULT 'card'
        CHECK (method IN ('card','bank_transfer','manual','waived'));
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS list_amount NUMERIC;
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS discount_amount NUMERIC NOT NULL DEFAULT 0;
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS discount_code_id UUID REFERENCES discount_codes(id) ON DELETE SET NULL;
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS discount_counted BOOLEAN NOT NULL DEFAULT false;
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS amount_paid NUMERIC NOT NULL DEFAULT 0;
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS amount_refunded NUMERIC NOT NULL DEFAULT 0;
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS cohort_id UUID REFERENCES cohorts(id) ON DELETE SET NULL;
      ALTER TABLE course_payments ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
      CREATE INDEX IF NOT EXISTS idx_course_payments_pstatus ON course_payments(payment_status);

      CREATE TABLE IF NOT EXISTS payment_transactions (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        payment_id  UUID NOT NULL REFERENCES course_payments(id) ON DELETE CASCADE,
        kind        TEXT NOT NULL CHECK (kind IN ('payment','refund')),
        amount      NUMERIC NOT NULL CHECK (amount > 0),
        method      TEXT NOT NULL,
        reference   TEXT NOT NULL DEFAULT '',
        note        TEXT NOT NULL DEFAULT '',
        recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_tx_reference ON payment_transactions (payment_id, kind, reference) WHERE reference <> '';

      -- Existing successful card payments become ledger entries so balances and reports start correct.
      UPDATE course_payments SET
        payment_status = CASE status WHEN 'successful' THEN 'paid' WHEN 'failed' THEN 'failed' ELSE 'pending' END,
        amount_paid    = CASE WHEN status = 'successful' THEN amount ELSE 0 END,
        list_amount    = COALESCE(list_amount, amount),
        discount_counted = true
      WHERE list_amount IS NULL;
      INSERT INTO payment_transactions (payment_id, kind, amount, method, reference, created_at)
        SELECT id, 'payment', amount, 'card', tx_ref, created_at FROM course_payments
        WHERE status = 'successful' AND amount > 0
          AND NOT EXISTS (SELECT 1 FROM payment_transactions t WHERE t.payment_id = course_payments.id);

      CREATE SEQUENCE IF NOT EXISTS invoice_number_seq;
      CREATE SEQUENCE IF NOT EXISTS receipt_number_seq;
      CREATE SEQUENCE IF NOT EXISTS credit_note_number_seq;
      CREATE TABLE IF NOT EXISTS payment_documents (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        kind           TEXT NOT NULL CHECK (kind IN ('invoice','receipt','credit_note')),
        number         TEXT NOT NULL UNIQUE,
        payment_id     UUID NOT NULL REFERENCES course_payments(id) ON DELETE CASCADE,
        transaction_id UUID REFERENCES payment_transactions(id) ON DELETE SET NULL,
        user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        data           JSONB NOT NULL,
        issued_at      TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_one_invoice ON payment_documents (payment_id) WHERE kind = 'invoice';
      CREATE UNIQUE INDEX IF NOT EXISTS uq_one_doc_per_tx ON payment_documents (transaction_id) WHERE transaction_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_payment_documents_user ON payment_documents(user_id);
    `,
  },
  {
    id: "010_communications_and_content",
    description: "Email templates, communication log, and website content tables",
    sql: `
      INSERT INTO permissions (key, description) VALUES
        ('communications.send', 'Send messages to learners, cohorts and groups and edit email templates')
      ON CONFLICT (key) DO NOTHING;
      INSERT INTO role_permissions (role, permission_key) SELECT 'admin', key FROM permissions ON CONFLICT DO NOTHING;

      CREATE TABLE IF NOT EXISTS email_templates (
        key        TEXT PRIMARY KEY,
        name       TEXT NOT NULL,
        subject    TEXT NOT NULL,
        body       TEXT NOT NULL,
        variables  TEXT NOT NULL DEFAULT '',
        active     BOOLEAN NOT NULL DEFAULT true,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      ${templateSeedSql()}

      CREATE TABLE IF NOT EXISTS communications (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id      UUID REFERENCES users(id) ON DELETE SET NULL,
        email        TEXT NOT NULL,
        template_key TEXT,
        kind         TEXT NOT NULL DEFAULT 'automatic' CHECK (kind IN ('automatic','manual')),
        subject      TEXT NOT NULL,
        body         TEXT NOT NULL,
        link         TEXT,
        status       TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','not_configured')),
        attempts     INTEGER NOT NULL DEFAULT 0,
        error        TEXT,
        dedupe_key   TEXT,
        sent_by      UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        sent_at      TIMESTAMPTZ
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_communications_dedupe ON communications (dedupe_key) WHERE dedupe_key IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_communications_queue ON communications (created_at) WHERE status = 'queued';
      CREATE INDEX IF NOT EXISTS idx_communications_user ON communications (user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS site_banners (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title      TEXT NOT NULL,
        body       TEXT NOT NULL DEFAULT '',
        cta_label  TEXT NOT NULL DEFAULT '',
        cta_link   TEXT NOT NULL DEFAULT '',
        starts_on  DATE,
        ends_on    DATE,
        published  BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS site_faqs (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        question   TEXT NOT NULL,
        answer     TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        published  BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS site_announcements (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title      TEXT NOT NULL,
        body       TEXT NOT NULL DEFAULT '',
        link       TEXT NOT NULL DEFAULT '',
        published  BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS site_testimonials (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        quote      TEXT NOT NULL,
        author     TEXT NOT NULL,
        role       TEXT NOT NULL DEFAULT '',
        verified   BOOLEAN NOT NULL DEFAULT false,
        published  BOOLEAN NOT NULL DEFAULT false,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS site_settings (
        key        TEXT PRIMARY KEY,
        value      TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `,
  },
  {
    id: "011_performance_indexes",
    description: "Indexes for the queries the dashboards and lists run most often",
    sql: `
      CREATE INDEX IF NOT EXISTS idx_bookings_student ON bookings (student_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_bookings_mentor_date ON bookings (mentor_id, session_date);
      CREATE INDEX IF NOT EXISTS idx_articles_published ON articles (created_at DESC) WHERE published = true;
      CREATE INDEX IF NOT EXISTS idx_enrollments_user_status ON enrollments (user_id, status);
      CREATE INDEX IF NOT EXISTS idx_courses_published_created ON courses (created_at DESC) WHERE published = true;
    `,
  },
  {
    id: "012_form_submissions",
    description: "Inbox of every website form submission (contact, corporate enquiry, register interest)",
    sql: `
      CREATE TABLE IF NOT EXISTS form_submissions (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        form_type  TEXT NOT NULL,
        name       TEXT NOT NULL DEFAULT '',
        email      TEXT NOT NULL DEFAULT '',
        summary    TEXT NOT NULL DEFAULT '',
        payload    JSONB NOT NULL DEFAULT '{}'::jsonb,
        status     TEXT NOT NULL DEFAULT 'new',
        emailed    BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_form_submissions_created ON form_submissions (created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_form_submissions_type ON form_submissions (form_type, status);
    `,
  },
];

/** Runs every migration that has not run yet, oldest first. Returns the ids it applied. */
export async function applyMigrations(db: Queryable, list: Migration[] = migrations): Promise<string[]> {
  const ids = list.map((m) => m.id);
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate migration id");
  if ([...ids].sort().join() !== ids.join()) throw new Error("Migrations must be listed in id order");

  await db.query("SELECT pg_advisory_lock(727274)");
  try {
    await db.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         id         TEXT PRIMARY KEY,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
       )`
    );
    const done = new Set((await db.query("SELECT id FROM schema_migrations")).rows.map((r) => String(r.id)));
    const applied: string[] = [];
    for (const m of list) {
      if (done.has(m.id)) continue;
      await db.query("BEGIN");
      try {
        await db.query(m.sql);
        await db.query("INSERT INTO schema_migrations (id) VALUES ($1)", [m.id]);
        await db.query("COMMIT");
        applied.push(m.id);
      } catch (err) {
        await db.query("ROLLBACK");
        throw new Error(`Migration ${m.id} failed: ${(err as Error).message}`);
      }
    }
    return applied;
  } finally {
    await db.query("SELECT pg_advisory_unlock(727274)");
  }
}
