import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BadgeCheck, KeyRound, Loader2, LogIn, Mail, Zap } from "lucide-react";
import { toast } from "sonner";
import markAsset from "@/assets/nextnab-mark.png";
import { Logo } from "@/components/nextnab/Logo";
import { Button } from "@/components/nextnab/Button";
import { OtpVerify } from "@/components/nextnab/OtpVerify";
import { PartnerShell } from "@/components/nextnab/PartnerShell";
import { useAuth } from "@/hooks/useAuth";
import {
  getEmailAuthConfig,
  requestEmailOtp,
  requestPartnerOtp,
  signInPartnerWithPhone,
  verifyEmailOtp,
  verifyPartnerOtp,
} from "@/integrations/email/server";
import { supabase } from "@/integrations/supabase/client";
import { isValidPhone, normalizeIndianPhone, sanitizePhoneDigits } from "@/lib/partner-options";
import { cn } from "@/lib/utils";
import type { PartnerType } from "@/types";

const title = "Partner login — NextNab";
const description =
  "Sign in or create a NextNab partner account to manage your store, services or deliveries in Latur.";

const ROLES = [
  { id: "shopkeeper", label: "Shopkeeper", home: "/merchant" },
  { id: "service_provider", label: "Service Provider", home: "/provider" },
  { id: "rider", label: "Rider", home: "/rider" },
] as const;

type RoleId = (typeof ROLES)[number]["id"];
type AuthMode = "signin" | "signup" | "forgot" | "reset";

export const Route = createFileRoute("/partner/login")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: "signin" | "signup" | undefined; type?: PartnerType | undefined } => {
    const rawType = search["type"];
    const rawMode = search["mode"];
    const validTypes: PartnerType[] = ["shopkeeper", "service_provider", "rider"];
    return {
      type: validTypes.includes(rawType as PartnerType) ? (rawType as PartnerType) : undefined,
      mode: rawMode === "signup" || rawMode === "signin" ? rawMode : undefined,
    };
  },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PartnerLoginPage,
});

const AUTH_TIMEOUT_MS = 20_000;
const inputCls =
  "w-full rounded-xl bg-surface-low px-4 pb-3 pt-7 text-sm text-foreground shadow-soft outline-none transition-colors focus:bg-surface-container";
const labelCls =
  "pointer-events-none absolute left-4 top-5 origin-left text-sm text-muted-foreground transition-all peer-focus:-translate-y-3 peer-focus:scale-75 peer-focus:text-primary peer-[:not(:placeholder-shown)]:-translate-y-3 peer-[:not(:placeholder-shown)]:scale-75 peer-[:not(:placeholder-shown)]:text-primary";

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(
          new Error(`${label}: no response from server. Check your connection and try again.`),
        );
      }, AUTH_TIMEOUT_MS);
    }),
  ]);
}

function HeroPanel() {
  return (
    <aside className="relative hidden md:block">
      <img
        src="/delivery-hero.png"
        alt="NextNab delivery partner on the streets of Latur"
        className="absolute inset-0 size-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/40 to-transparent" />
      <div className="relative flex h-full flex-col justify-end p-10 text-primary-foreground">
        <h2 className="font-display text-3xl font-extrabold">Instant Relief, Delivered.</h2>
        <p className="mt-2 text-base text-primary-foreground/85">
          Everything you need in Latur, right at your doorstep.
        </p>
        <div className="mt-8 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-background/20 px-4 py-2 text-xs font-semibold backdrop-blur-md">
            <BadgeCheck className="size-4" aria-hidden="true" /> Verified Local Partners
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-background/20 px-4 py-2 text-xs font-semibold backdrop-blur-md">
            <Zap className="size-4" aria-hidden="true" /> Hyperlocal Speed
          </span>
        </div>
      </div>
    </aside>
  );
}

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="fixed inset-x-0 top-0 z-50 bg-background/80 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between px-4 lg:px-12">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">Customer login?</span>
            <Link to="/login" className="text-sm font-semibold text-primary hover:underline">
              Customer Log In
            </Link>
          </div>
        </div>
      </header>
      <main className="flex min-h-screen items-center justify-center px-4 pb-12 pt-24">
        <div className="grid w-full max-w-[1000px] overflow-hidden rounded-3xl bg-card shadow-card-hover md:grid-cols-2">
          <HeroPanel />
          <section className="flex flex-col justify-center p-6 md:p-12">{children}</section>
        </div>
      </main>
    </div>
  );
}

