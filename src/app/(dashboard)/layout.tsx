"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { pageKeyForPath } from "@/lib/nav";
import Sidebar from "@/components/shell/Sidebar";
import Topbar from "@/components/shell/Topbar";

function FullScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream">
      {children}
    </div>
  );
}

/**
 * A page the signed-in user may not open.
 *
 * Deliberately a wall and not a redirect: sending them somewhere else leaves
 * them wondering whether they clicked the wrong thing, and it is a real answer
 * to a real question — this exists, and it isn't yours. It stays on screen,
 * unlike the toast the API's 403 used to produce on a page that had already
 * rendered itself empty.
 */
function NoAccess({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center py-16">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
        <div className="mb-3 text-4xl">🔒</div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          You don&rsquo;t have access to this page
        </h1>
        <p className="mt-2 text-sm text-muted">{children}</p>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, allowedPages, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading) {
    return (
      <FullScreen>
        <span className="ek-spin h-8 w-8 rounded-full border-3 border-saffron/30 border-t-saffron" />
      </FullScreen>
    );
  }

  if (!user) return null;

  if (user.role === "CLIENT") {
    return (
      <FullScreen>
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
          <div className="mb-3 text-4xl">🔒</div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            No dashboard access
          </h1>
          <p className="mt-2 text-sm text-muted">
            Your account isn&rsquo;t authorised for the admin dashboard. If you
            believe this is a mistake, contact a Team Ekatha administrator.
          </p>
          <a
            href="/login"
            className="mt-5 inline-block text-sm font-semibold text-saffron"
          >
            Back to login
          </a>
        </div>
      </FullScreen>
    );
  }

  // Checked before `children` is rendered, so a page the user may not see never
  // mounts and never issues the requests that would come back 403.
  const requiredPage = pageKeyForPath(pathname);
  const mayOpen = requiredPage === null || allowedPages.includes(requiredPage);

  return (
    <div className="flex h-screen overflow-hidden bg-cream">
      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-ink/40"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-5 sm:p-8">
          {mayOpen ? (
            children
          ) : (
            <NoAccess>
              Your account isn&rsquo;t permitted to open this section. Ask a Team Ekatha
              administrator if you need it — everything you can open is in the menu.
            </NoAccess>
          )}
        </main>
      </div>
    </div>
  );
}
