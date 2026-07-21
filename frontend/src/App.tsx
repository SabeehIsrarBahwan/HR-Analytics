import { useState } from "react";
import { SessionProvider, useSession } from "@/hooks/useSession";
import { Sidebar, type PageKey } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { FloatingAssistant } from "@/components/layout/FloatingAssistant";
import { DashboardPage } from "@/pages/DashboardPage";
import { GovernancePage } from "@/pages/GovernancePage";

function Shell() {
  const [page, setPage] = useState<PageKey>("dashboard"); // combined analytics surface is the landing page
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
            </div>
          )}
        </main>
      </div>

      {/* AI assistant as a floating chat, available across the app */}
      {!loading && <FloatingAssistant />}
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
