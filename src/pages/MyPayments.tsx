import { Link } from "react-router-dom";
import Layout from "@/components/Layout";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatMoney, STATUS_LABEL } from "@/lib/money";

interface MyPayment {
  id: string; amount: string; currency: string; payment_status: keyof typeof STATUS_LABEL; method: string;
  amount_paid: string; amount_refunded: string; balance: string; created_at: string; course_title: string;
  documents: { id: string; kind: string; number: string }[];
}

const MyPayments = () => {
  const { data, isLoading } = useQuery({ queryKey: ["my-payments"], queryFn: () => api.get<MyPayment[]>("/api/payments/mine") });
  return (
    <Layout>
    <div className="mx-auto w-full max-w-3xl p-4 sm:p-6 lg:p-8">
      <h1 className="text-2xl font-bold mb-1">My payments</h1>
      <p className="text-sm text-muted-foreground mb-6">Invoices, receipts and the status of each payment.</p>
      {isLoading ? <Skeleton className="h-32 w-full" /> : !data?.length ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">You have no payments yet.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {data.map((p) => (
            <Card key={p.id}><CardContent className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{p.course_title}</span>
                <Badge>{STATUS_LABEL[p.payment_status]}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {formatMoney(Number(p.amount), p.currency)} due · {formatMoney(Number(p.amount_paid), p.currency)} paid
                {Number(p.balance) > 0 && p.payment_status !== "failed" && p.payment_status !== "waived" ? ` · ${formatMoney(Number(p.balance), p.currency)} outstanding` : ""}
                {Number(p.amount_refunded) > 0 ? ` · ${formatMoney(Number(p.amount_refunded), p.currency)} refunded` : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                {p.documents.map((d) => (
                  <Link key={d.id} to={`/document/${d.id}`} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs hover:bg-muted">
                    <FileText size={13} /> {d.number}
                  </Link>
                ))}
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
    </div>
    </Layout>
  );
};

export default MyPayments;
