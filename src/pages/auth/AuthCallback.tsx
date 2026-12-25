import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { recordUserSessionExpiry } from "@/lib/api";
import { FlowStatusScreen } from "@/components/auth/flow-StatusScreen";
import { FlowButton } from "@/components/auth/flow-Button";

function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/**
 * Landing page for native/deep-link Google Sign-In callbacks that deliver tokens
 * via URL hash (#accessToken=...&refreshToken=...) or query params (?success=true / ?error=...).
 * The web One Tap / popup flow never navigates here — see UserLogin's handleGoogleLogin.
 */
export default function AuthCallback() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) {
      const params = new URLSearchParams(window.location.search);
      const success = params.get("success");
      const error = params.get("error");
      if (success === "true") {
        toast.success("Logged in successfully!");
        void refreshUser().finally(() => navigate("/", { replace: true }));
      } else if (error) {
        const message = safeDecode(error);
        toast.error(message);
        setFailure(message);
      } else {
        navigate("/login", { replace: true });
      }
      return;
    }
    const pairs = hash.slice(1).split("&");
    const params: Record<string, string> = {};
    pairs.forEach((p) => {
      const [k, v] = p.split("=");
      if (k && v) params[k] = safeDecode(v);
    });
    const { accessToken, refreshToken, expiresIn } = params;
    if (accessToken) {
      localStorage.setItem("accessToken", accessToken);
      if (refreshToken) localStorage.setItem("refreshToken", refreshToken);
      // Without this the keep-alive had no expiry to work from and never
      // refreshed, so the token quietly expired and later writes hit 401.
      recordUserSessionExpiry(expiresIn ? Number(expiresIn) : undefined);
      toast.success("Logged in with Google!");
      void refreshUser().finally(() => navigate("/", { replace: true }));
      return;
    }
    toast.error("Login failed");
    setFailure("We could not complete your Google sign-in.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  if (failure) {
    return (
      <FlowStatusScreen
        state="error"
        title="Sign-in did not finish"
        message={failure}
        actions={
          <FlowButton type="button" onClick={() => navigate("/login", { replace: true })}>
            Back to sign in
          </FlowButton>
        }
      />
    );
  }

  return (
    <FlowStatusScreen
      state="progress"
      title="Completing sign in"
      message="Hold on while we finish signing you in."
    />
  );
}
