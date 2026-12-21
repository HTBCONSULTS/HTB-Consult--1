import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FOLDERS } from "@/lib/pathways";
import { api } from "@/lib/api";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-selects a training area (a FOLDERS key). */
  defaultArea?: string;
};

const emptyForm = { name: "", email: "", country: "", area: "", consent: false, website: "" };

/**
 * Register-interest form. This is an enquiry, not an enrolment: it emails the Academy team
 * through the existing /api/contact endpoint, which validates and rate-limits server-side.
 * Nothing is stored in the browser, and success is only shown once the server confirms it.
 */
const RegisterInterestDialog = ({ open, onOpenChange, defaultArea = "" }: Props) => {
  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setForm({ ...emptyForm, area: defaultArea });
      setStatus("idle");
      setError("");
    }
  }, [open, defaultArea]);

  const set = (field: keyof typeof emptyForm, value: string | boolean) =>
    setForm((f) => ({ ...f, [field]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return; // prevents duplicate submissions
    setStatus("sending");
    setError("");
    try {
      await api.post("/api/contact", {
        name: form.name,
        email: form.email,
        website: form.website, // honeypot
        subject: `Register interest: ${form.area}`,
        message: `Registration of interest (not a confirmed enrolment)\nTraining area: ${form.area}\nCountry: ${form.country}\nPrivacy notice acknowledged: yes`,
      });
      setStatus("sent");
    } catch (err) {
      setError((err instanceof Error && err.message) || "We couldn't send your details. Please email training@htbconsults.com.");
      setStatus("error");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="htb20-dialog">
        <span className="htb20-eyebrow">Stay informed</span>
        <DialogTitle className="htb20-dialog-title">Register your interest</DialogTitle>
        <DialogDescription className="htb20-dialog-desc">
          Tell us which training area interests you and we will contact you when cohort dates, fees and availability are confirmed.
          Registering your interest does not secure a place.
        </DialogDescription>

        {status === "sent" ? (
          <div role="status" className="htb20-dialog-success">
            <strong>Thank you, your details have been sent.</strong>
            <p>The Academy team will be in touch. This is a registration of interest, not a confirmed enrolment.</p>
            <button type="button" className="htb20-button htb20-gold" onClick={() => onOpenChange(false)}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit} className="htb20-form">
            <label>Full name
              <input required maxLength={100} autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} />
            </label>
            <label>Email address
              <input required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            </label>
            <label>Country
              <select required value={form.country} onChange={(e) => set("country", e.target.value)}>
                <option value="">Select country</option>
                <option>United Kingdom</option>
                <option>Nigeria</option>
                <option>Other</option>
              </select>
            </label>
            <label>Training area
              <select required value={form.area} onChange={(e) => set("area", e.target.value)}>
                <option value="">Choose a training area</option>
                {FOLDERS.map((p) => <option key={p.key} value={p.label}>{p.label}</option>)}
              </select>
            </label>
            {/* Honeypot: hidden from people, filled by bots. */}
            <input className="htb20-honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => set("website", e.target.value)} />
            <label className="htb20-check">
              <input required type="checkbox" checked={form.consent} onChange={(e) => set("consent", e.target.checked)} />
              <span>I have read the <Link to="/privacy" target="_blank" rel="noopener noreferrer">privacy notice</Link> and agree that HTB Academy may contact me about this enquiry.</span>
            </label>
            <button type="submit" className="htb20-button" disabled={status === "sending"}>
              {status === "sending" ? "Sending…" : "Register your interest"}
            </button>
            {status === "error" && <p role="alert" className="htb20-form-error">{error}</p>}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RegisterInterestDialog;
