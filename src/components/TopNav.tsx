import { Link, useCanGoBack, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { Settings, Flame, Cloud, HardDrive, LogOut, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AuthDialog } from "@/components/AuthDialog";
import { useAuth } from "@/lib/auth";
import { useMasteryStore } from "@/lib/mastery-store";

const gearClassName =
  "flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-spark";

export function TopNav() {
  const navigate = useNavigate();
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const canGoBack = useCanGoBack();
  const { user, signOut, isSupabaseConfigured } = useAuth();
  const { mode, streakCount } = useMasteryStore();
  const onSettings = pathname === "/settings";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <span className="whitespace-nowrap font-serif text-lg italic leading-none text-foreground sm:text-xl">
            Cortex Vortex
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Flame className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap text-foreground">
              {streakCount} <span className="max-sm:sr-only">Day Streak</span>
            </span>
          </div>

          <span
            title={
              mode === "synced"
                ? "Mastery and streak are synced to your account."
                : "Mastery and streak are stored on this device only — sign in to sync."
            }
            className={`hidden items-center gap-1.5 text-xs md:flex ${
              mode === "synced" ? "text-spark" : "text-muted-foreground"
            }`}
          >
            {mode === "synced" ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <HardDrive className="h-3.5 w-3.5" />
            )}
            {mode === "synced" ? "Synced to your account" : "Using local storage"}
          </span>

          {!user && (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap max-sm:sr-only">Exit demo</span>
            </Link>
          )}

          {user ? (
            <button
              onClick={async () => {
                await signOut();
                toast.info("Signed out — mastery will be tracked locally on this device.");
                void navigate({ to: "/" });
              }}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
              title={user.email ?? undefined}
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          ) : (
            isSupabaseConfigured && <AuthDialog />
          )}

          {onSettings ? (
            <a
              href="/dashboard"
              className={gearClassName}
              aria-label="Close settings"
              title="Close settings"
              onClick={(event) => {
                if (!canGoBack) return;
                event.preventDefault();
                router.history.back();
              }}
            >
              <Settings className="h-4 w-4" />
            </a>
          ) : (
            <Link to="/settings" className={gearClassName} aria-label="Settings">
              <Settings className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
