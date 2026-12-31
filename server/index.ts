import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";

import { logger } from "./lib/logger.js";
import { pool, runMigrations } from "./db.js";
import { runVersionedMigrations } from "./migrations/run.js";
import { initSchema } from "./schema.js";
import { WebhookHandlers } from "./webhookHandlers.js";
import { getStripeSync } from "./stripeClient.js";
import { runMigrations as runStripeMigrations } from "stripe-replit-sync";
import authRoutes from "./routes/auth.js";
import coursesRoutes from "./routes/courses.js";
import mentorsRoutes from "./routes/mentors.js";
import enrollmentsRoutes from "./routes/enrollments.js";
import bookingsRoutes from "./routes/bookings.js";
import bookmarksRoutes from "./routes/bookmarks.js";
import categoriesRoutes from "./routes/categories.js";
import adminRoutes from "./routes/admin.js";
import chatRoutes from "./routes/chat.js";
import emailsRoutes from "./routes/emails.js";
import notificationsRoutes from "./routes/notifications.js";
import articlesRoutes from "./routes/articles.js";
import resourcesRoutes from "./routes/resources.js";
import certificatesRoutes from "./routes/certificates.js";
import dashboardRoutes from "./routes/dashboard.js";
import uploadRoutes from "./routes/upload.js";
import paymentsRoutes from "./routes/payments.js";
import cybersecurityRoutes from "./routes/cybersecurity.js";
import adminOverviewRoutes from "./routes/adminOverview.js";
import adminSubmissionRoutes from "./routes/adminSubmissions.js";
import adminCommsRoutes from "./routes/adminComms.js";
import { publicRouter as contentPublic, adminRouter as contentAdmin } from "./routes/content.js";
import { startMailWorker } from "./lib/notify.js";
import adminPaymentRoutes from "./routes/adminPayments.js";
import enrolmentOpsRoutes from "./routes/enrolmentOps.js";
import { publicRouter as cohortRoutes, adminRouter as adminCohortRoutes } from "./routes/cohorts.js";
import cyberCourseRoutes, { ensureTables as ensureCyberTables } from "./routes/cyberCourse.js";
import contactRoutes from "./routes/contact.js";
import corporateRoutes from "./routes/corporate.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.SERVER_PORT || 3001;

// ── Startup env audit ────────────────────────────────────────────────────────
const REQUIRED_VARS = ["DATABASE_URL", "JWT_SECRET"];
const OPTIONAL_VARS = ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "SMTP_HOST", "FRONTEND_URL", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_UPLOAD_PRESET"];

logger.info("=== HTB Consults server starting ===", { NODE_ENV: process.env.NODE_ENV, PORT });

for (const v of REQUIRED_VARS) {
  if (process.env[v]) {
    logger.info(`ENV ${v}: SET`);
  } else {
    logger.error(`ENV ${v}: MISSING — server may not work correctly`);
  }
}
for (const v of OPTIONAL_VARS) {
  logger.info(`ENV ${v}: ${process.env[v] ? "SET" : "not set"}`);
}

