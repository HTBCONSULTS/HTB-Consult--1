import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface Banner { id: string; title: string; body: string; cta_label: string; cta_link: string }
export interface Faq { id: string; question: string; answer: string }
export interface Announcement { id: string; title: string; body: string; link: string; created_at: string }
export interface Testimonial { id: string; quote: string; author: string; role: string }

const options = { staleTime: 5 * 60_000, retry: 1 } as const;
export const useBanners = () => useQuery({ queryKey: ["content", "banners"], queryFn: () => api.get<Banner[]>("/api/content/banners"), ...options });
export const useFaqs = () => useQuery({ queryKey: ["content", "faqs"], queryFn: () => api.get<Faq[]>("/api/content/faqs"), ...options });
export const useAnnouncements = () => useQuery({ queryKey: ["content", "announcements"], queryFn: () => api.get<Announcement[]>("/api/content/announcements"), ...options });
export const useTestimonials = () => useQuery({ queryKey: ["content", "testimonials"], queryFn: () => api.get<Testimonial[]>("/api/content/testimonials"), ...options });
export const useSiteSettings = () => useQuery({ queryKey: ["content", "settings"], queryFn: () => api.get<Record<string, string>>("/api/content/settings"), ...options });