function PartnerLoginPage() {
  const { mode: initialMode, type: initialType } = Route.useSearch();
  const [role, setRole] = useState<RoleId>(initialType ?? "shopkeeper");
  const [mode, setMode] = useState<AuthMode>(initialMode ?? "signin");
  const [loginMethod, setLoginMethod] = useState<"password" | "phone_otp">("password");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const [otpEmailAvailable, setOtpEmailAvailable] = useState(false);
  const [otpPurpose, setOtpPurpose] = useState<"signup" | "email" | null>(null);
  const [otpUserId, setOtpUserId] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [inbox, setInbox] = useState<"signup" | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const redirectingRef = useRef(false);
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const home = (ROLES.find((option) => option.id === role) ?? ROLES[0]).home;

  useEffect(() => {
    if (initialType) setRole(initialType);
  }, [initialType]);

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    getEmailAuthConfig()
      .then((config) => setOtpEmailAvailable(config.otpEmail))
      .catch(() => setOtpEmailAvailable(false));
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setOtpPurpose(null);
        setMaskedEmail(null);
        setInbox(null);
        setResetSent(false);
        setPassword("");
        setMode("reset");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function routeAfterSignIn(userId: string) {
    const [{ data: roleRows }, { data: apps }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase
        .from("partner_applications")
        .select("id, partner_type, status")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    const userRoles = (roleRows ?? []).map((r) => r.role);
    if (userRoles.includes(role)) {
      await navigate({ to: home });
      return;
    }

    const matchingApp = (apps ?? []).find((a) => a.partner_type === role) ?? apps?.[0];
    if (matchingApp) {
      await navigate({ to: "/partner/status" });
      return;
    }

    await navigate({ to: "/partner/join", search: { type: role } });
  }

  if (user && mode !== "reset") {
    return (
      <PartnerShell icon={LogIn} title="You're signed in" subtitle={user.email ?? undefined}>
        <p className="text-center text-sm text-muted-foreground">
          Continue with your partner registration, check your approval status, or open your
          dashboard.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {hasRole("shopkeeper") && (
            <Link to="/merchant">
              <Button>Merchant dashboard</Button>
            </Link>
          )}
          {hasRole("service_provider") && (
            <Link to="/provider">
              <Button>Provider dashboard</Button>
            </Link>
          )}
          {hasRole("rider") && (
            <Link to="/rider">
              <Button>Rider dashboard</Button>
            </Link>
          )}
          <Link to="/partner/join" search={{ type: role }}>
            <Button variant="outline">Apply as partner</Button>
          </Link>
          <Link to="/partner/status">
            <Button variant="outline">Application status</Button>
          </Link>
        </div>
      </PartnerShell>
    );
  }

  if (maskedEmail) {
    return (
      <PageFrame>
        <OtpVerify
          email={maskedEmail}
          purpose="email"
          backLabel="Use another login method"
          onVerified={() => {
            if (!redirectingRef.current) void navigate({ to: home });
          }}
          onBack={() => setMaskedEmail(null)}
          verifyCode={async (code) => {
            const result = await verifyPartnerOtp({
              data: {
                phone,
                role,
                code,
                redirectTo: `${window.location.origin}${home}`,
              },
            });
            if (result.actionLink) {
              redirectingRef.current = true;
              window.location.assign(result.actionLink);
            }
          }}
          resendCode={async () => {
            const result = await requestPartnerOtp({ data: { phone, role } });
            if (!result.sent) throw new Error(result.error ?? "Could not resend the code");
          }}
        />
      </PageFrame>
    );
  }

  if (otpPurpose === "signup") {
    return (
      <PageFrame>
        <OtpVerify
          email={email}
          purpose="signup"
          onVerified={() => {
            if (!redirectingRef.current) {
              void navigate({ to: "/partner/join", search: { type: role } });
            }
          }}
          onBack={() => setOtpPurpose(null)}
          verifyCode={async (code) => {
            await withTimeout(
              verifyEmailOtp({
                data: {
                  email,
                  purpose: "signup",
                  code,
                  userId: otpUserId ?? undefined,
                  redirectTo: `${window.location.origin}/partner/join?type=${role}`,
                },
              }),
              "Code verification",
            );
            const { error } = await withTimeout(
              supabase.auth.signInWithPassword({ email, password }),
              "Sign in after verification",
            );
            if (error) {
              setOtpPurpose(null);
              setMode("signin");
              toast.message("Email verified — sign in with your password to continue");
            }
          }}
          resendCode={async () => {
            const otp = await withTimeout(
              requestEmailOtp({ data: { email, purpose: "signup" } }),
              "New code request",
            );
            if (!otp.sent) {
              throw new Error(otp.error ?? "Could not send a new verification code");
            }
          }}
        />
      </PageFrame>
    );
  }

  if (inbox === "signup") {
    return (
      <PageFrame>
        <div className="text-center">
          <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
            <Mail className="size-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold">Confirm your email</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We sent a confirmation link to{" "}
            <span className="font-semibold text-foreground">{email}</span>. Open it (check
            Spam/Promotions too), confirm your email, then sign in to finish your partner
            registration.
          </p>
          <div className="mt-6 space-y-2.5">
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                setInbox(null);
                setMode("signin");
                setLoginMethod("password");
              }}
            >
              I confirmed — sign in now
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="w-full"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const { error } = await withTimeout(
                    supabase.auth.resend({ type: "signup", email }),
                    "Resend",
                  );
                  if (error) throw error;
                  toast.success("Confirmation email resent — check your inbox");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not resend email");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Resend confirmation email
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setInbox(null)}>
              Back
            </Button>
          </div>
        </div>
      </PageFrame>
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await withTimeout(
          supabase.auth.resetPasswordForEmail(email.trim(), {
            redirectTo: `${window.location.origin}/partner/login?type=${role}`,
          }),
          "Reset link",
        );
        if (error) throw error;
        setResetSent(true);
        toast.success("Password reset link sent — check your email");
        return;
      }

      if (mode === "reset") {
        if (password.length < 6) {
          toast.error("Password must be at least 6 characters");
          return;
        }
        const { error } = await withTimeout(
          supabase.auth.updateUser({ password }),
          "Password update",
        );
        if (error) throw error;
        toast.success("Password updated");
        setPassword("");
        setMode("signin");
        await navigate({ to: home });
        return;
      }

      if (mode === "signin" && loginMethod === "phone_otp") {
        if (!isValidPhone(phone)) {
          toast.error("Enter a valid 10-digit mobile number");
          return;
        }
        const result = await withTimeout(
          requestPartnerOtp({ data: { phone, role } }),
          "Partner OTP",
        );
        if (!result.available) {
          toast.error("OTP email is not configured — please sign in with Email & Password");
          setLoginMethod("password");
          return;
        }
        if (!result.sent) {
          toast.error(
            result.error ?? "Could not send OTP right now — try Email & Password login below",
          );
          return;
        }
        setMaskedEmail(result.maskedEmail ?? "your registered email");
        toast.success("Code sent to your registered email");
        return;
      }

      if (mode === "signin") {
        const identifier = email.trim();
        let signedInUserId: string | undefined;

        if (identifier.includes("@")) {
          const { data, error } = await withTimeout(
            supabase.auth.signInWithPassword({ email: identifier, password }),
            "Partner login",
          );
          if (error) throw error;
          signedInUserId = data.user?.id;
        } else {
          const normalizedPhone = normalizeIndianPhone(identifier);
          if (!isValidPhone(normalizedPhone)) {
            toast.error("Enter a valid email address or 10-digit mobile number");
            return;
          }
          const result = await withTimeout(
            signInPartnerWithPhone({
              data: { phone: normalizedPhone, role, password },
            }),
            "Partner login",
          );
          const { error: sessionError } = await withTimeout(
            supabase.auth.setSession({
              access_token: result.access_token,
              refresh_token: result.refresh_token,
            }),
            "Session setup",
          );
          if (sessionError) throw sessionError;
          signedInUserId = result.userId;
        }

        toast.success("Welcome back to NextNab");
        if (signedInUserId) {
          await routeAfterSignIn(signedInUserId);
        } else {
          await navigate({ to: home });
        }
        return;
      }

      if (!fullName.trim()) {
        toast.error("Enter your full name");
        return;
      }
      if (!isValidPhone(phone)) {
        toast.error("Enter a valid 10-digit Indian mobile number");
        return;
      }
      if (password.length < 6) {
        toast.error("Password must be at least 6 characters");
        return;
      }

      const trimmedEmail = email.trim().toLowerCase();
      const { data, error } = await withTimeout(
        supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/partner/join?type=${role}`,
            data: {
              full_name: fullName.trim(),
              phone: phone.trim(),
              role: "customer",
            },
          },
        }),
        "Partner sign up",
      );
      if (error) throw error;

      // Supabase returns an empty identities array when the email already exists.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        toast.error("An account with this email already exists — please log in instead.");
        setMode("signin");
        setLoginMethod("password");
        return;
      }

      if (data.session) {
        toast.success("Account created — complete your partner details next");
        await navigate({ to: "/partner/join", search: { type: role } });
        return;
      }

      const otp = await withTimeout(
        requestEmailOtp({ data: { email: trimmedEmail, purpose: "signup" } }),
        "Verification code",
      ).catch(() => ({ sent: false as const }));

      if (otp.sent) {
        setOtpUserId(data.user?.id ?? null);
        setOtpPurpose("signup");
        toast.success("Account created — enter the 6-digit code sent to your email");
      } else {
        setInbox("signup");
        toast.success("Account created — check your email to confirm and continue");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (mode === "reset") {
    return (
      <PageFrame>
        <div className="mb-6">
          <div className="mb-4 grid size-14 place-items-center rounded-xl bg-secondary text-primary">
            <KeyRound className="size-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold">Set a new password</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Choose a password of at least 6 characters.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="relative">
            <input
              id="partner-new-password"
              type="password"
              placeholder=" "
              minLength={6}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={cn("peer", inputCls)}
            />
            <label htmlFor="partner-new-password" className={labelCls}>
              New Password
            </label>
          </div>
          <Button type="submit" size="lg" className="w-full py-4" loading={busy}>
            Update password
          </Button>
        </form>
      </PageFrame>
    );
  }

  if (mode === "forgot") {
    return (
      <PageFrame>
        {resetSent ? (
          <div className="text-center">
            <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
              <Mail className="size-7" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-extrabold">Check your email</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We sent a password reset link to{" "}
              <span className="font-semibold text-foreground">{email}</span>.
            </p>
            <Button
              variant="outline"
              className="mt-6 w-full"
              onClick={() => {
                setResetSent(false);
                setMode("signin");
              }}
            >
              Back to login
            </Button>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <div className="mb-4 grid size-14 place-items-center rounded-xl bg-secondary text-primary">
                <KeyRound className="size-7" aria-hidden="true" />
              </div>
              <h1 className="font-display text-2xl font-extrabold">Forgot password?</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Enter your registered email and we&apos;ll send a reset link.
              </p>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="relative">
                <input
                  id="partner-reset-email"
                  type="email"
                  placeholder=" "
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={cn("peer", inputCls)}
                />
                <label htmlFor="partner-reset-email" className={labelCls}>
                  Email Address
                </label>
              </div>
              <Button type="submit" size="lg" className="w-full py-4" loading={busy}>
                Send reset link
              </Button>
              <button
                type="button"
                onClick={() => setMode("signin")}
                className="text-center text-xs font-semibold text-primary hover:underline"
              >
                Back to partner login
              </button>
            </form>
          </>
        )}
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="mb-6 h-32 overflow-hidden rounded-xl shadow-soft md:hidden">
        <img src="/delivery-hero.png" alt="" className="size-full object-cover" />
      </div>

      <div className="mb-6">
        <div className="mb-4 grid size-14 place-items-center rounded-xl bg-background shadow-soft">
          <img src={markAsset} alt="NextNab logo" className="size-8 object-contain" />
        </div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {mode === "signup" ? "Partner Sign Up" : "Welcome Back, Partner"}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {mode === "signup"
            ? "Create your account first, then submit your store, service, or rider details."
            : "Select your role and sign in to access your partner dashboard."}
        </p>
      </div>

      <div
        className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1"
        role="tablist"
        aria-label="Authentication mode"
      >
        {(["signin", "signup"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mode === tab}
            onClick={() => {
              setMode(tab);
              if (tab === "signup") setLoginMethod("password");
            }}
            className={cn(
              "rounded-lg py-2 text-sm font-bold transition-all",
              mode === tab
                ? "bg-card text-primary shadow-soft"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab === "signin" ? "Login" : "Sign up"}
          </button>
        ))}
      </div>

      <div
        className="mb-5 flex w-full rounded-xl bg-surface-container p-1"
        role="tablist"
        aria-label="Partner role"
      >
        {ROLES.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={role === option.id}
            onClick={() => setRole(option.id)}
            className={cn(
              "flex-1 rounded-lg py-2 text-xs font-semibold transition-all sm:text-sm",
              role === option.id
                ? "bg-card text-foreground shadow-soft"
                : "text-muted-foreground hover:bg-surface-low",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {mode === "signup" && (
          <>
            <div className="relative">
              <input
                id="partner-name"
                type="text"
                autoComplete="name"
                placeholder=" "
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className={cn("peer", inputCls)}
              />
              <label htmlFor="partner-name" className={labelCls}>
                Full Name
              </label>
            </div>
            <div className="relative">
              <input
                id="partner-signup-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="[0-9]{10}"
                title="Enter a 10-digit mobile number (numbers only)"
                autoComplete="tel-national"
                placeholder=" "
                required
                value={phone}
                onChange={(event) => setPhone(sanitizePhoneDigits(event.target.value))}
                className={cn("peer", inputCls)}
              />
              <label htmlFor="partner-signup-phone" className={labelCls}>
                10-digit Mobile Number
              </label>
            </div>
          </>
        )}

        {mode === "signin" && loginMethod === "phone_otp" ? (
          <div className="relative">
            <input
              id="partner-phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="[0-9]{10}"
              title="Enter a 10-digit mobile number (numbers only)"
              autoComplete="tel-national"
              placeholder=" "
              required
              value={phone}
              onChange={(event) => setPhone(sanitizePhoneDigits(event.target.value))}
              className={cn("peer", inputCls)}
            />
            <label htmlFor="partner-phone" className={labelCls}>
              Registered Phone Number
            </label>
          </div>
        ) : (
          <>
            <div className="relative">
              <input
                id="partner-email"
                type={mode === "signup" ? "email" : "text"}
                autoComplete={mode === "signup" ? "email" : "username"}
                placeholder=" "
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={cn("peer", inputCls)}
              />
              <label htmlFor="partner-email" className={labelCls}>
                {mode === "signup" ? "Email Address" : "Email or 10-digit Phone"}
              </label>
            </div>
            <div className="relative">
              <input
                id="partner-password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder=" "
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={cn("peer", inputCls)}
              />
              <label htmlFor="partner-password" className={labelCls}>
                Password
              </label>
            </div>
          </>
        )}

        {mode === "signin" && loginMethod === "password" && (
          <div className="text-right">
            <button
              type="button"
              onClick={() => {
                setResetSent(false);
                setMode("forgot");
              }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Forgot password?
            </button>
          </div>
        )}

        <Button type="submit" size="lg" className="group mt-1 w-full py-4" loading={busy}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {mode === "signup"
            ? "Create partner account"
            : loginMethod === "phone_otp"
              ? "Get OTP"
              : "Sign in"}
          {!busy && (
            <ArrowRight
              className="size-5 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          )}
        </Button>
      </form>

      {mode === "signin" && otpEmailAvailable && (
        <button
          type="button"
          onClick={() => setLoginMethod((prev) => (prev === "password" ? "phone_otp" : "password"))}
          className="mt-4 w-full text-center text-xs font-semibold text-primary hover:underline"
        >
          {loginMethod === "password"
            ? "Sign in with registered phone OTP instead"
            : "Sign in with email & password instead"}
        </button>
      )}

      <div className="mt-6 text-center text-sm text-muted-foreground">
        {mode === "signin" ? (
          <p>
            New to NextNab?{" "}
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setLoginMethod("password");
              }}
              className="font-semibold text-primary hover:underline"
            >
              Create a partner account
            </button>
          </p>
        ) : (
          <p>
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => setMode("signin")}
              className="font-semibold text-primary hover:underline"
            >
              Sign in
            </button>
          </p>
        )}
      </div>
    </PageFrame>
  );
}
