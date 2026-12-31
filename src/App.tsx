import { lazy, Suspense } from "react";
import PageLoader from "@/components/PageLoader";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { usePageTracking } from "@/hooks/use-page-tracking";
import SeoHead from "@/components/SeoHead";

const Index = lazy(() => import("./pages/Index"));
const Courses = lazy(() => import("./pages/Courses"));
const Services = lazy(() => import("./pages/Services"));
const About = lazy(() => import("./pages/About"));
const Privacy = lazy(() => import("./pages/Legal").then(m => ({ default: m.Privacy })));
const Terms = lazy(() => import("./pages/Legal").then(m => ({ default: m.Terms })));
const Contact = lazy(() => import("./pages/Contact"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Messages = lazy(() => import("./pages/Messages"));
const Chat = lazy(() => import("./pages/Chat"));
const Settings = lazy(() => import("./pages/Settings"));
const CourseDetail = lazy(() => import("./pages/CourseDetail"));
const MentorProfile = lazy(() => import("./pages/MentorProfile"));
const MentorDashboard = lazy(() => import("./pages/MentorDashboard"));
const MyLearning = lazy(() => import("./pages/MyLearning"));
const MyPayments = lazy(() => import("./pages/MyPayments"));
const PaymentDocument = lazy(() => import("./pages/PaymentDocument"));
const AdminFinance = lazy(() => import("./pages/admin/AdminFinance"));
const AdminCommunications = lazy(() => import("./pages/admin/AdminCommunications"));
const AdminContent = lazy(() => import("./pages/admin/AdminContent"));
const Mentors = lazy(() => import("./pages/Mentors"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminCourses = lazy(() => import("./pages/admin/AdminCourses"));
const AdminMentors = lazy(() => import("./pages/admin/AdminMentors"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminEnrollments = lazy(() => import("./pages/admin/AdminEnrollments"));
const AdminCohorts = lazy(() => import("./pages/admin/AdminCohorts"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories"));
const AdminProgrammes = lazy(() => import("./pages/admin/AdminProgrammes"));
const AdminEnquiries = lazy(() => import("./pages/admin/AdminEnquiries"));
const AdminArticles = lazy(() => import("./pages/admin/AdminArticles"));
const AdminArticleEditor = lazy(() => import("./pages/admin/AdminArticleEditor"));
const AdminCourseResources = lazy(() => import("./pages/admin/AdminCourseResources"));
const AdminResources = lazy(() => import("./pages/admin/AdminResources"));
const AdminCertificates = lazy(() => import("./pages/admin/AdminCertificates"));
const AdminCybersecurityInterests = lazy(() => import("./pages/admin/AdminCybersecurityInterests"));
const AdminMentorDetail = lazy(() => import("./pages/admin/AdminMentorDetail"));
const Blog = lazy(() => import("./pages/Blog"));
const ArticleReader = lazy(() => import("./pages/ArticleReader"));
const MentorArticles = lazy(() => import("./pages/MentorArticles"));
const TrainingCalendar = lazy(() => import("./pages/TrainingCalendar"));
const CorporateTraining = lazy(() => import("./pages/CorporateTraining"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const VerifyCertificate = lazy(() => import("./pages/VerifyCertificate"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const Pay = lazy(() => import("./pages/Pay").then(m => ({ default: m.Pay })));
const PayThanks = lazy(() => import("./pages/Pay").then(m => ({ default: m.PayThanks })));
const Cybersecurity = lazy(() => import("./pages/Cybersecurity"));
const AdminCyberCourse = lazy(() => import("./pages/admin/AdminCyberCourse"));
const ProgrammeRegister = lazy(() => import("./pages/ProgrammeRegister"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,            // show cached data instantly and refresh quietly in the background
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function AppRoutes() {
  usePageTracking();
  return (
    <>
      <SeoHead />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/services" element={<Services />} />
          <Route path="/about" element={<About />} />
          <Route path="/about-htb" element={<Navigate to="/about#htb-consult" replace />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/verify" element={<VerifyCertificate />} />
          <Route path="/verify/:code" element={<VerifyCertificate />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/course/:id" element={<CourseDetail />} />
          <Route path="/mentor/:id" element={<MentorProfile />} />
          <Route path="/mentor-dashboard" element={<MentorDashboard />} />
          <Route path="/my-learning" element={<MyLearning />} />
          <Route path="/my-payments" element={<MyPayments />} />
          <Route path="/document/:id" element={<PaymentDocument />} />
          <Route path="/mentors" element={<Mentors />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/analytics" element={<AdminAnalytics />} />
          <Route path="/admin/courses" element={<AdminCourses />} />
          <Route path="/admin/resources" element={<AdminResources />} />
          <Route path="/admin/certificates" element={<AdminCertificates />} />
          <Route path="/admin/cybersecurity-interests" element={<AdminCybersecurityInterests />} />
          <Route path="/admin/cybersecurity-course" element={<AdminCyberCourse />} />
          <Route path="/admin/courses/:courseId/resources" element={<AdminCourseResources />} />
          <Route path="/admin/programmes" element={<AdminProgrammes />} />
          <Route path="/admin/enquiries" element={<AdminEnquiries />} />
          <Route path="/admin/categories" element={<AdminCategories />} />
          <Route path="/admin/mentors" element={<AdminMentors />} />
          <Route path="/admin/mentors/:id" element={<AdminMentorDetail />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/enrollments" element={<AdminEnrollments />} />
          <Route path="/admin/cohorts" element={<AdminCohorts />} />
          <Route path="/admin/finance" element={<AdminFinance />} />
          <Route path="/admin/communications" element={<AdminCommunications />} />
          <Route path="/admin/content" element={<AdminContent />} />
          <Route path="/admin/articles" element={<AdminArticles />} />
          <Route path="/admin/articles/:id" element={<AdminArticleEditor />} />
          <Route path="/mentor/articles" element={<MentorArticles />} />
          <Route path="/mentor/articles/:id" element={<AdminArticleEditor />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<ArticleReader />} />
          <Route path="/training-calendar" element={<TrainingCalendar />} />
          <Route path="/corporate-training" element={<CorporateTraining />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/pay" element={<Pay />} />
          <Route path="/pay/thanks" element={<PayThanks />} />
          <Route path="/cybersecurity" element={<Cybersecurity />} />
          <Route path="/programmes/:slug/register" element={<ProgrammeRegister />} />
          {/* Retired pages: old links and bookmarks keep working */}
          <Route path="/explore" element={<Navigate to="/courses" replace />} />
          <Route path="/saved" element={<Navigate to="/dashboard" replace />} />
          <Route path="/emails" element={<Navigate to="/notifications" replace />} />
          <Route path="/sessions" element={<Navigate to="/my-learning" replace />} />
          <Route path="/onboarding" element={<Navigate to="/dashboard" replace />} />
          <Route path="/admin/payments" element={<Navigate to="/admin/finance" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
