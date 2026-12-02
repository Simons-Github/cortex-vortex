import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock, LogIn, Plus, Search } from "lucide-react";
import { TopNav } from "@/components/TopNav";
import { LiveMasteryBadge } from "@/components/LiveMasteryBadge";
import { inkStyle } from "@/lib/ink";
import { AuthDialog } from "@/components/AuthDialog";
import { CreateTopicDialog } from "@/components/CreateTopicDialog";
import { PdfTopicBadge } from "@/components/TopicPdfCard";
import { difficulties, topics } from "@/lib/mock-data";
import { useMasteryStore } from "@/lib/mastery-store";
import { useAuth } from "@/lib/auth";
import { getMergedTopics, isSupabaseConfigured, type MergedTopic } from "@/lib/supabase";

export const Route = createFileRoute("/matrix")({
  head: () => ({
    meta: [
      { title: "Knowledge Matrix — Cortex Vortex" },
      {
        name: "description",
        content:
          "Every topic you are tracking, with mastery levels, decay and review status in one grid.",
      },
      { property: "og:title", content: "Knowledge Matrix — Cortex Vortex" },
      {
        property: "og:description",
        content: "Mastery levels and decay across all of your tracked topics.",
      },
    ],
  }),
  component: Matrix,
});

const DEMO_TOPICS: MergedTopic[] = topics.map((t) => ({ ...t, source: "demo" }));

function Matrix() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [difficulty, setDifficulty] = useState<string>("All");
  const { user } = useAuth();
  const isAuthed = Boolean(user);
  // Live-tracked scores (Supabase when signed in, localStorage otherwise) —
  // react-query's cache means this refreshes automatically after a quiz
  // completes elsewhere in the app, no full page reload required.
  const { getMastery } = useMasteryStore();

  // Custom topics only exist for signed-in users (RLS-scoped) — signed-out
  // visitors just see the built-in demo set, same as before this feature.
  const mergedTopicsQuery = useQuery({
    queryKey: ["merged-topics", user?.id],
    queryFn: () => getMergedTopics(user!.id),
    enabled: isAuthed && isSupabaseConfigured,
    staleTime: 15_000,
  });

  const allTopics: MergedTopic[] = mergedTopicsQuery.data ?? DEMO_TOPICS;

  // Derived from the live topic list (rather than the static mock-data
  // export) so a "Custom" category shows up in the filter automatically
  // once the learner has created at least one topic — existing demo
  // categories keep their original order ahead of it.
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(allTopics.map((t) => t.category)))],
    [allTopics],
  );

  const filtered = useMemo(
    () =>
      allTopics.filter(
        (t) =>
          (category === "All" || t.category === category) &&
          (difficulty === "All" || t.difficulty === difficulty) &&
          t.title.toLowerCase().includes(query.toLowerCase()),
      ),
    [allTopics, query, category, difficulty],
  );

  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="font-serif text-5xl text-foreground sm:text-7xl">Knowledge Matrix</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {filtered.length} of {allTopics.length} topics
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="relative flex-1">
            <Search className="absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topics"
              className="field w-full py-2.5 pl-7 pr-3 text-sm"
            />
          </div>
          <Select value={category} onChange={setCategory} options={categories} />
          <Select value={difficulty} onChange={setDifficulty} options={[...difficulties]} />
        </div>

        <div className="mt-8 divide-y divide-border border-y border-border">
          {filtered.map((t) => {
            const mastery = getMastery(t);
            return (
              <Link
                key={t.id}
                to="/study/$topicId"
                params={{ topicId: t.id }}
                className="group grid gap-3 py-6 sm:grid-cols-[1fr_13rem] sm:gap-8"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2
                      className="ink font-serif text-3xl leading-tight sm:text-4xl"
                      style={inkStyle(mastery)}
                    >
                      {t.title}
                    </h2>
                    {t.source === "custom" && <CustomTopicBadge />}
                    {t.pdf?.status === "ready" && <PdfTopicBadge />}
                  </div>
                  <p className="mt-2 line-clamp-2 max-w-xl text-sm text-muted-foreground">
                    {t.summary}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.category}, {t.difficulty}
                  </p>
                </div>

                <div className="text-xs text-muted-foreground sm:text-right">
                  <LiveMasteryBadge score={mastery} />
                  <p className="mt-1 text-sm text-foreground">{mastery}% mastery</p>
                  <p>Next review {t.nextReview}</p>
                  <div className="mt-3 h-px w-full bg-border">
                    <div
                      className="h-px bg-spark transition-[width] duration-700"
                      style={{ width: `${mastery}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
          {filtered.length === 0 && (
            <p className="py-6 text-sm text-muted-foreground">No topics match those filters.</p>
          )}
          <CreateTopicCard isAuthed={isAuthed} />
        </div>
      </main>
    </div>
  );
}

/** Small pill distinguishing a user-created topic from the app's built-in demo topics. */
function CustomTopicBadge() {
  return <span className="border border-spark/50 px-2 py-0.5 text-[11px] text-spark">Custom</span>;
}

/**
 * Entry point for the create-custom-topic flow. Always visible on the grid;
 * signed-out visitors see a sign-in prompt matching `SignInOverlay`'s visual
 * language elsewhere in the app instead of the dialog trigger.
 */
function CreateTopicCard({ isAuthed }: { isAuthed: boolean }) {
  if (!isAuthed) {
    return (
      <div className="flex flex-col items-start gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-3 font-serif text-2xl italic text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0" />
          Sign in to create your own custom topics
        </p>
        <AuthDialog
          trigger={
            <button className="btn-solid px-4 py-2 text-xs">
              <LogIn className="h-3.5 w-3.5" /> Sign in
            </button>
          }
        />
      </div>
    );
  }

  return (
    <CreateTopicDialog
      trigger={
        <button className="group flex w-full flex-col items-start gap-1 py-6 text-left">
          <span className="flex items-center gap-3 font-serif text-3xl italic text-spark">
            <Plus className="h-5 w-5" />
            Create new topic
          </span>
          <span className="text-sm text-muted-foreground">
            Start a 5-question round on anything you want to learn
          </span>
        </button>
      }
    />
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="field py-2.5 pr-3 text-sm sm:min-w-40"
    >
      {options.map((o) => (
        <option key={o} value={o} className="bg-card">
          {o}
        </option>
      ))}
    </select>
  );
}
