import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { ClipboardList, Users, ShieldCheck, QrCode } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "CODETA — Taxi Association Operations" }] }),
  component: Index,
});

function Index() {
  const { user, isStaff, roles } = useAuth();
  const isPatroller = roles.includes("patroller");
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-primary font-bold text-primary-foreground">
            C
          </div>
          <span className="text-xl font-bold tracking-wide">CODETA</span>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Button asChild variant="secondary">
                <Link to="/marshal">Marshal</Link>
              </Button>
              {isPatroller && (
                <Button asChild variant="secondary">
                  <Link to="/patroller">Patroller</Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link to="/subhead">Mini route office</Link>
              </Button>
              {isStaff && (
                <Button asChild>
                  <Link to="/admin">Admin</Link>
                </Button>
              )}
            </>
          ) : (
            <Button asChild>
              <Link to="/login">Sign in</Link>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-4xl font-bold leading-tight md:text-6xl">
          Fair, transparent <span className="text-primary">load logging</span> for taxi
          associations.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          CODETA replaces shouting matches at the rank with a simple system: marshals log every
          load, owners see real numbers, and management gets live dashboards.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/register-owner">Register as an owner</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link to="/login">Marshal sign in</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/subhead">Subhead office</Link>
          </Button>
        </div>

        <section className="mt-20 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ClipboardList,
              title: "Log loads instantly",
              detail: "Marshals quickly record number plates, ranks and routes.",
            },
            {
              icon: Users,
              title: "Owner registry",
              detail: "Register owners and vehicles for accurate reporting.",
            },
            {
              icon: QrCode,
              title: "QR stickers",
              detail: "Each vehicle receives route, owner and plate information.",
            },
            {
              icon: ShieldCheck,
              title: "Daily fairness cap",
              detail: "Management can set fair daily limits and monitor compliance.",
            },
          ].map(({ icon: Icon, title, detail }) => (
            <article key={title} className="rounded-xl border border-border bg-card p-5">
              <Icon className="h-5 w-5 text-primary" />
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
            </article>
          ))}
        </section>
      </main>
      <footer className="border-t border-border px-6 py-8 text-center text-sm text-muted-foreground">
        © CODETA — Taxi operations system
      </footer>
    </div>
  );
}
