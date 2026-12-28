import React, { Suspense, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ProductionStageView } from "@/components/ProductionStageView";
import { useAuth } from "@/context/AuthContext";
import { useProductionData, useProductionDataAuth } from "@/context/ProductionDataContext";
import { AppSidebar } from "@/components/AppSidebar";
import { DashboardStats } from "@shared/api";

export default function FinishedPage() {
  const navigate = useNavigate();
  const { user, role: userRole, getAuthHeaders, logout } = useAuth();
  const { items, pis, stats, loading, lastUpdated, fetchData, setAuthHeaders, optimisticAdvance } = useProductionData();

  React.useEffect(() => {
    setAuthHeaders(getAuthHeaders());
  }, [getAuthHeaders, setAuthHeaders]);

  const [sidebarOpen, setSidebarOpen] = React.useState(true);

  // Filter items for finished stage
  const finishedItems = useMemo(() => {
    return items.filter((i) => i.currentStage === "Finished" && i.status !== "Rejected");
  }, [items]);

  const pendingCount = finishedItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);

  return (
    <div className="h-screen bg-[#f8fafc] text-slate-900 flex font-sans overflow-hidden">
      <AppSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeTab="finished"
        setActiveTab={(tab) => navigate(`/app/${tab}`)}
        stats={stats}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="shrink-0 bg-white border-b border-slate-200 px-5 py-2.5 flex items-center justify-between z-30 shadow-xs">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg></button>
            <div className="hidden md:block pl-2 border-l border-slate-200 ml-1">
              <h1 className="font-extrabold text-sm tracking-tight text-slate-900 leading-none uppercase">Finished Glass</h1>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">{pendingCount} units in warehouse</p>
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
          <Suspense fallback={<div className="py-24 flex flex-col items-center justify-center text-slate-500"><svg className="w-10 h-10 text-blue-500 animate-spin mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg><p className="text-sm font-bold">Loading Finished Glass...</p></div>}>
            <ProductionStageView
              stage="Finished"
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