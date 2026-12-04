import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, Lock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

// Same list and limits as server/lib/payLink.ts.
const CURRENCIES = [
  { code: "GBP", label: "British pound (GBP)", symbol: "£" },
  { code: "USD", label: "US dollar (USD)", symbol: "$" },
  { code: "EUR", label: "Euro (EUR)", symbol: "€" },
  { code: "NGN", label: "Nigerian naira (NGN)", symbol: "₦" },
  { code: "CAD", label: "Canadian dollar (CAD)", symbol: "CA$" },
  { code: "AUD", label: "Australian dollar (AUD)", symbol: "A$" },
] as const;
const findCurrency = (code: string | null) => CURRENCIES.find(c => c.code === (code ?? "").toUpperCase());
import Layout from "@/components/Layout";

/**
 * Public payment page: /pay
 * Optional link settings: ?amount=150 fixes the amount, &currency=USD fixes the currency,
 * &for=Workshop%20fee sets what the payment is for.
 */
export const Pay = () => {
  const [params] = useSearchParams();
  const fixedAmount = params.get("amount");
  const presetFor = params.get("for") ?? "";
  const fixedCurrency = findCurrency(params.get("currency"));
  const [currency, setCurrency] = useState<string>(fixedCurrency?.code ?? "GBP");
  const symbol = findCurrency(currency)?.symbol ?? "";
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
      const { url } = await api.post<{ url: string }>("/api/payments/pay-link", { name, email, amount, currency, description });
      window.location.href = url;
    } catch (err: any) {
      setError(err.message || "We couldn't start the payment. Please try again.");
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="min-h-[70vh] flex items-center justify-center p-4 py-12">
        <form onSubmit={submit} className="bg-card border border-white/10 rounded-2xl shadow-xl w-full max-w-md p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-serif font-bold text-white">Make a payment</h1>
            <p className="text-sm text-white/50">HTB Consult Academy · secure card payment by Stripe</p>
          </div>

          <div>
            <label className="text-xs font-semibold text-white/70 mb-1.5 block" htmlFor="pay-name">Full name</label>
            <Input id="pay-name" className="bg-white/5 border-white/10 h-10 text-sm text-white placeholder:text-white/30 focus:border-primary/50" autoComplete="name" required maxLength={120} value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold text-white/70 mb-1.5 block" htmlFor="pay-email">Email (for your receipt)</label>
            <Input id="pay-email" className="bg-white/5 border-white/10 h-10 text-sm text-white placeholder:text-white/30 focus:border-primary/50" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold text-white/70 mb-1.5 block" htmlFor="pay-currency">Currency</label>
            <select
              id="pay-currency" value={currency} disabled={!!fixedCurrency}
              onChange={e => setCurrency(e.target.value)}
              className="w-full rounded-md bg-white/5 border border-white/10 h-10 px-3 text-sm text-white focus:border-primary/50 focus:outline-none disabled:opacity-80"
            >
              {CURRENCIES.map(c => <option key={c.code} value={c.code} className="bg-card text-white">{c.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-white/70 mb-1.5 block" htmlFor="pay-amount">Amount ({currency})</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/60 text-sm">{symbol}</span>
              <Input
                id="pay-amount" inputMode="decimal" required className="bg-white/5 border-white/10 h-10 text-sm text-white placeholder:text-white/30 focus:border-primary/50 read-only:opacity-80"
                style={{ paddingLeft: `${0.75 + symbol.length * 0.55}rem` }}
                value={amount} readOnly={!!fixedAmount}
                onChange={e => setAmount(e.target.value)}
                aria-describedby={fixedAmount ? "pay-amount-fixed" : undefined}
              />
            </div>
            {fixedAmount && <p id="pay-amount-fixed" className="text-xs text-white/50 mt-1.5">This amount is set by HTB Consult Academy.</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-white/70 mb-1.5 block" htmlFor="pay-for">What is this payment for? <span className="text-white/40 font-normal">(optional)</span></label>
            <Input id="pay-for" className="bg-white/5 border-white/10 h-10 text-sm text-white placeholder:text-white/30 focus:border-primary/50" maxLength={200} value={description} readOnly={!!presetFor} onChange={e => setDescription(e.target.value)} placeholder="e.g. Programme fee, invoice number" />
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <Button type="submit" disabled={busy} className="w-full bg-gradient-gold hover:opacity-90 font-semibold">
            {busy ? <><Loader2 size={16} className="animate-spin mr-2" /> Opening secure checkout…</> : <><Lock size={16} className="mr-2" /> Continue to payment</>}
          </Button>
          <p className="text-xs text-center text-white/50">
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
  const [state, setState] = useState<{ status: "loading" | "paid" | "pending" | "error"; amount?: number; currency?: string; reference?: string | null }>({ status: "loading" });

  useEffect(() => {
    if (!sessionId) { setState({ status: "error" }); return; }
    api.get<{ paid: boolean; amount: number; currency: string; reference: string | null }>(`/api/payments/pay-link/${encodeURIComponent(sessionId)}`)
      .then(d => setState({ status: d.paid ? "paid" : "pending", amount: d.amount, currency: d.currency, reference: d.reference }))
      .catch(() => setState({ status: "error" }));
  }, [sessionId]);

  return (
    <Layout>
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="bg-card border border-border rounded-2xl shadow-lg w-full max-w-md p-8 text-center space-y-4">
          {state.status === "loading" && <><Loader2 size={28} className="text-primary animate-spin mx-auto" /><p className="font-semibold text-white">Confirming your payment…</p></>}
          {state.status === "paid" && (
            <>
              <CheckCircle2 size={40} className="text-emerald-400 mx-auto" />
              <p className="font-bold text-xl text-white">Payment received. Thank you!</p>
              <p className="text-sm text-white/60">
                We received {(state.amount ?? 0).toLocaleString("en-GB", { style: "currency", currency: state.currency || "GBP" })}. Stripe has emailed your receipt.
                {state.reference && <> Your reference is <b className="text-white">{state.reference}</b>.</>}
              </p>
            </>
          )}
          {(state.status === "pending" || state.status === "error") && (
            <>
              <XCircle size={40} className="text-muted-foreground mx-auto" />
              <p className="font-bold text-xl text-white">{state.status === "pending" ? "Payment not completed yet" : "We couldn't confirm this payment"}</p>
              <p className="text-sm text-white/60">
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
