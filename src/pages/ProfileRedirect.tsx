import { Navigate, Link } from "react-router-dom";
import { LogIn } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { userApi } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";

/**
 * /profile → redirects to /profile/{profileKey} (Instagram-style canonical URL).
 * While loading, shows a branded skeleton. Falls back to /user/{id}; with no session offers sign-in.
 */
export default function ProfileRedirect() {
  const { user, isLoading: authLoading } = useAuth();
  const { data: profile, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["profile"],
    queryFn: userApi.getProfile,
  });

  const key = profile?.profileKey ?? user?.profileKey;

  if (isLoading || authLoading) {
    return (
      <div className="min-h-dvh bg-background pt-safe-top" role="status" aria-label="Opening your profile">
        <div className="h-32 bg-gradient-to-br from-primary to-primary/70" />
        <div className="mx-auto -mt-12 max-w-md space-y-4 px-4">
          <Skeleton className="h-24 w-24 rounded-full border-4 border-background" />
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32" />
          <div className="grid grid-cols-3 gap-3 pt-2">
            <Skeleton className="h-16 rounded-2xl" />
            <Skeleton className="h-16 rounded-2xl" />
            <Skeleton className="h-16 rounded-2xl" />
          </div>
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (key) return <Navigate to={`/profile/${encodeURIComponent(key)}`} replace />;
  if (user?.id) return <Navigate to={`/user/${user.id}`} replace />;

  if (isError && user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4">
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-6 text-center">
      <div className="space-y-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <LogIn className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold">Sign in to see your profile</h1>
          <p className="text-sm text-muted-foreground">You need to be signed in to open this page.</p>
        </div>
        <Button asChild className="press min-h-12 rounded-xl px-6">
          <Link to="/login">Sign in</Link>
        </Button>
      </div>
    </div>
  );
}
