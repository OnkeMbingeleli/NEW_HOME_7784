import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Headphones,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { signIn } from "@/lib/auth.functions";
import { useAuth } from "@/lib/auth-context";
import { listOfficesPublic, subheadLogin } from "@/lib/subhead.functions";
import { CodetaBrand } from "@/components/CodetaBrand";
import { JourneyIllustration } from "@/components/MovementVisuals";

type LoginRole = "marshal" | "route_office" | "patroller" | "head_office";
const ROLES = [
  { id: "marshal", label: "Marshal", icon: Truck, description: "Log loads. Keep the rank moving." },
  {
    id: "route_office",
    label: "Route office",
    icon: Building2,
    description: "Your routes, in one clear view.",
  },
  {
    id: "patroller",
    label: "Patroller",
    icon: ShieldCheck,
    description: "Safer vehicles, safer journeys, and passenger-paper checks.",
  },
  {
    id: "head_office",
    label: "Head office",
    icon: Headphones,
    description: "See the whole network in motion.",
  },
] as const;

export function LoginExperience() {
  const navigate = useNavigate();
  const { refresh, signOut } = useAuth();
  const login = useServerFn(signIn);
  const officeLogin = useServerFn(subheadLogin);
  const listOffices = useServerFn(listOfficesPublic);
  const [selectedRole, setSelectedRole] = useState<LoginRole>("marshal");
  const [officeAccountLogin, setOfficeAccountLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [offices, setOffices] = useState<{ id: string; name: string; town: string | null }[]>([]);
  const [officeId, setOfficeId] = useState("");
  const [code, setCode] = useState("");
  const [officesLoading, setOfficesLoading] = useState(false);
  const [officeError, setOfficeError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const isOffice = selectedRole === "route_office";
  const useOfficeCode = isOffice && !officeAccountLogin;
  const role = ROLES.find((item) => item.id === selectedRole)!;

  function serverErrorMessage(reason: unknown, fallback: string) {
    console.error("Workspace server request failed:", reason);
    const message = reason instanceof Error ? reason.message : "";
    if (/DATABASE_URL/i.test(message)) {
      return "Supabase is not configured. Set DATABASE_URL in .env.supabase and restart the app.";
    }
    if (/SELF_SIGNED_CERT|CERT_|certificate/i.test(message)) {
      return "The secure Supabase connection could not be verified. Configure a trusted database CA certificate.";
    }
    if (/ENOTFOUND|ETIMEDOUT|ECONNREFUSED|ECONNRESET/i.test(message)) {
      return "Supabase could not be reached. Check the database host, network, and .env.supabase settings.";
    }
    return fallback;
  }

  useEffect(() => {
    if (!isOffice) return;
    let cancelled = false;
    setOfficesLoading(true);
    setOfficeError(null);
    listOffices()
      .then((result) => {
        if (!cancelled) setOffices(result.offices);
      })
      .catch((reason) => {
        if (!cancelled) {
          setOfficeError(
            serverErrorMessage(reason, "We couldn’t load your offices. Please try again."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setOfficesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOffice, listOffices, retry]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (useOfficeCode) {
        const result = await officeLogin({
          data: { office_id: officeId, code, user_agent: navigator.userAgent.slice(0, 250) },
        });
        if (!result.ok) {
          setError(result.reason);
          return;
        }
        localStorage.setItem(
          "codeta.subhead.session",
          JSON.stringify({ device_token: result.device_token, office_id: result.office_id }),
        );
        await navigate({ to: "/subhead" });
        return;
      }
      const result = await login({ data: { email: email.trim(), password } });
      if (!result.ok) {
        setError(result.reason);
        return;
      }
      const user = await refresh();
      if (!user) {
        setError("Your session could not be verified. Please try again.");
        return;
      }
      const allowed =
        selectedRole === "marshal"
          ? user.roles.includes("marshal")
          : selectedRole === "patroller"
            ? user.roles.includes("patroller") || user.roles.includes("scanner")
            : selectedRole === "route_office"
              ? user.roles.includes("route_office")
              : user.roles.some((r) => ["management", "super_admin", "master_key"].includes(r));
      if (!allowed) {
        await signOut();
        setError("This account isn’t assigned to this workspace. Choose your assigned role.");
        return;
      }
      await navigate({
        to:
          selectedRole === "marshal"
            ? "/marshal"
            : selectedRole === "patroller"
              ? "/patroller"
              : selectedRole === "route_office"
                ? "/long-distance"
                : "/admin",
      });
    } catch (reason) {
      setError(serverErrorMessage(reason, "We couldn’t sign you in. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-experience">
      <div className="login-fabric" aria-hidden="true" />
      <header className="login-header">
        <CodetaBrand />
        <button
          className="login-assistance"
          type="button"
          onClick={() => setHelp(!help)}
          aria-expanded={help}
        >
          Need a hand? <ArrowUpRight size={15} />
        </button>
      </header>
      {help && (
        <aside className="login-help" role="status">
          <div>
            <strong>Your office can help.</strong>
            <p>
              Ask your CODETA administrator to create your account, reset your password, or provide
              your route office access code.
            </p>
          </div>
          <button type="button" aria-label="Close assistance" onClick={() => setHelp(false)}>
            <X size={18} />
          </button>
        </aside>
      )}
      <main className="login-main">
        <section className="login-story">
          <div className="login-eyebrow">
            <span /> THE PEOPLE. THE ROUTES. THE CONNECTION.
          </div>
          <h1>
            Every journey
            <br />
            starts with <span>us.</span>
          </h1>
          <p className="login-intro">
            From the first taxi at the rank to the last journey home.
            <br className="hidden xl:block" /> One connected space for the people who keep us
            moving.
          </p>
          <JourneyIllustration />
          <div className="login-story-note">
            <ShieldCheck size={20} />
            <p>
              Built around our community.
              <span>Clearer movement. Fairer opportunities. Safer journeys.</span>
            </p>
          </div>
        </section>
        <section className="login-card" aria-labelledby="login-title">
          <div className="login-card-topline">
            <span className="login-card-mark">
              <span /> YOUR CODETA WORKSPACE
            </span>
            <LockKeyhole size={15} />
          </div>
          <h2 id="login-title">
            Good to have
            <br />
            you back<span>.</span>
          </h2>
          <p className="login-card-intro">Choose your workspace and let’s get moving.</p>
          <form onSubmit={submit}>
            <fieldset className="login-roles" disabled={busy}>
              <legend>I’m signing in as</legend>
              <div className="login-role-grid">
                {ROLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selectedRole === item.id}
                    className={`login-role ${selectedRole === item.id ? "is-selected" : ""}`}
                    onClick={() => {
                      setSelectedRole(item.id);
                      setOfficeAccountLogin(false);
                      setError(null);
                      setShowPassword(false);
                    }}
                  >
                    <item.icon size={17} strokeWidth={1.6} />
                    <span>{item.label}</span>
                    {selectedRole === item.id && <Check size={13} />}
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="login-role-description" aria-live="polite">
              {role.description}
            </p>
            {isOffice && (
              <button
                type="button"
                className="mb-3 text-xs text-primary underline"
                onClick={() => setOfficeAccountLogin(!officeAccountLogin)}
              >
                {officeAccountLogin
                  ? "Use route office access code instead"
                  : "Sign in with an office account"}
              </button>
            )}
            {useOfficeCode ? (
              <>
                <label className="login-field">
                  <span>Route office</span>
                  <span className="login-input-wrap">
                    <Building2 size={17} />
                    <select
                      required
                      aria-label="Route office"
                      value={officeId}
                      disabled={busy || officesLoading || !!officeError}
                      onChange={(event) => {
                        setOfficeId(event.target.value);
                        setError(null);
                      }}
                    >
                      <option value="">
                        {officesLoading ? "Loading offices…" : "Choose your office"}
                      </option>
                      {offices.map((office) => (
                        <option key={office.id} value={office.id}>
                          {office.name}
                          {office.town ? ` · ${office.town}` : ""}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} />
                  </span>
                </label>
                {officeError && (
                  <div className="login-inline-error" role="alert">
                    {officeError}{" "}
                    <button type="button" onClick={() => setRetry(retry + 1)}>
                      Try again
                    </button>
                  </div>
                )}
                {!officesLoading && !officeError && offices.length === 0 && (
                  <p className="login-inline-error">
                    No offices available. Contact your administrator.
                  </p>
                )}
              </>
            ) : (
              <label className="login-field">
                <span>Email address</span>
                <span className="login-input-wrap">
                  <Mail size={17} />
                  <input
                    type="email"
                    placeholder="you@codeta.co.za"
                    autoComplete="username"
                    required
                    value={email}
                    disabled={busy}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setError(null);
                    }}
                  />
                </span>
              </label>
            )}
            <label className="login-field">
              <span>
                {useOfficeCode ? "Office access code" : "Password"}
                <button type="button" onClick={() => setHelp(true)}>
                  {useOfficeCode ? "Need your code?" : "Forgot password?"}
                </button>
              </span>
              <span className="login-input-wrap">
                <KeyRound size={17} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder={useOfficeCode ? "Enter your office code" : "Enter your password"}
                  autoComplete={useOfficeCode ? "off" : "current-password"}
                  minLength={useOfficeCode ? 8 : 1}
                  maxLength={useOfficeCode ? 64 : 256}
                  required
                  value={useOfficeCode ? code : password}
                  disabled={busy}
                  onChange={(event) => {
                    if (useOfficeCode) setCode(event.target.value);
                    else setPassword(event.target.value);
                    setError(null);
                  }}
                />
                <button
                  type="button"
                  className="login-reveal"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {error && (
              <p className="login-inline-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="login-submit"
              type="submit"
              disabled={busy || (useOfficeCode && (officesLoading || !!officeError || !officeId))}
            >
              {busy ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Signing you in…
                </>
              ) : (
                <>
                  Sign in to your workspace <ArrowRight size={18} />
                </>
              )}
            </button>
            <p className="login-secure">
              <LockKeyhole size={12} /> Secure access. Your role, your workspace.
            </p>
          </form>
          <div className="login-card-bottom">
            New to CODETA?{" "}
            <button type="button" onClick={() => setHelp(true)}>
              Contact your administrator <ArrowUpRight size={12} />
            </button>
          </div>
        </section>
      </main>
      <footer className="login-footer">
        <span>
          © {new Date().getFullYear()} CODETA <span className="footer-divider">/</span> Cape
          Organisation for the Democratic Taxi Association
        </span>
        <div className="flex items-center gap-5">
          <a href="/downloads/kuwait-operations.zip" download>
            Download project ZIP <ArrowUpRight size={13} />
          </a>
          <Link to="/register-owner">
            Owner registration <ArrowUpRight size={13} />
          </Link>
        </div>
      </footer>
    </div>
  );
}
