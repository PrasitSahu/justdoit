import React, { useState, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Shield,
  Zap,
  Moon,
  Sun,
  Database,
  Plus,
  Play,
} from "lucide-react";

interface LandingProps {
  user?: { email: string; name: string; isGuest?: boolean } | null;
  onNavigateToHome?: () => void;
  onNavigateToLogin: () => void;
  onNavigateToSignup: () => void;
  onContinueAsGuest: () => void;
}

interface DemoTodo {
  id: number;
  text: string;
  is_completed: boolean;
  priority: "high" | "medium" | "low";
  tag: string;
}

interface Testimonial {
  id: string;
  name: string;
  role: string;
  company: string;
  content: string;
}

const TESTIMONIALS_COL_1: Testimonial[] = [
  {
    id: "t1",
    name: "Alex Mercer",
    role: "Senior Front-End Engineer",
    company: "Vercel",
    content:
      "The local-first IndexedDB synchronization is absolute magic. Initial loads feel like zero latency, and the Swiss-minimal UI is a breath of fresh air compared to typical bloated task boards.",
  },
  {
    id: "t2",
    name: "David Chen",
    role: "Full-Stack Lead",
    company: "Supabase",
    content:
      "A Chi-based REST backend combined with pgx pool database handlers ensures task updates complete in double-digit milliseconds. The JWT refresh rotation works beautifully behind the scenes.",
  },
  {
    id: "t3",
    name: "Marcus Aurelius",
    role: "Engineering Manager",
    company: "Stripe",
    content:
      "No trackers, no telemetry, no bloat. Just a blazing fast keyboard-friendly tool that does exactly what it says. JustDoIt is my new default organizer.",
  },
];

const TESTIMONIALS_COL_2: Testimonial[] = [
  {
    id: "t4",
    name: "Sarah Jenkins",
    role: "Product Designer",
    company: "Linear",
    content:
      "As someone obsessed with details, the dm-mono font rendering and Outfit headers are spot-on. The dark mode toggle is seamless, and there's no visual clutter whatsoever.",
  },
  {
    id: "t5",
    name: "Elena Rostova",
    role: "Tech Writer",
    company: "JetBrains",
    content:
      "I love that I can test the entire app in Guest Mode without creating an account. The IndexedDB transactions are bulletproof and persist across my browser restarts.",
  },
  {
    id: "t6",
    name: "Rajesh Kumar",
    role: "DevOps Engineer",
    company: "HashiCorp",
    content:
      "Setting up PostgreSQL connection pooling with Docker took 2 minutes. The backend is robust, the REST endpoints are clean, and the CORS headers are properly restricted.",
  },
];

const TESTIMONIALS_COL_3: Testimonial[] = [
  {
    id: "t7",
    name: "Chloe Vance",
    role: "Freelance UI Designer",
    company: "Self-employed",
    content:
      "The color swatch picker in the Tags Manager modal is fantastic. I can custom style my categories with transparent alpha-hex badges that map to the dark mode perfectly.",
  },
  {
    id: "t8",
    name: "Simon de Beauvoir",
    role: "Founder",
    company: "TaskFlow",
    content:
      "Our team switched to JustDoIt for quick task tracking. Having the local-first option with zero network lag during sprints is a game changer. Exceptional execution.",
  },
  {
    id: "t9",
    name: "Taro Tanaka",
    role: "QA Architect",
    company: "Sony",
    content:
      "Tested the silent JWT access token refresh rotation with short lifespans. The frontend handles token expiration events seamlessly, retrying requests without bothering the user.",
  },
];

