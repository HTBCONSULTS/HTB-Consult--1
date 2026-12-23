import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BadgeCheck, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import htbLogo from "@/assets/htb-logo-gold.webp";

type Result = {
  valid: boolean;
  learner_name?: string;
  course_title?: string;
  issued_at?: string;
  reference?: string;
};

const VerifyCertificate = () => {
  const { code } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(code ?? "");
  const [status, setStatus] = useState<"idle" | "loading" | "valid" | "invalid" | "error">(code ? "loading" : "idle");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!code) {
      setStatus("idle");
      return;
    }
    setStatus("loading");
    api
      .get<Result>(`/api/certificates/verify/${encodeURIComponent(code.trim())}`)
      .then((r) => {
        setResult(r);
        setStatus(r.valid ? "valid" : "invalid");
      })
      .catch((e: { status?: number }) => setStatus(e?.status === 404 ? "invalid" : "error"));
  }, [code]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = input.trim();
    if (value) navigate(`/verify/${encodeURIComponent(value)}`);
  };

  return (
    <main className="min-h-screen bg-background flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg border border-border bg-card p-8">
        <Link to="/" className="inline-block mb-6">
          <img src={htbLogo} alt="HTB Academy" className="h-10 w-auto" />
        </Link>
        <h1 className="text-2xl font-semibold mb-2">Verify a certificate</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Enter the verification code printed on a HTB Academy certificate to confirm it is genuine.
        </p>

        <form onSubmit={submit} className="flex gap-2 mb-6">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Verification code"
            aria-label="Verification code"
            autoComplete="off"
          />
          <Button type="submit">Check</Button>
        </form>

        <div aria-live="polite">
          {status === "loading" && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking…
            </p>
          )}
          {status === "valid" && result && (
            <div className="border border-green-600/40 bg-green-600/5 p-4">
              <p className="flex items-center gap-2 font-medium text-green-700 mb-3">
                <BadgeCheck className="h-5 w-5" /> This certificate is genuine
              </p>
              <dl className="text-sm space-y-1">
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Awarded to</dt><dd className="font-medium text-right">{result.learner_name}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Course</dt><dd className="font-medium text-right">{result.course_title}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Issued</dt><dd className="font-medium text-right">{result.issued_at ? new Date(result.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Reference</dt><dd className="font-mono text-right">{result.reference}</dd></div>
              </dl>
            </div>
          )}
          {status === "invalid" && (
            <p className="flex items-start gap-2 text-sm text-destructive">
              <ShieldAlert className="h-5 w-5 shrink-0" /> We could not find a certificate with that code. Check it and try again, or contact HTB Academy.
            </p>
          )}
          {status === "error" && (
            <p className="text-sm text-destructive">Something went wrong while checking. Please try again shortly.</p>
          )}
        </div>
      </div>
    </main>
  );
};

export default VerifyCertificate;
