import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, CreditCard, Shield, Loader2, AlertCircle, ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  course: {
    id: string;
    title: string;
    price: number;
    price_ngn?: number | null;
    cohort_id?: string | null;
    thumbnail_url?: string;
    category?: string;
  };
}

const PaymentModal = ({ open, onClose, course }: PaymentModalProps) => {
  const { user } = useAuth();
  const [step, setStep] = useState<"confirm" | "redirecting" | "error" | "bank">("confirm");
  const [method, setMethod] = useState<"card" | "ngn" | "bank">("card");
  const [options, setOptions] = useState<{ ngn: boolean; bank_transfer: boolean }>({ ngn: false, bank_transfer: false });
  useEffect(() => { api.get<{ ngn: boolean; bank_transfer: boolean }>("/api/payments/options").then(setOptions).catch(() => undefined); }, []);
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<{ discount: number; final: number; currency: string } | null>(null);
  const [codeError, setCodeError] = useState("");
  const [bank, setBank] = useState<null | { reference: string; amount_due: number; currency: string; invoice_number: string; settled: boolean; bank: { bank_name: string; account_name: string; account_number: string; instructions: string } }>(null);
  const hasNgn = !!course.price_ngn && Number(course.price_ngn) > 0;
  const currency = method !== "card" && hasNgn ? "NGN" : "GBP";
  const listPrice = currency === "NGN" ? Number(course.price_ngn) : course.price;
  const symbol = currency === "NGN" ? "₦" : "£";
  const total = applied && applied.currency === currency ? applied.final : listPrice;
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (open) { setStep("confirm"); setErrorMsg(""); setMethod("card"); setCode(""); setApplied(null); setCodeError(""); setBank(null); }
  }, [open]);

  const checkCode = async () => {
    setCodeError(""); setApplied(null);
    if (!code.trim()) return;
    try {
      const r = await api.post<{ discount: number; final: number; currency: string }>("/api/payments/discount/check", { course_id: course.id, code, currency });
      setApplied(r);
    } catch (err: any) {
      setCodeError(err.message || "That code could not be applied.");
    }
  };

  const startBank = async () => {
    if (!user) return;
    setStep("redirecting"); setErrorMsg("");
    try {
      const r = await api.post<NonNullable<typeof bank>>("/api/payments/bank-transfer/start", { course_id: course.id, cohort_id: course.cohort_id ?? undefined, currency, discount_code: code || undefined });
      setBank(r); setStep("bank");
    } catch (err: any) {
      setErrorMsg(err.message || "Could not start the bank transfer."); setStep("error");
    }
  };

  const handlePay = async () => {
    if (method === "bank") return startBank();
    if (!user) return;
    setStep("redirecting");
    setErrorMsg("");

    try {
      const { url } = await api.post<{ url: string; session_id: string }>(
        "/api/payments/create-checkout-session",
        { course_id: course.id, cohort_id: course.cohort_id ?? undefined, discount_code: code || undefined, currency }
      );
      if (url) {
        window.location.href = url;
      } else {
        setErrorMsg("No checkout URL returned from the server. Please try again.");
        setStep("error");
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err.message || "Failed to start checkout. Please try again.";
      setErrorMsg(msg);
      setStep("error");
    }
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => step !== "redirecting" && onClose()}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 24 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md pointer-events-auto overflow-hidden">

              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
                    <CreditCard size={16} className="text-primary" />
                  </div>
                  <span className="font-semibold text-foreground text-sm">Complete Enrollment</span>
                </div>
                {step !== "redirecting" && (
                  <button
                    onClick={onClose}
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-foreground/60 hover:text-foreground hover:bg-muted transition-colors border border-border"
                  >
                    <X size={18} strokeWidth={2} />
                  </button>
                )}
              </div>

              {/* Body */}
              <div className="px-6 py-5">

                {/* Confirm step */}
                {(step === "confirm" || step === "error") && (
                  <div className="space-y-5">

                    {/* Course info */}
                    <div className="flex gap-3 p-3.5 rounded-xl bg-muted/30 border border-border">
                      {course.thumbnail_url ? (
                        <img src={course.thumbnail_url} alt="" className="w-14 h-12 rounded-lg object-cover shrink-0" />
                      ) : (
                        <div className="w-14 h-12 rounded-lg bg-primary/10 shrink-0 flex items-center justify-center">
                          <CreditCard size={18} className="text-primary/40" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{course.category}</p>
                        <p className="text-sm font-semibold text-foreground leading-snug truncate">{course.title}</p>
                      </div>
                    </div>

                    {/* Payment method */}
                    {hasNgn && (options.ngn || options.bank_transfer) && (
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        {(["card", ...(options.ngn ? ["ngn"] : []), ...(options.bank_transfer ? ["bank"] : [])] as ("card" | "ngn" | "bank")[]).map((m) => (
                          <button key={m} type="button" onClick={() => { setMethod(m); setApplied(null); setCodeError(""); }}
                            className={`rounded-lg border px-3 py-2 text-left transition-colors ${method === m ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"}`}>
                            <span className="block font-medium">{m === "card" ? "Card (GBP)" : m === "ngn" ? "Naira (Stripe)" : "Bank transfer (NGN)"}</span>
                            <span className="block text-[11px] text-muted-foreground">{m === "card" ? `£${course.price.toLocaleString()}` : `₦${Number(course.price_ngn).toLocaleString()}`}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Discount code */}
                    <div className="space-y-1.5">
                      <div className="flex gap-2">
                        <input value={code} onChange={(e) => { setCode(e.target.value); setApplied(null); setCodeError(""); }} placeholder="Discount code"
                          className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm uppercase placeholder:normal-case" />
                        <Button type="button" variant="outline" size="sm" onClick={checkCode} disabled={!code.trim()}>Apply</Button>
                      </div>
                      {codeError && <p className="text-xs text-destructive">{codeError}</p>}
                      {applied && <p className="text-xs text-emerald-600">Code applied: {symbol}{applied.discount.toLocaleString()} off.</p>}
                    </div>

                    {/* Price */}
                    <div className="rounded-xl bg-primary/5 border border-primary/20 p-4 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Course fee</span>
                        <span className="text-xl font-bold text-primary">{symbol}{total.toLocaleString()} {currency}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {method === "bank" ? "You will get an invoice and the bank details. Your place is held until we confirm your transfer." : "You'll be redirected to Stripe's secure checkout to complete payment."}
                      </p>
                    </div>

                    {/* Error */}
                    {step === "error" && errorMsg && (
                      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-destructive/8 border border-destructive/25">
                        <AlertCircle size={15} className="text-destructive shrink-0 mt-0.5" />
                        <p className="text-xs text-destructive leading-relaxed">{errorMsg}</p>
                      </div>
                    )}

                    <Button
                      onClick={handlePay}
                      className="w-full bg-gradient-gold hover:opacity-90 font-semibold text-base py-5 btn-shimmer gap-2"
                      size="lg"
                    >
                      <CreditCard size={16} />
                      {method === "bank" ? `Get invoice and bank details (${symbol}${total.toLocaleString()})` : `Pay ${symbol}${total.toLocaleString()} — Checkout with Stripe`}
                      {method !== "bank" && <ExternalLink size={14} className="ml-1 opacity-70" />}
                    </Button>

                    <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <Shield size={11} />
                      <span>{method === "bank" ? "Staff confirm bank transfers manually" : "Secured by Stripe · 256-bit SSL encryption"}</span>
                    </div>
                  </div>
                )}

                {/* Bank transfer details */}
                {step === "bank" && bank && (
                  <div className="space-y-4 text-sm">
                    {bank.settled ? (
                      <p className="font-medium">Your code covers the full fee. You are enrolled.</p>
                    ) : (
                      <>
                        <p className="font-medium">Invoice {bank.invoice_number} issued. Transfer {bank.currency === "NGN" ? "₦" : "£"}{bank.amount_due.toLocaleString()} using this reference:</p>
                        <p className="rounded-lg bg-muted px-3 py-2 font-mono text-xs">{bank.reference}</p>
                        {(bank.bank.account_number || bank.bank.bank_name) && (
                          <dl className="rounded-lg border border-border p-3 space-y-1 text-xs">
                            <div className="flex justify-between"><dt className="text-muted-foreground">Bank</dt><dd>{bank.bank.bank_name}</dd></div>
                            <div className="flex justify-between"><dt className="text-muted-foreground">Account name</dt><dd>{bank.bank.account_name}</dd></div>
                            <div className="flex justify-between"><dt className="text-muted-foreground">Account number</dt><dd>{bank.bank.account_number}</dd></div>
                          </dl>
                        )}
                        <p className="text-xs text-muted-foreground">{bank.bank.instructions} We will confirm your payment and enrol you. Your invoice and receipt appear under My payments.</p>
                      </>
                    )}
                    <Button className="w-full" onClick={onClose}>Done</Button>
                  </div>
                )}

                {/* Redirecting */}
                {step === "redirecting" && (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                      <Loader2 size={28} className="text-primary animate-spin" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Redirecting to Stripe…</p>
                      <p className="text-sm text-muted-foreground mt-1">Please do not close this window</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default PaymentModal;