export const Landing: React.FC<LandingProps> = ({
  user,
  onNavigateToHome,
  onNavigateToLogin,
  onNavigateToSignup,
  onContinueAsGuest,
}) => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return window.document.documentElement.classList.contains("dark");
  });

  const col1 = useMemo(
    () => [...TESTIMONIALS_COL_1, ...TESTIMONIALS_COL_1],
    [],
  );
  const col2 = useMemo(
    () => [...TESTIMONIALS_COL_2, ...TESTIMONIALS_COL_2],
    [],
  );
  const col3 = useMemo(
    () => [...TESTIMONIALS_COL_3, ...TESTIMONIALS_COL_3],
    [],
  );

  // Demo Interactive State
  const [demoTodos, setDemoTodos] = useState<DemoTodo[]>([
    {
      id: 1,
      text: "Explore the interactive landing page",
      is_completed: true,
      priority: "high",
      tag: "Design",
    },
    {
      id: 2,
      text: "Toggle this checkbox to see progress update",
      is_completed: false,
      priority: "medium",
      tag: "Interactive",
    },
    {
      id: 3,
      text: "Configure a custom tag with Outfit typography",
      is_completed: false,
      priority: "low",
      tag: "Swiss",
    },
    {
      id: 4,
      text: "Activate dark mode preview above",
      is_completed: false,
      priority: "medium",
      tag: "Aesthetics",
    },
  ]);

  const [newDemoText, setNewDemoText] = useState("");
  const [selectedDemoFilter, setSelectedDemoFilter] = useState<string>("All");

  const toggleDarkMode = () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    const root = window.document.documentElement;
    if (nextMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  };

  const handleToggleDemoTodo = (id: number) => {
    setDemoTodos((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, is_completed: !t.is_completed } : t,
      ),
    );
  };

  const handleAddDemoTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDemoText.trim()) return;
    const newTodo: DemoTodo = {
      id: Date.now(),
      text: newDemoText.trim(),
      is_completed: false,
      priority: Math.random() > 0.5 ? "high" : "medium",
      tag: "Custom",
    };
    setDemoTodos((prev) => [...prev, newTodo]);
    setNewDemoText("");
  };

  const completionPercentage = useMemo(() => {
    if (demoTodos.length === 0) return 0;
    const completed = demoTodos.filter((t) => t.is_completed).length;
    return Math.round((completed / demoTodos.length) * 100);
  }, [demoTodos]);

  const filteredDemoTodos = useMemo(() => {
    if (selectedDemoFilter === "All") return demoTodos;
    if (selectedDemoFilter === "Active")
      return demoTodos.filter((t) => !t.is_completed);
    return demoTodos.filter((t) => t.is_completed);
  }, [demoTodos, selectedDemoFilter]);

  const getPriorityColor = (priority: "high" | "medium" | "low") => {
    if (priority === "high") return "bg-red-500";
    if (priority === "medium") return "bg-yellow-500";
    return "bg-blue-500";
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0c0c0e] text-[#1c1c1e] dark:text-neutral-100 font-sans transition-colors duration-500 relative overflow-hidden">
      <Helmet>
        <title>JustDoIt</title>
        <meta
          name="description"
          content="Organize your tasks justdoit. Featuring local-first browser persistence, dark mode ambient glows"
        />
        <meta
          property="og:title"
          content="JustDoIt | Premium Minimalist Todo & Workspace"
        />
        <meta
          property="og:description"
          content="Organize your tasks with ultimate Swiss minimalist precision. Featuring local-first browser persistence, dark mode ambient glows, and secure JWT-powered cloud workspace syncing."
        />
        <meta property="og:type" content="website" />
      </Helmet>
      {/* Decorative background grid and blurs */}
      <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-40 z-0" />

      {/* Top glowing ambient lights */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[60%] rounded-full bg-indigo-200/40 dark:bg-indigo-950/20 blur-[120px] pointer-events-none z-0" />
      <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[60%] rounded-full bg-violet-200/30 dark:bg-purple-950/10 blur-[120px] pointer-events-none z-0" />

      {/* HEADER / NAVIGATION */}
      <header className="relative z-10 max-w-7xl mx-auto px-6 py-5 flex items-center justify-between border-b border-neutral-200/50 dark:border-neutral-800/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#4f46e5] dark:bg-[#818cf8] flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
            <CheckCircle2 className="h-4.5 w-4.5 stroke-[3]" />
          </div>
          <span className="text-xl font-bold tracking-tight">
            Just<span className="text-[#4f46e5] dark:text-[#818cf8]">DoIt</span>
          </span>
        </div>

        <nav className="flex items-center gap-3">
          <button
            onClick={toggleDarkMode}
            className="p-2.5 hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 border border-transparent hover:border-neutral-200 dark:hover:border-neutral-800/80 rounded-xl transition cursor-pointer"
            title="Toggle Theme Preview"
          >
            {darkMode ? (
              <Sun className="h-4.5 w-4.5" />
            ) : (
              <Moon className="h-4.5 w-4.5" />
            )}
          </button>

          {user ? (
            <button
              onClick={onNavigateToHome}
              className="px-4 py-2 text-sm font-medium bg-[#4f46e5] dark:bg-[#818cf8] text-white dark:text-neutral-950 hover:bg-[#4338ca] dark:hover:bg-[#9fa8f9] rounded-xl shadow-sm transition cursor-pointer flex items-center gap-1.5"
            >
              Go to Dashboard
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <>
              <button
                onClick={onNavigateToLogin}
                className="px-4 py-2 text-sm font-medium hover:text-[#4f46e5] dark:hover:text-[#818cf8] transition cursor-pointer"
              >
                Sign In
              </button>

              <button
                onClick={onNavigateToSignup}
                className="px-4 py-2 text-sm font-medium bg-[#4f46e5] dark:bg-[#818cf8] text-white dark:text-neutral-950 hover:bg-[#4338ca] dark:hover:bg-[#9fa8f9] rounded-xl shadow-sm transition cursor-pointer"
              >
                Get Started
              </button>
            </>
          )}
        </nav>
      </header>

      {/* HERO SECTION */}
      <main className="relative z-10 max-w-7xl mx-auto px-6 pt-16 pb-24 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
        {/* Left column: Text Content */}
        <div className="lg:col-span-5 flex flex-col gap-6 text-left">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#4f46e5]/10 dark:bg-[#818cf8]/10 text-[#4f46e5] dark:text-[#818cf8] text-xs font-mono font-bold w-fit border border-indigo-200/30 dark:border-indigo-800/30">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            INTRODUCING JUSTDOIT
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.1] font-sans">
            Organize <br />
            your chaos. <br />
            <span className="bg-gradient-to-r from-[#4f46e5] to-[#818cf8] bg-clip-text text-transparent">
              Just Do It.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-400 font-sans leading-relaxed max-w-md">
            A premium, high-speed task organizer styled with Swiss design
            aesthetics. Blazing fast Cloud REST sync for accounts, paired with
            transaction-safe IndexedDB storage for offline guests.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 mt-2">
            {user ? (
              <button
                onClick={onNavigateToHome}
                className="px-6 py-3.5 bg-[#4f46e5] hover:bg-[#4338ca] dark:bg-[#818cf8] dark:hover:bg-[#9fa8f9] text-white dark:text-neutral-950 font-medium rounded-xl text-sm transition duration-300 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/10 cursor-pointer group"
              >
                Go to Dashboard
                <ArrowRight className="h-4.5 w-4.5 group-hover:translate-x-1 transition duration-200" />
              </button>
            ) : (
              <>
                <button
                  onClick={onNavigateToSignup}
                  className="px-6 py-3.5 bg-[#4f46e5] hover:bg-[#4338ca] dark:bg-[#818cf8] dark:hover:bg-[#9fa8f9] text-white dark:text-neutral-950 font-medium rounded-xl text-sm transition duration-300 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/10 cursor-pointer group"
                >
                  Start Planning Now
                  <ArrowRight className="h-4.5 w-4.5 group-hover:translate-x-1 transition duration-200" />
                </button>

                <button
                  onClick={onContinueAsGuest}
                  className="px-6 py-3.5 bg-white hover:bg-neutral-50 dark:bg-neutral-900 dark:hover:bg-neutral-850 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 font-medium rounded-xl text-sm transition duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  Explore as Guest
                  <Play className="h-3.5 w-3.5 fill-current opacity-80" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-6 mt-6 border-t border-neutral-200/50 dark:border-neutral-800/50 pt-6">
            <div>
              <div className="text-xl font-bold font-mono">100ms</div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400 uppercase tracking-wider font-medium">
                Local Query Latency
              </div>
            </div>
            <div className="h-8 border-r border-neutral-200 dark:border-neutral-800" />
            <div>
              <div className="text-xl font-bold font-mono">100%</div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400 uppercase tracking-wider font-medium">
                Offline Isolated
              </div>
            </div>
            <div className="h-8 border-r border-neutral-200 dark:border-neutral-800" />
            <div>
              <div className="text-xl font-bold font-mono">Zero</div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400 uppercase tracking-wider font-medium">
                Telemetry Tracker
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Interactive UI Sandbox Mockup */}
        <div className="lg:col-span-7 relative">
          <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 to-purple-500/10 blur-3xl opacity-60 rounded-3xl" />

          {/* Main Mockup Box */}
          <div className="relative bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl shadow-2xl p-6 transition duration-500 flex flex-col gap-5 overflow-hidden">
            {/* Mockup Header */}
            <div className="flex items-center justify-between border-b border-neutral-200/80 dark:border-neutral-800/80 pb-4">
              <div className="flex items-center gap-3">
                {/* Simulated window circles */}
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400/80" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400/80" />
                  <div className="w-3 h-3 rounded-full bg-green-400/80" />
                </div>
                <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-800" />
                <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 uppercase tracking-wider font-bold">
                  Interactive Preview Sandbox
                </span>
              </div>

              {/* Progress Capsule */}
              <div className="flex items-center gap-2 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/50 dark:border-neutral-800/50 px-3 py-1 rounded-full text-[10px] font-mono">
                <div className="w-10 h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#4f46e5] dark:bg-[#818cf8] transition-all duration-300"
                    style={{ width: `${completionPercentage}%` }}
                  />
                </div>
                <span>{completionPercentage}% done</span>
              </div>
            </div>

            {/* Sandbox Input Form */}
            <form onSubmit={handleAddDemoTodo} className="flex gap-2">
              <input
                type="text"
                placeholder="Type a task and hit Enter to test sandbox..."
                value={newDemoText}
                onChange={(e) => setNewDemoText(e.target.value)}
                className="flex-grow px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:outline-none focus:border-[#4f46e5] dark:focus:border-[#818cf8] text-[#1c1c1e] dark:text-neutral-200 transition"
              />
              <button
                type="submit"
                aria-label="Add sandbox task"
                className="p-2.5 bg-[#4f46e5] dark:bg-[#818cf8] text-white dark:text-neutral-950 hover:bg-[#4338ca] dark:hover:bg-[#9fa8f9] rounded-xl transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            {/* Sandbox Filter Bar */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {["All", "Active", "Completed"].map((filter) => (
                <button
                  key={filter}
                  onClick={() => setSelectedDemoFilter(filter)}
                  className={`px-3 py-1 text-[11px] font-mono font-medium rounded-full border transition cursor-pointer ${
                    selectedDemoFilter === filter
                      ? "bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-white"
                      : "bg-neutral-50 border-neutral-200 text-neutral-500 dark:bg-neutral-950 dark:border-neutral-800 dark:text-neutral-400 hover:border-neutral-300 dark:hover:border-neutral-700"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            {/* Sandbox Todo Items */}
            <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
              {filteredDemoTodos.map((todo) => (
                <div
                  key={todo.id}
                  onClick={() => handleToggleDemoTodo(todo.id)}
                  className="p-3 bg-neutral-50 dark:bg-neutral-950/40 border border-neutral-200/80 dark:border-neutral-800/80 rounded-xl hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-200 flex items-center justify-between cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    {/* Circle Checkbox */}
                    <div className="flex-shrink-0">
                      {todo.is_completed ? (
                        <CheckCircle2 className="h-4.5 w-4.5 text-[#4f46e5] dark:text-[#818cf8] fill-[#4f46e5]/10 dark:fill-[#818cf8]/10" />
                      ) : (
                        <div className="h-4.5 w-4.5 rounded-full border border-neutral-300 dark:border-neutral-700 group-hover:border-neutral-500 dark:group-hover:border-neutral-500 transition" />
                      )}
                    </div>
                    <span
                      className={`text-xs text-left ${todo.is_completed ? "line-through text-neutral-400 dark:text-neutral-500" : "text-[#1c1c1e] dark:text-neutral-250"}`}
                    >
                      {todo.text}
                    </span>
                  </div>

                  {/* Priority Indicator & Tag */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-neutral-200/50 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                      #{todo.tag}
                    </span>
                    <div
                      className={`w-1.5 h-6 rounded-full ${getPriorityColor(todo.priority)}`}
                    />
                  </div>
                </div>
              ))}

              {filteredDemoTodos.length === 0 && (
                <div className="text-center py-6 text-xs text-neutral-400 dark:text-neutral-500 font-mono">
                  No tasks matches the filter.
                </div>
              )}
            </div>
          </div>

          {/* Floater Badge (AI Tip) */}
          <div
            className="absolute bottom-[-20px] right-[-10px] bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl p-4 shadow-xl flex items-start gap-3 max-w-[240px] z-20 animate-bounce pointer-events-none"
            style={{ animationDuration: "4s" }}
          >
            <div className="p-2 rounded-xl bg-violet-100 dark:bg-violet-950/50 text-[#818cf8]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold font-sans">
                AI Workspace Summary
              </div>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono mt-0.5">
                "You have {demoTodos.filter((t) => !t.is_completed).length}{" "}
                pending tasks. High priority task is overdue."
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* FEATURE GRID SECTION */}
      <section className="relative z-10 border-t border-neutral-200/50 dark:border-neutral-800/50 bg-white/40 dark:bg-[#16161a]/10 py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Engineered for Performance and Security
            </h2>
            <p className="text-sm sm:text-base text-neutral-500 dark:text-neutral-400 mt-2 font-mono">
              Everything you need, built to high performance standards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Feature 1 */}
            <div className="p-6 bg-white dark:bg-[#16161a] border border-neutral-200/60 dark:border-neutral-800/80 rounded-2xl text-left hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-300 flex flex-col gap-4">
              <div className="p-3 rounded-xl bg-indigo-500/10 text-[#4f46e5] dark:text-[#818cf8] w-fit">
                <Database className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold">Local-First (Guest Mode)</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed font-mono">
                Store and retrieve task data instantly inside browser-native
                IndexedDB. Zero network requests, 100% private.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-6 bg-white dark:bg-[#16161a] border border-neutral-200/60 dark:border-neutral-800/80 rounded-2xl text-left hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-300 flex flex-col gap-4">
              <div className="p-3 rounded-xl bg-violet-500/10 text-violet-500 w-fit">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold">Cloud REST API Sync</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed font-mono">
                Create an account to automatically sync data to the
                high-performance Go Chi + PostgreSQL backend in real-time.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-6 bg-white dark:bg-[#16161a] border border-neutral-200/60 dark:border-neutral-800/80 rounded-2xl text-left hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-300 flex flex-col gap-4">
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500 w-fit">
                <Shield className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold">JWT Session Security</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed font-mono">
                Stateless token authentication with automated 15-minute access
                token rotation and secure refresh token storage.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-6 bg-white dark:bg-[#16161a] border border-neutral-200/60 dark:border-neutral-800/80 rounded-2xl text-left hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-300 flex flex-col gap-4">
              <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500 w-fit">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold">Swiss Minimal Layout</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed font-mono">
                Designed to minimize cognitive load. Hairline borders,Outfit
                headers, and custom theme switches.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS SECTION */}
      <section className="relative z-10 border-t border-neutral-200/50 dark:border-neutral-800/50 py-24 overflow-hidden">
        {/* Background Grid Pattern under Testimonials */}
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none opacity-25 z-0" />

        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-100 dark:bg-violet-950/40 text-violet-600 dark:text-[#818cf8] text-[10px] font-mono font-bold tracking-wide uppercase border border-violet-200/30 dark:border-violet-850/30 mb-3">
              Developer Reviews
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Trusted by Builders and Creators
            </h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2 font-mono">
              See how engineers and designers organize their schedules with
              JustDoIt.
            </p>
          </div>

          {/* Scrolling columns container */}
          <div className="relative h-[560px] overflow-hidden">
            {/* Top and Bottom Fading Masks */}
            <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-b from-[#f5f5f7] to-transparent dark:from-[#0c0c0e] pointer-events-none z-20" />
            <div className="absolute bottom-0 left-0 w-full h-24 bg-gradient-to-t from-[#f5f5f7] to-transparent dark:from-[#0c0c0e] pointer-events-none z-20" />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-full">
              {/* Column 1 */}
              <div className="flex flex-col h-full overflow-hidden">
                <div className="flex flex-col gap-6 animate-scroll-up-slow">
                  {col1.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="p-6 bg-white dark:bg-[#16161a] border border-neutral-200/60 dark:border-neutral-800/80 rounded-2xl text-left shadow-sm flex flex-col gap-4 group hover:border-[#4f46e5]/50 dark:hover:border-[#818cf8]/50 transition duration-300"
                    >
                      <p className="text-xs text-neutral-600 dark:text-neutral-350 leading-relaxed font-mono">
                        "{item.content}"
                      </p>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-950/50 text-[#4f46e5] dark:text-[#818cf8] flex items-center justify-center font-bold text-xs uppercase tracking-wide">
                          {item.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                            {item.name}
                          </h4>
                          <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono mt-0.5">
                            {item.role} @ {item.company}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Column 2 */}
              <div className="flex flex-col h-full overflow-hidden">
                <div className="flex flex-col gap-6 animate-scroll-up-medium">
                  {col2.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="p-6 bg-white dark:bg-[#16161a] border border-neutral-200/60 dark:border-neutral-800/80 rounded-2xl text-left shadow-sm flex flex-col gap-4 group hover:border-[#4f46e5]/50 dark:hover:border-[#818cf8]/50 transition duration-300"
                    >
                      <p className="text-xs text-neutral-600 dark:text-neutral-350 leading-relaxed font-mono">
                        "{item.content}"
                      </p>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-950/50 text-violet-600 dark:text-[#818cf8] flex items-center justify-center font-bold text-xs uppercase tracking-wide">
                          {item.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                            {item.name}
                          </h4>
                          <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono mt-0.5">
                            {item.role} @ {item.company}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Column 3 */}
              <div className="flex flex-col h-full overflow-hidden">
                <div className="flex flex-col gap-6 animate-scroll-up-fast">
                  {col3.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="p-6 bg-white dark:bg-[#16161a] border border-neutral-200/60 dark:border-neutral-800/80 rounded-2xl text-left shadow-sm flex flex-col gap-4 group hover:border-[#4f46e5]/50 dark:hover:border-[#818cf8]/50 transition duration-300"
                    >
                      <p className="text-xs text-neutral-600 dark:text-neutral-350 leading-relaxed font-mono">
                        "{item.content}"
                      </p>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs uppercase tracking-wide">
                          {item.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                            {item.name}
                          </h4>
                          <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono mt-0.5">
                            {item.role} @ {item.company}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-neutral-200/50 dark:border-neutral-800/50 py-12 max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#4f46e5] dark:bg-[#818cf8] flex items-center justify-center text-white">
            <CheckCircle2 className="h-3 w-3 stroke-[3]" />
          </div>
          <span className="text-sm font-bold tracking-tight">JustDoIt</span>
        </div>

        <span className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
          © {new Date().getFullYear()} JustDoIt Organizer. Engineered for speed
          and simplicity.
        </span>

        <div className="flex gap-4">
          <button
            onClick={onNavigateToLogin}
            className="text-xs text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition cursor-pointer"
          >
            Terms
          </button>
          <button
            onClick={onNavigateToSignup}
            className="text-xs text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition cursor-pointer"
          >
            Privacy
          </button>
        </div>
      </footer>
    </div>
  );
};
