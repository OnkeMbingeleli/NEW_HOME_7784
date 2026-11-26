import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "@/lib/auth.functions";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

type LoginRole = "marshal" | "route_office" | "patroller" | "head_office";
const LOGIN_ROLES: { id: LoginRole; label: string }[] = [
  { id: "marshal", label: "Marshal" },
  { id: "route_office", label: "Route Office" },
  { id: "patroller", label: "Patroller" },
  { id: "head_office", label: "Head Office" },
];

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — CODETA" }] }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { refresh, signOut } = useAuth();
  const login = useServerFn(signIn);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<LoginRole>("marshal");
  const [busy, setBusy] = useState(false);
  const [earned, setEarned] = useState(false);
  const [keyboardLocked, setKeyboardLocked] = useState(false);
  const [buttonOffset, setButtonOffset] = useState({ x: 0, y: 0 });
  const buttonArena = useRef<HTMLDivElement>(null);
  const loginButton = useRef<HTMLButtonElement>(null);

  function updateField(field: "email" | "password", value: string) {
    if (field === "email") setEmail(value);
    else setPassword(value);
    const nextEmail = field === "email" ? value : email;
    const nextPassword = field === "password" ? value : password;
    if (nextEmail.trim() && nextPassword.trim()) {
      setEarned(true);
      setButtonOffset({ x: 0, y: 0 });
    }
  }

  function dodgePointer(event: PointerEvent<HTMLDivElement>) {
    if (
      event.pointerType !== "mouse" ||
      earned ||
      keyboardLocked ||
      selectedRole === "route_office" ||
      !buttonArena.current ||
      !loginButton.current
    ) {
      return;
    }

    const arena = buttonArena.current.getBoundingClientRect();
    const button = loginButton.current.getBoundingClientRect();
    const centerX = button.left + button.width / 2;
    const centerY = button.top + button.height / 2;
    const dx = centerX - event.clientX;
    const dy = centerY - event.clientY;
    const distance = Math.hypot(dx, dy);
    if (distance > 128) return;

    const directionX = distance ? dx / distance : Math.random() < 0.5 ? -1 : 1;
    const directionY = distance ? dy / distance : 0;
    const filledFields = Number(Boolean(email.trim())) + Number(Boolean(password.trim()));
    const travel = arena.width * 0.3 * (filledFields === 1 ? 0.5 : 1);
    const maxX = Math.max(0, (arena.width - button.width) / 2 - 8);
    const maxY = Math.max(0, (arena.height - button.height) / 2 - 4);

    setButtonOffset((current) => ({
      x: Math.max(-maxX, Math.min(maxX, current.x + directionX * travel)),
      y: Math.max(-maxY, Math.min(maxY, current.y + directionY * travel)),
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (selectedRole === "route_office") {
      await navigate({ to: "/subhead" });
      return;
    }

    setBusy(true);
    try {
      const result = await login({ data: { email, password } });
      if (!result.ok) {
        toast.error(result.reason);
        return;
      }
      const user = await refresh();
      if (!user) {
        toast.error("Your session could not be verified.");
        return;
      }
      const roles = user.roles;
      const allowed =
        selectedRole === "marshal"
          ? roles.includes("marshal")
          : selectedRole === "patroller"
            ? roles.includes("patroller")
            : roles.some((role) => ["management", "super_admin", "master_key"].includes(role));
      if (!allowed) {
        await signOut();
        await refresh();
        toast.error("This account is not assigned to the selected role.");
        return;
      }
      toast.success(`Welcome, ${user.user_metadata.full_name || user.email}`);
      await navigate({
        to:
          selectedRole === "marshal"
            ? "/marshal"
            : selectedRole === "patroller"
              ? "/patroller"
              : "/admin",
      });
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-slate-950 px-4 text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-primary/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-1/4 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl"
      />
      <section className="relative z-10 w-full max-w-md rounded-2xl border border-white/15 bg-white/10 p-6 text-white shadow-2xl backdrop-blur-2xl">
        <Link to="/" className="flex items-center justify-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-primary font-bold text-primary-foreground">
            C
          </div>
          <span className="text-xl font-bold tracking-wide">CODETA</span>
        </Link>
        <h1 className="mt-6 text-2xl font-semibold">Sign in</h1>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Choose your role</legend>
            <div className="grid grid-cols-2 gap-2">
              {LOGIN_ROLES.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  aria-pressed={selectedRole === role.id}
                  onClick={() => setSelectedRole(role.id)}
                  className={`rounded-lg border p-3 text-sm font-medium ${
                    selectedRole === role.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-white/15 text-white/85 hover:bg-white/10"
                  }`}
                >
                  {role.label}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-sm text-white/70">
            {selectedRole === "route_office"
              ? "Sign in with your office name and its shared access code."
              : selectedRole === "head_office"
                ? "Use your administrator-provisioned staff email and password."
                : "Use your administrator-provisioned CODETA email and password."}
          </p>
          {selectedRole === "route_office" ? (
            <Button type="submit" className="w-full">
              Continue to Route Office
            </Button>
          ) : (
            <>
              <div>
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => updateField("email", event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="login-password">Password</Label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => updateField("password", event.target.value)}
                />
              </div>
              <div ref={buttonArena} onPointerMove={dodgePointer} className="relative h-16">
                <Button
                  ref={loginButton}
                  type="submit"
                  onFocus={() => setKeyboardLocked(true)}
                  className="absolute left-1/2 top-1/2 w-44 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-200 ease-out"
                  style={{
                    left: `calc(50% + ${earned || keyboardLocked ? 0 : buttonOffset.x}px)`,
                    top: `calc(50% + ${earned || keyboardLocked ? 0 : buttonOffset.y}px)`,
                  }}
                  aria-describedby="login-button-hint"
                >
                  {busy ? "Signing in..." : "Sign in"}
                </Button>
              </div>
              <p
                id="login-button-hint"
                className="text-center text-xs text-white/70"
                aria-live="polite"
              >
                {earned || keyboardLocked
                  ? "Locked in. Go on then."
                  : email.trim() || password.trim()
                    ? "One field filled — halfway there."
                    : "The button only dodges the cursor. Tab or Enter always works."}
              </p>
            </>
          )}
        </form>
        <p className="mt-5 text-center text-xs text-white/60">
          Accounts and roles are provisioned by an administrator.
        </p>
      </section>
    </main>
  );
}
