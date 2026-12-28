import React, { Suspense, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ProductionStageView } from "@/components/ProductionStageView";
import { useAuth } from "@/context/AuthContext";
import { useProductionData, useProductionDataAuth } from "@/context/ProductionDataContext";
import { AppSidebar } from "@/components/AppSidebar";
import { DashboardStats } from "@shared/api";

const stageConfig: Record<string, { title: string; icon: React.ReactNode; color: string }> = {
  cutting: { title: "Cutting Workstation", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.172 9.172M6 18L4.5 16.5m0 0L3 18m1.5-1.5l1.5 1.5M18 6l1.5-1.5m0 0L21 4.5m-1.5 1.5l-1.5 1.5" /></svg>, color: "purple" },
  polishing: { title: "Polishing Workstation", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M15 15l-2.53 2.53a4.5 4.5 0 006.364 0 4.5 4.5 0 000-6.364l-2.53-2.53m4.5 4.5V7.5m-4.5 12v-5.714a2.25 2.25 0 01.659-1.591L19 9.5m-1.5 12.5V16.5m-1.5 1.5L19.5 18m-1.5-1.5l-1.5 1.5" /></svg>, color: "cyan" },
  pairing: { title: "Glass Pairing", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a5 5 0 0110 0v2a2 2 0 01-2 2H9a2 2 0 01-2-2v-2zm10-8a2 2 0 100-4 2 2 0 000 4z" /></svg>, color: "indigo" },
  dgu: { title: "DGU/IGU Assembly", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>, color: "emerald" },
  lamination: { title: "Lamination Line", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" /></svg>, color: "amber" },
  finished: { title: "Finished Glass", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>, color: "green" },
};

const stageMap: Record<string, string> = {
  cutting: "Cutting",
  polishing: "Polishing",
  pairing: "Pairing",
  dgu: "DGU",
  lamination: "Lamination",
  finished: "Finished",
};

export default function ProductionStagePage() {
  const navigate = useNavigate();
  const { stage } = useParams<{ stage: string }>();
  const { user, role: userRole, getAuthHeaders, logout } = useAuth();
  const { items, pis, stats, loading, lastUpdated, fetchData, setAuthHeaders, optimisticAdvance } = useProductionData();

  const currentStage = stageMap[stage || "cutting"] || "Cutting";
  const config = stageConfig[stage || "cutting"] || stageConfig.cutting;

  React.useEffect(() => {
    setAuthHeaders(getAuthHeaders());
  }, [getAuthHeaders, setAuthHeaders]);

  const [sidebarOpen, setSidebarOpen] = React.useState(true);

  // Filter items for this stage
  const stageItems = useMemo(() => {
    return items.filter((i) => i.currentStage === currentStage && i.status !== "Rejected" && i.status !== "Completed");
  }, [items, currentStage]);

  const pendingCount = stageItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);

  return (
    <div className="h-screen bg-[#f8fafc] text-slate-900 flex font-sans overflow-hidden">
      <AppSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeTab={stage || "cutting"}
        setActiveTab={(tab) => navigate(`/app/${tab}`)}
        stats={stats}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="shrink-0 bg-white border-b border-slate-200 px-5 py-2.5 flex items-center justify-between z-30 shadow-xs">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg></button>
            <div className="hidden md:block pl-2 border-l border-slate-200 ml-1">
              <h1 className="font-extrabold text-sm tracking-tight text-slate-900 leading-none uppercase">{config.title}</h1>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">{pendingCount} pieces pending</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-[#1a3a6b] text-white font-bold text-xs flex items-center justify-center">{user?.name?.charAt(0).toUpperCase() || "U"}</div>
              <div className="hidden sm:block"><div className="text-xs font-bold text-slate-900">{user?.name || "User"}</div><div className="text-[10px] text-slate-500">Workstation Access</div></div>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto bg-[#f8fafc] p-4 sm:p-5">
          <Suspense fallback={<div className="py-24 flex flex-col items-center justify-center text-slate-500"><svg className="w-10 h-10 text-blue-500 animate-spin mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg><p className="text-sm font-bold">Loading {config.title}...</p></div>}>
            <ProductionStageView
              stage={currentStage as any}
              items={items}
              pis={pis}
              operator={user?.name || user?.username || (userRole === "Admin" ? "Administrator" : "Staff")}
              onRefresh={() => fetchData(true)}
              onOptimisticAdvance={optimisticAdvance}
              onPrintSticker={() => {}}
              onReject={() => {}}
              onRework={() => {}}
              onNavigateTab={(tab) => navigate(`/app/${tab}`)}
            />
          </Suspense>
        </main>
      </div>
    </div>
  );
}