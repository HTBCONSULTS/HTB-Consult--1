import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import CohortCard from "@/components/CohortCard";
import { Button } from "@/components/ui/button";
import { useCohorts } from "@/hooks/use-cohorts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { rememberNextPath } from "@/lib/next-path";
import { programmeRegisterHref } from "@/lib/programmes";

/** The scheduled cohorts of one course, with a way to join. Renders nothing when there are none. */
const CourseCohorts = ({ courseId, price, category }: { courseId: string; price: number; category: string }) => {
  const { data: cohorts } = useCohorts(courseId);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);

  if (!cohorts || cohorts.length === 0) return null;

  const join = async (cohortId: string) => {
    if (!user) {
      rememberNextPath(`/course/${courseId}`);
      navigate("/auth?tab=signup");
      return;
    }
    setBusy(cohortId);
    try {
      await api.post(`/api/cohorts/${cohortId}/enrol`, {});
      toast({ title: "You're registered", description: "Your place on this cohort is confirmed." });
      await queryClient.invalidateQueries({ queryKey: ["cohorts"] });
      await queryClient.invalidateQueries({ queryKey: ["enrollments"] });
    } catch (e) {
      toast({ title: "Could not register", description: e instanceof Error ? e.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const waitlist = async (cohortId: string) => {
    if (!user) {
      rememberNextPath(`/course/${courseId}`);
      navigate("/auth?tab=signup");
      return;
    }
    setBusy(cohortId);
    try {
      const r = await api.post<{ position: number }>(`/api/cohorts/${cohortId}/waitlist`, {});
      toast({ title: "You're on the waiting list", description: `Your position is ${r.position}. We will notify you if a place opens.` });
      await queryClient.invalidateQueries({ queryKey: ["cohorts"] });
    } catch (e) {
      toast({ title: "Could not join the waiting list", description: e instanceof Error ? e.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="course-cohorts-heading">
      <h2 id="course-cohorts-heading" className="text-lg font-serif font-bold text-foreground mb-3">Upcoming cohorts</h2>
      <div className="grid gap-4">
        {cohorts.map((c) => (
          <CohortCard
            key={c.id}
            cohort={c}
            action={
              c.can_register ? (
                price > 0 ? (
                  <Button asChild size="sm"><Link to={programmeRegisterHref(category)}>Register <ArrowRight size={13} className="ml-1" /></Link></Button>
                ) : (
                  <Button size="sm" disabled={busy === c.id} onClick={() => join(c.id)}>
                    {busy === c.id ? "Registering…" : "Join this cohort"}
                  </Button>
                )
              ) : c.effective_status === "full" ? (
                <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => waitlist(c.id)}>
                  {busy === c.id ? "Joining…" : "Join the waiting list"}
                </Button>
              ) : null
            }
          />
        ))}
      </div>
    </section>
  );
};

export default CourseCohorts;
