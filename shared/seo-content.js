export const SITE_ORIGIN = "https://academy.htbconsults.com";
export const SOCIAL_IMAGE_URL = `${SITE_ORIGIN}/images/htb-academy-social.jpg`;

export function makePageTitle(title) {
  const suffix = " | HTB Academy";
  const value = String(title || "HTB Academy").trim();
  const titleLimit = 60 - suffix.length;
  const concise = value.length > titleLimit ? `${value.slice(0, titleLimit - 1).trimEnd()}…` : value;
  return `${concise}${suffix}`;
}

export function publishedCoursesInDisplayOrder(courses = []) {
  if (!Array.isArray(courses)) return [];
  return courses
    .filter((course) => course?.id && typeof course.title === "string" && course.title.trim() && course.published !== false)
    .sort((a, b) => {
      const numberFromTitle = (title) => {
        const match = String(title).match(/\d+/);
        return match ? Number(match[0]) : Infinity;
      };
      return numberFromTitle(a.title) - numberFromTitle(b.title);
    });
}

export function courseListSchema(courses = []) {
  const publicCourses = publishedCoursesInDisplayOrder(courses);
  if (publicCourses.length < 3) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: publicCourses.map((course, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${SITE_ORIGIN}/course/${encodeURIComponent(String(course.id))}`,
    })),
  };
}

export const SEO_PAGES = {
  "/": {
    title: "HTB Academy | Professional Skills & Workforce Development",
    description: "Practical professional training across business analysis, cybersecurity, agile delivery, AI, leadership, and process improvement and change.",
    h1: "Build capability for the future of work",
    intro: "HTB Academy is a professional skills and workforce development academy. Build skills. Grow mindset. Create impact.",
  },
  "/courses": {
    title: "Professional Skills Courses | HTB Academy",
    description: "Explore HTB Academy courses and upcoming programmes across six disciplines, from business analysis and cybersecurity to AI, leadership and change.",
    h1: "Practical Training for Professional Growth",
    intro: "Browse available courses and upcoming programmes across business analysis, cybersecurity, agile and project delivery, AI, leadership, and process improvement and change.",
  },
  "/services": {
    title: "Learning Pathways | HTB Academy",
    description: "See how HTB Academy learning pathways take you from foundation to professional impact in any of its six training disciplines.",
    h1: "Learning Pathways for Professional Growth",
    intro: "Choose a structured pathway that matches your experience, builds practical capability and helps you apply your learning in real work.",
  },
  "/training-calendar": {
    title: "Training Calendar 2027 | HTB Academy",
    description: "Confirmed HTB Academy cohort dates, durations, session times and fees, plus the planned 2027 programme catalogue across six disciplines.",
    h1: "Training Calendar",
    intro: "Confirmed cohorts show their dates, duration, session times and fees. Programmes still being scheduled are listed as upcoming; register your interest to hear first.",
  },
  "/corporate-training": {
    title: "Corporate & Institutional Training | HTB Academy",
    description: "Tailored training for businesses, schools, colleges and organisations across six disciplines. Send a structured training enquiry to HTB Academy.",
    h1: "Corporate and Institutional Training",
    intro: "HTB Academy designs practical training for businesses, schools, colleges and other organisations, delivered live online, on site or hybrid.",
  },
  "/about": {
    title: "Why HTB Academy | Our Learning Approach",
    description: "Learn how HTB Academy combines practical training, structured pathways and professional guidance across six disciplines to build workplace capability.",
    h1: "Why HTB Academy",
    intro: "We help individuals and organisations build practical skills, confidence and capability through structured, industry-informed learning.",
  },
  "/contact": {
    title: "Contact HTB Academy | Course & Training Enquiries",
    description: "Contact HTB Academy about courses, learning pathways, registration and professional training for your team or organisation.",
    h1: "Contact HTB Academy",
    intro: "Talk to our team about course options, learning pathways and training enquiries.",
  },
  "/blog": {
    title: "Insights, Guides & Updates | HTB Academy",
    description: "Read practical insights, guides and updates on professional skills, project delivery, cybersecurity, AI, leadership and change from HTB Academy.",
    h1: "Insights, Guides and Updates",
    intro: "Explore articles and practical guidance from the HTB Academy team and contributors.",
  },
  "/mentors": {
    title: "Meet Our Industry Mentors | HTB Academy",
    description: "Meet the industry mentors helping HTB Academy learners develop practical skills and confidence for professional roles.",
    h1: "Learn with Industry Mentors",
    intro: "Build your capability with guidance from experienced professionals and mentors.",
  },
  "/cybersecurity": {
    title: "Cybersecurity Bootcamp | HTB Academy",
    description: "A practical five-day cybersecurity bootcamp for beginners and career changers: protect devices and networks, spot threats and respond to incidents.",
    h1: "Cybersecurity Bootcamp",
    intro: "Five practical days of guided learning for beginners and career changers exploring their first role in cybersecurity.",
  },
  "/privacy": {
    title: "Privacy Policy | HTB Academy",
    description: "How HTB Academy collects, uses and protects your personal data.",
    h1: "Privacy Policy",
    intro: "How we collect, use and protect your personal data.",
  },
  "/terms": {
    title: "Terms & Conditions | HTB Academy",
    description: "The terms that apply when you use the HTB Academy website and enrol on our courses.",
    h1: "Terms & Conditions",
    intro: "The terms that apply when you use our website and enrol on our courses.",
  },
};

export const PRIVATE_ROUTE_PREFIXES = [
  "/admin", "/dashboard", "/profile", "/notifications", "/emails", "/messages",
  "/chat", "/saved", "/settings", "/mentor-dashboard", "/my-learning", "/onboarding",
  "/mentor/articles", "/auth", "/reset-password", "/verify-email", "/payment",
  "/explore", "/sessions",
];
