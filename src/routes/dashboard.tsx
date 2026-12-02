import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DecayVortex } from "@/components/DecayVortex";
import { TopNav } from "@/components/TopNav";
import { dashboardStats, topics } from "@/lib/mock-data";
import { liveDashboardStats, useMasteryStore } from "@/lib/mastery-store";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Cortex Vortex — Adaptive AI Learning Dashboard" },
      {
        name: "description",
        content:
          "Track knowledge decay, quiz yourself and keep mastery alive with Cortex Vortex, an adaptive AI learning companion.",
      },
      { property: "og:title", content: "Cortex Vortex — Adaptive AI Learning" },
      {
        property: "og:description",
        content: "Your live knowledge decay reading, adaptive quizzes and a full mastery matrix.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { getMastery, isLoading, isPureDemo } = useMasteryStore();
  const stats = useMemo(() => {
    // Pure first-visit demo: polished mock aggregates (never persisted).
    // Synced / local-with-history: live aggregates via the same getMastery path.
    if (isPureDemo) {
      return {
        decay: dashboardStats.decay,
        activeTopics: dashboardStats.activeTopics,
        masteryRetained: dashboardStats.masteryRetained,
        nextReview: dashboardStats.nextReview,
        nextTopicId: topics[0]?.id,
      };
    }
    return liveDashboardStats(topics, getMastery);
  }, [getMastery, isPureDemo]);
  const nextTopicId = stats.nextTopicId;

  return (
    <div className="min-h-screen bg-background">
      <TopNav />

      <main className="mx-auto flex max-w-6xl flex-col items-center px-5 pb-16 pt-8">
        <DecayVortex decay={stats.decay} loading={isLoading} />
        <p className="mt-1 font-serif text-2xl italic text-spark">Knowledge Decay</p>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row">
          {nextTopicId ? (
            <Link
              to="/study/$topicId"
              params={{ topicId: nextTopicId }}
              search={{ tab: "quiz" }}
              className="btn-solid px-9 py-3.5 text-sm"
            >
              Start Quiz
            </Link>
          ) : (
            <Link to="/matrix" className="btn-solid px-9 py-3.5 text-sm">
              Start Quiz
            </Link>
          )}
          <Link to="/matrix" className="btn-line px-9 py-3.5 text-sm">
            Knowledge Matrix
          </Link>
        </div>

        <p className="mt-10 w-full max-w-4xl border-t border-border pt-9 text-center font-serif text-2xl leading-relaxed text-foreground">
          You are holding on to <Figure>{isLoading ? "—" : `${stats.masteryRetained}%`}</Figure>{" "}
          across{" "}
          <Figure>
            {isLoading ? "—" : stats.activeTopics} {stats.activeTopics === 1 ? "topic" : "topics"}
          </Figure>
          . <NextReview value={isLoading ? null : stats.nextReview} />
        </p>
      </main>
    </div>
  );
}

/** `value` is "Due now", "No reviews yet" or a duration such as "14h". */
function NextReview({ value }: { value: string | null }) {
  if (value === null) {
    return (
      <>
        The next review is due <Figure>—</Figure>.
      </>
    );
  }
  if (value === "Due now") {
    return (
      <>
        The next review is due <Figure>now</Figure>.
      </>
    );
  }
  if (value === "No reviews yet") {
    return <>Take a quiz to schedule your first review.</>;
  }
  return (
    <>
      The next review is due in <Figure>{value}</Figure>.
    </>
  );
}

function Figure({ children }: { children: React.ReactNode }) {
  return <em className="text-spark">{children}</em>;
}
