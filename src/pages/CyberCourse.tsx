import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, FileText, Loader2, Lock, Presentation, ShieldCheck, Unlock } from "lucide-react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { rememberNextPath } from "@/lib/next-path";

export type CyberMaterial = { id: string; day: number; audience: "learner" | "instructor"; kind: string; title: string; filename: string; size_bytes: number };
type CourseDay = { day: number; weekday: string; title: string; unlocked: boolean; material_count: number; materials: CyberMaterial[] };
export type CourseResponse ={ enrolled: boolean; preview: boolean; days: CourseDay[] };

export const formatSize = (bytes: number) => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
export const fileLabel = (name: string) => name.split(".").pop()?.toUpperCase() ?? "";

const CyberCourse = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Cybersecurity Bootcamp materials | HTB Academy";
    if (!authLoading && !user) { rememberNextPath("/cybersecurity/course"); navigate("/auth"); }
  }, [authLoading, user, navigate]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["cyber-course-me"],
    queryFn: () => api.get<CourseResponse>("/api/cyber-course/me"),
    enabled: !!user,
  });

  const download = async (m: CyberMaterial) => {
    setDownloading(m.id);
    try { await api.download(`/api/cyber-course/materials/${m.id}/download`, m.filename); }
    catch (e: any) { toast({ title: "Download failed", description: e.message, variant: "destructive" }); }
    finally { setDownloading(null); }
  };

  return (
    <Layout>
      <div className="container mx-auto max-w-5xl px-4 py-12">
        <div className="text-center mb-10 space-y-3">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-primary"><ShieldCheck size={14} /> Cybersecurity Foundations Bootcamp</span>
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-white">Your course materials</h1>
          <p className="text-white/60 max-w-2xl mx-auto">Five days, Monday to Friday. Each day's notes, slides, practical guide and assessment appear here when your instructor opens that day.</p>
          {data?.preview && <p className="text-xs text-amber-300/90">Admin preview: you can see every day. Learners only see the days you unlock for them.</p>}
        </div>

        {(authLoading || isLoading) && <div className="flex justify-center py-16"><Loader2 className="animate-spin text-primary" /></div>}
        {isError && <p className="text-center text-destructive">We couldn't load the course. Please refresh the page.</p>}

        {data && !data.enrolled && (
          <div className="rounded-2xl border border-white/10 bg-card p-8 text-center space-y-3">
            <Lock className="mx-auto text-white/50" />
            <p className="text-white font-semibold">You're not on this course yet.</p>
            <p className="text-sm text-white/60">Once HTB Academy adds you to the Cybersecurity Bootcamp, your materials will appear here. <Link to="/cybersecurity" className="text-primary underline">About the programme</Link></p>
          </div>
        )}

        {data?.enrolled && (
          <ol className="space-y-5">
            {data.days.map(d => (
              <li key={d.day} id={`day-${d.day}`} className={`rounded-2xl border bg-card p-6 md:p-7 shadow-xl ${d.unlocked ? "border-primary/30" : "border-white/10"}`}>
                <div className="flex flex-col md:flex-row md:items-start gap-4 md:gap-6">
                  <div className={`shrink-0 w-16 h-16 rounded-xl flex flex-col items-center justify-center ${d.unlocked ? "bg-primary/15 text-primary" : "bg-white/5 text-white/40"}`}>
                    <span className="text-[10px] font-semibold uppercase tracking-wider">Day</span>
                    <span className="text-2xl font-bold leading-none">{d.day}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-white/50">{d.weekday}</p>
                    <h2 className="text-lg md:text-xl font-serif font-bold text-white mt-0.5">{d.title}</h2>
                    {!d.unlocked && (
                      <p className="mt-3 inline-flex items-center gap-2 text-sm text-white/50"><Lock size={14} /> Locked. Your instructor will open this day{d.material_count ? ` (${d.material_count} files)` : ""}.</p>
                    )}
                    {d.unlocked && d.materials.length === 0 && <p className="mt-3 text-sm text-white/50">Materials for this day are being prepared.</p>}
                    {d.unlocked && d.materials.length > 0 && (
                      <ul className="mt-4 grid sm:grid-cols-2 gap-3">
                        {d.materials.map(m => (
                          <li key={m.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                            {fileLabel(m.filename) === "PPTX" ? <Presentation size={20} className="text-primary shrink-0" /> : <FileText size={20} className="text-primary shrink-0" />}
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-white truncate">{m.kind}</p>
                              <p className="text-xs text-white/50">{fileLabel(m.filename)} · {formatSize(m.size_bytes)}</p>
                            </div>
                            <Button size="sm" variant="outline" disabled={downloading === m.id} onClick={() => download(m)} aria-label={`Download ${m.title}`}>
                              {downloading === m.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {d.unlocked && <Unlock size={16} className="hidden md:block text-primary/70 shrink-0 mt-1" aria-label="Unlocked" />}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Layout>
  );
};

export default CyberCourse;
