import { useState } from "react";
import { SessionProvider, useSession } from "@/hooks/useSession";
import { Sidebar, type PageKey } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { DashboardPage } from "@/pages/DashboardPage";
import { CopilotPage } from "@/pages/CopilotPage";
import { PoliciesPage } from "@/pages/PoliciesPage";
import { GovernancePage } from "@/pages/GovernancePage";
import { FutureCapabilitiesPage } from "@/pages/FutureCapabilitiesPage";
import { ArchitecturePage } from "@/pages/ArchitecturePage";

function Shell() {
  const [page, setPage] = useState<PageKey>("dashboard"); // analytics dashboard is the landing page
  const { loading } = useSession();

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar active={page} onNavigate={setPage} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar page={page} />
        <main className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading session…</div>
          ) : (
            <div className="animate-fade-in h-full">
              {page === "dashboard" && <DashboardPage />}
              {page === "audit" && <GovernancePage />}
              {page === "future" && <FutureCapabilitiesPage />}
              {page === "architecture" && <ArchitecturePage />}
              {page === "copilot" && <CopilotPage />}
              {page === "policies" && <PoliciesPage />}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  );
}
