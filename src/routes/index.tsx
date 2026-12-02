import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { AuthDialog } from "@/components/AuthDialog";
import { ErodingHeadline, type HeadlineLine } from "@/components/ErodingHeadline";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  component: Landing,
});

const HEADLINE: HeadlineLine[] = [
  { text: "Knowledge" },
  { text: "fades", className: "ml-[0.55em] italic" },
  { text: "quietly.", className: "ml-[1.1em] italic" },
];

function Landing() {
  const { user, isLoading } = useAuth();

  // Wait for the initial session lookup so signed-in visitors never see a
  // flash of marketing copy before landing on their dashboard.
  if (isLoading) {
    return <div className="min-h-screen bg-background" aria-hidden="true" />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      <header className="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
        <span className="font-serif text-xl italic text-foreground">Cortex Vortex</span>
        <AuthDialog />
      </header>

      <main className="relative flex flex-1 flex-col justify-center py-10">
        <div className="mx-auto w-full max-w-6xl px-5">
          <ErodingHeadline lines={HEADLINE} />
          <p className="relative mt-8 max-w-md text-base leading-relaxed text-muted-foreground">
            Cortex Vortex makes it visible. Track decay across every topic you've learned, then let
            adaptive AI explanations and quizzes bring it back before you forget for good.
          </p>
          <div className="relative mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/dashboard" className="btn-solid px-8 py-3 text-sm">
              Explore demo
            </Link>
            <AuthDialog
              trigger={<button className="btn-line px-8 py-3 text-sm font-medium">Sign in</button>}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