// ── DB connectivity + auto-migration ─────────────────────────────────────────
pool.connect()
  .then(client => {
    logger.info("Database: connected successfully");
    client.release();
    return initSchema().catch((err: Error) => {
      logger.error("Database: schema setup failed; continuing with migrations", { error: err.message });
    });
  })
  .then(() => runMigrations())
  .then(() => runVersionedMigrations())
  .then(() => logger.info("Database: schema and migrations applied"))
  .then(async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) return;
    try {
      await runStripeMigrations({ databaseUrl });
      const stripeSync = await getStripeSync();
      const webhookBaseUrl = process.env.FRONTEND_URL ||
        `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;
      await stripeSync.findOrCreateManagedWebhook(`${webhookBaseUrl}/api/stripe/webhook`);
      stripeSync.syncBackfill().catch((err: Error) =>
        logger.error("Stripe backfill error", { error: err.message })
      );
      logger.info("Stripe: initialized successfully");
    } catch (err: any) {
      logger.warn("Stripe: not configured (integration not connected)", { error: err.message });
    }
  })
  .catch(err => {
    logger.error("Database: startup error", { error: err.message });
  });

// ── Security headers ──────────────────────────────────────────────────────────
// Content-Security-Policy runs in report-only mode first, so nothing on the live site can break.
// Violations are logged by /api/csp-report. Once the log is clean, set reportOnly to false.
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    useDefaults: false,
    reportOnly: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://js.stripe.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      mediaSrc: ["'self'", "https:", "blob:"],
      connectSrc: ["'self'", "https://api.stripe.com"],
      frameSrc: ["'self'", "https://js.stripe.com", "https://hooks.stripe.com", "https://www.youtube.com", "https://player.vimeo.com"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'", "https://checkout.stripe.com"],
      frameAncestors: ["'self'"],
      reportUri: ["/api/csp-report"],
    },
  },
}));

// ── CORS ─────────────────────────────────────────────────────────────────────
// Only the Academy's own origins may make cross-origin browser calls. Requests with no Origin
// header (same-origin pages, server-to-server, curl) are unaffected. Add more with CORS_ORIGINS.
const allowedOrigins = new Set(
  [
    "https://academy.htbconsults.com",
    "https://htbconsults.com",
    "https://www.htbconsults.com",
    process.env.FRONTEND_URL,
    ...(process.env.CORS_ORIGINS || "").split(","),
    ...(process.env.NODE_ENV === "production" ? [] : ["http://localhost:5000", "http://localhost:5173", "http://localhost:3001"]),
  ]
    .map((o) => (o || "").trim().replace(/\/+$/, ""))
    .filter(Boolean)
);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  credentials: true,
}));

// ── Stripe webhook — MUST be before express.json() ───────────────────────────
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response) => {
    const signature = req.headers["stripe-signature"];
    if (!signature) return res.status(400).json({ error: "Missing stripe-signature" });
    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      return res.status(200).json({ received: true });
    } catch (err: any) {
      logger.error("Stripe webhook error", { error: err.message });
      return res.status(400).json({ error: "Webhook processing error" });
    }
  }
);

app.use(compression());
app.use(express.json({ limit: "10mb" }));

// Public, rarely-changing lists can be cached briefly by browsers and the CDN, so repeat visits are instant.
app.use(["/api/courses", "/api/categories", "/api/content"], (req: Request, res: Response, next: NextFunction) => {
  if (req.method === "GET" && !req.headers.authorization) res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  next();
});

// ── Rate limiters ─────────────────────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests from this IP. Please wait 15 minutes and try again." },
  skip: (req) => process.env.NODE_ENV === "development",
});

const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
  skip: (req) => process.env.NODE_ENV === "development",
});

app.use("/api/auth", authLimiter);
app.use("/api", globalLimiter);

// ── Request logger ────────────────────────────────────────────────────────────
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
    logger[level](`${req.method} ${req.path}`, {
      status: res.statusCode,
      ms,
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress,
    });
  });
  next();
});

// ── Health checks ─────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

// Browsers post Content-Security-Policy violations here (report-only mode).
app.post("/api/csp-report", express.json({ type: ["application/csp-report", "application/json"], limit: "10kb" }), (req, res) => {
  const r = (req.body && (req.body["csp-report"] || req.body)) || {};
  logger.warn("CSP report", {
    directive: r["violated-directive"] || r["effective-directive"],
    blocked: String(r["blocked-uri"] || "").slice(0, 200),
    page: String(r["document-uri"] || "").slice(0, 200),
  });
  res.status(204).end();
});

// ── Visitor tracking (public, fire-and-forget) ────────────────────────────────
app.post("/api/track", async (req: Request, res: Response) => {
  try {
    const { session_id, page, referrer, user_id } = req.body || {};
    if (!session_id) return res.status(400).json({ error: "session_id required" });
    await pool.query(
      `INSERT INTO site_visits (session_id, page, referrer, user_id) VALUES ($1, $2, $3, $4)`,
      [String(session_id).slice(0, 64), String(page || "/").slice(0, 255), referrer ? String(referrer).slice(0, 255) : null, user_id || null]
    );
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: "tracking failed" });
  }
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/courses", coursesRoutes);
app.use("/api/mentors", mentorsRoutes);
app.use("/api/enrollments", enrollmentsRoutes);
app.use("/api/bookings", bookingsRoutes);
app.use("/api/bookmarks", bookmarksRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/emails", emailsRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/articles", articlesRoutes);
app.use("/api/resources", resourcesRoutes);
app.use("/api/certificates", certificatesRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/cybersecurity", cybersecurityRoutes);
app.use("/api/cohorts", cohortRoutes);
app.use("/api/admin/cohorts", adminCohortRoutes);
app.use("/api/admin/enrolments", enrolmentOpsRoutes);
app.use("/api/admin/finance", adminPaymentRoutes);
app.use("/api/admin/overview", adminOverviewRoutes);
app.use("/api/admin/submissions", adminSubmissionRoutes);
app.use("/api/admin/communications", adminCommsRoutes);
app.use("/api/admin/content", contentAdmin);
app.use("/api/content", contentPublic);
app.use("/api/cyber-course", cyberCourseRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/corporate-enquiry", corporateRoutes);

// ── Static files (production) ─────────────────────────────────────────────────
if (process.env.NODE_ENV === "production") {
  const distPath = path.join(__dirname, "../public");
  app.use(express.static(distPath));
  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  logger.error("Unhandled error", {
    message: err.message,
    stack: err.stack,
    method: req.method,
    path: req.path,
  });
  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────
const HOST = "0.0.0.0";
app.listen(Number(PORT), HOST, () => {
  logger.info(`Server listening on http://${HOST}:${PORT}`);
  // Creates the bootcamp day courses up front so they show in the catalogue straight away.
  startMailWorker(pool);
  ensureCyberTables().catch(err => logger.error("CYBER COURSE setup failed", { message: err?.message }));
});
