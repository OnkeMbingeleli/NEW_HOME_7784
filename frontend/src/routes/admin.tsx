import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  Users,
  UserCog,
  LogOut,
  ShieldAlert,
  MapPin,
  ChartNoAxesCombined,
  Route as RouteIcon,
  Settings2,
  Milestone,
} from "lucide-react";
import { CodetaBrand } from "@/components/CodetaBrand";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Head office — CODETA" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const { user, isStaff, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const path = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!user) void navigate({ to: "/login" });
    else if (!isStaff) void navigate({ to: "/" });
  }, [user, isStaff, loading, navigate]);

  const nav = [
    { to: "/admin", label: "Movement overview", icon: LayoutDashboard },
    { to: "/admin/reports", label: "Reports & insights", icon: ChartNoAxesCombined },
    { to: "/admin/owners", label: "Owners", icon: Users },
    { to: "/admin/patrol", label: "Patrol reports", icon: ShieldAlert },
    { to: "/admin/subheads", label: "Route offices", icon: MapPin },
    { to: "/admin/team", label: "Team & roles", icon: UserCog },
    { to: "/admin/settings", label: "Operations settings", icon: Settings2 },
    { to: "/long-distance", label: "Long-distance papers", icon: Milestone },
  ];

  if (loading) return <div className="workspace-empty">Opening your workspace…</div>;
  if (!user || !isStaff) return null;

  return (
    <div className="workspace">
      <header className="workspace-header">
        <CodetaBrand detail="Head office" />
        <div className="workspace-header-right">
          <span className="workspace-context">
            <span className="h-7 w-7 rounded-full bg-secondary text-primary grid place-items-center text-[10px] font-semibold">
              {(user.user_metadata.full_name || user.email).slice(0, 1).toUpperCase()}
            </span>
            {user.user_metadata.full_name || user.email}
          </span>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Sign out"
            onClick={async () => {
              await signOut();
              await navigate({ to: "/" });
            }}
          >
            <LogOut className="h-4 w-4" />
            <span className="text-[11px]">Sign out</span>
          </Button>
        </div>
      </header>
      <div className="workspace-grid">
        <aside className="workspace-sidebar">
          <p className="sidebar-overline">YOUR WORKSPACE</p>
          <nav aria-label="Head office">
            {nav.map((item) => {
              const active = path === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`workspace-nav-item ${active ? "active" : ""}`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="sidebar-note">
            <RouteIcon size={24} strokeWidth={1.4} />
            <p>Every load counts.</p>
            <span>A clearer picture of movement means a fairer network for everyone.</span>
          </div>
        </aside>
        <main className="workspace-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
