import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, Lock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import Layout from "@/components/Layout";

/**
 * Public payment page: /pay
 * Optional link settings: ?amount=150 fixes the amount, &for=Workshop%20fee sets what the payment is for.
 */
export const Pay = () => {
  const [params] = useSearchParams();
  const fixedAmount = params.get("amount");
  const presetFor = params.get("for") ?? "";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState(fixedAmount ?? "");
  const [description, setDescription] = useState(presetFor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("cancelled") ? "Payment cancelled. You have not been charged." : "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { url } = await api.post<{ url: string }>("/api/payments/pay-link", { name, email, amount, description });
      window.location.href = url;
    } catch (err: any) {
      setError(err.message || "We couldn't start the payment. Please try again.");
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="min-h-[70vh] flex items-center justify-center p-4 py-12">
        <form onSubmit={submit} className="bg-card border border-border rounded-2xl shadow-lg w-full max-w-md p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="font-bold text-foreground text-2xl">Make a payment</h1>
            <p className="text-sm text-muted-foreground">HTB Consult Academy · secure card payment by Stripe</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pay-name">Full name</Label>
            <Input id="pay-name" autoComplete="name" required maxLength={120} value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pay-email">Email (for your receipt)</Label>
            <Input id="pay-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pay-amount">Amount (GBP)</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
              <Input
                id="pay-amount" inputMode="decimal" required className="pl-7"
                value={amount} readOnly={!!fixedAmount}
                onChange={e => setAmount(e.target.value)}
                aria-describedby={fixedAmount ? "pay-amount-fixed" : undefined}
              />
            </div>
            {fixedAmount && <p id="pay-amount-fixed" className="text-xs text-muted-foreground">This amount is set by HTB Consult Academy.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="pay-for">What is this payment for? <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Input id="pay-for" maxLength={200} value={description} readOnly={!!presetFor} onChange={e => setDescription(e.target.value)} placeholder="e.g. Programme fee, invoice number" />
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <Button type="submit" disabled={busy} className="w-full bg-gradient-gold hover:opacity-90 font-semibold">
            {busy ? <><Loader2 size={16} className="animate-spin mr-2" /> Opening secure checkout…</> : <><Lock size={16} className="mr-2" /> Continue to payment</>}
          </Button>
          <p className="text-xs text-center text-muted-foreground">
            You'll pay on Stripe's secure page. We never see your card details. Questions? <Link to="/contact" className="text-primary underline">Contact us</Link>.
          </p>
        </form>
      </div>
    </Layout>
  );
};

export const PayThanks = () => {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [state, setState] = useState<{ status: "loading" | "paid" | "pending" | "error"; amount?: number; reference?: string | null }>({ status: "loading" });

  useEffect(() => {
    if (!sessionId) { setState({ status: "error" }); return; }
    api.get<{ paid: boolean; amount: number; reference: string | null }>(`/api/payments/pay-link/${encodeURIComponent(sessionId)}`)
      .then(d => setState({ status: d.paid ? "paid" : "pending", amount: d.amount, reference: d.reference }))
      .catch(() => setState({ status: "error" }));
  }, [sessionId]);

  return (
    <Layout>
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="bg-card border border-border rounded-2xl shadow-lg w-full max-w-md p-8 text-center space-y-4">
          {state.status === "loading" && <><Loader2 size={28} className="text-primary animate-spin mx-auto" /><p className="font-semibold">Confirming your payment…</p></>}
          {state.status === "paid" && (
            <>
              <CheckCircle2 size={40} className="text-emerald-400 mx-auto" />
              <p className="font-bold text-xl">Payment received. Thank you!</p>
              <p className="text-sm text-muted-foreground">
                We received £{state.amount?.toLocaleString("en-GB", { minimumFractionDigits: 2 })}. Stripe has emailed your receipt.
                {state.reference && <> Your reference is <b className="text-foreground">{state.reference}</b>.</>}
              </p>
            </>
          )}
          {(state.status === "pending" || state.status === "error") && (
            <>
              <XCircle size={40} className="text-muted-foreground mx-auto" />
              <p className="font-bold text-xl">{state.status === "pending" ? "Payment not completed yet" : "We couldn't confirm this payment"}</p>
              <p className="text-sm text-muted-foreground">
                If you were charged, your Stripe receipt is your proof of payment. <Link to="/contact" className="text-primary underline">Contact us</Link> if you need help.
              </p>
            </>
          )}
          <Button asChild variant="outline" className="w-full"><Link to="/">Back to HTB Consult Academy</Link></Button>
        </div>
      </div>
    </Layout>
  );
};
