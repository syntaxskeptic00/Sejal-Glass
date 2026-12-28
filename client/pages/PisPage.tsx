import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Boxes,
  Upload,
  FileText,
  Layers,
  Plus,
  ChevronDown,
  FileSpreadsheet,
  Truck,
  Briefcase,
  ChevronRight,
  ChevronLeft,
  ArrowUpDown,
  Search,
  Filter,
  Download,
  Eye,
  Settings,
  CheckCircle,
  AlertTriangle,
  Clock,
  Calendar,
  FolderOpen,
  Folder,
  Trash2,
  Edit,
  Copy,
  ChevronUp,
  Menu,
  Bell,
  User,
  LogOut,
  ShieldCheck,
  Globe,
  ExternalLink,
  Trash2 as TrashIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PIMaster, GlassItem, DashboardStats, UserRole } from "@shared/api";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { toast } from "sonner";
import { AppSidebar } from "@/components/AppSidebar";
import { useAuth } from "@/context/AuthContext";
import { formatBatchNumber, formatPlatformDate, formatPlatformTime, calculateAssembledUnits, getItemFinish } from "@/lib/utils";
import { useProductionData, useProductionDataAuth } from "@/context/ProductionDataContext";
import ReactDOM from "react-dom";

// Lazy modals
const ManualPIModal = React.lazy(() => import("@/components/ManualPIModal").then((m) => ({ default: m.ManualPIModal })));
const StickerUploaderModal = React.lazy(() => import("@/components/StickerUploaderModal").then((m) => ({ default: m.StickerUploaderModal })));
const UploadedPdfsModal = React.lazy(() => import("@/components/UploadedPdfsModal").then((m) => ({ default: m.UploadedPdfsModal })));
const PIDocumentModal = React.lazy(() => import("@/components/PIDocumentModal").then((m) => ({ default: m.PIDocumentModal })));
const BarcodeStickerModal = React.lazy(() => import("@/components/BarcodeStickerModal").then((m) => ({ default: m.BarcodeStickerModal })));

export default function PisPage() {
  const navigate = useNavigate();
  const { user, role: userRole, getAuthHeaders, logout } = useAuth();
  const { items, pis, stats, loading, lastUpdated, fetchData, setAuthHeaders } = useProductionData();

  useEffect(() => {
    setAuthHeaders(getAuthHeaders());
  }, [getAuthHeaders, setAuthHeaders]);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [piSearchTerm, setPiSearchTerm] = useState("");
  const [piFinishFilter, setPiFinishFilter] = useState<"ALL" | "CLEAR" | "COLOUR">("ALL");
  const [sortField, setSortField] = useState<"piNumber" | "customerName" | "projectName" | "itemsCount" | "totalSqm" | "status" | "createdAt">("piNumber");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedPdfFilter, setSelectedPdfFilter] = useState<string>("ALL");
  const [stickerUploadModalOpen, setStickerUploadModalOpen] = useState(false);
  const [uploadedPdfsModalOpen, setUploadedPdfsModalOpen] = useState(false);
  const [manualPIModalOpen, setManualPIModalOpen] = useState(false);
  const [piModalOpen, setPiModalOpen] = useState(false);
  const [selectedPI, setSelectedPI] = useState<PIMaster | null>(null);
  const [selectedPIItems, setSelectedPIItems] = useState<GlassItem[]>([]);
  const [isBatchExportOpen, setIsBatchExportOpen] = useState(false);
  const batchExportBtnRef = useRef<HTMLButtonElement>(null);
  const [batchExportPos, setBatchExportPos] = useState<{ top: number; right: number } | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const pageSize = 10;

  // Batch items lookup
  const batchItemsLookup = useMemo(() => {
    const map = new Map<string, GlassItem[]>();
    items.forEach((item) => {
      const keys = new Set<string>();
      if (item.piId) { keys.add(item.piId.toLowerCase().trim()); keys.add(item.piId.replace(/^STK-/i, "").toLowerCase().trim()); }
      if (item.piNumber) { keys.add(item.piNumber.toLowerCase().trim()); keys.add(item.piNumber.replace(/^STK-/i, "").toLowerCase().trim()); }
      keys.forEach((k) => { if (!map.has(k)) map.set(k, []); map.get(k)!.push(item); });
    });
    return map;
  }, [items]);

  const getBatchMetrics = useCallback((pi: PIMaster) => {
    const cleanId = (pi.id || "").replace(/^STK-/i, "").toLowerCase().trim();
    const cleanPiNo = (pi.piNumber || "").replace(/^STK-/i, "").toLowerCase().trim();
    const piIdLower = (pi.id || "").toLowerCase().trim();
    const piNoLower = (pi.piNumber || "").toLowerCase().trim();
    const batchItems = (piIdLower && batchItemsLookup.get(piIdLower)) || (cleanId && batchItemsLookup.get(cleanId)) || (piNoLower && batchItemsLookup.get(piNoLower)) || (cleanPiNo && batchItemsLookup.get(cleanPiNo)) || [];
    if (batchItems.length > 0) {
      const totalPieces = batchItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
      const inCutting = batchItems.filter((i) => i.currentStage === "Cutting" && !i.completedStages?.includes("Cutting")).length;
      const inPolishing = batchItems.filter((i) => i.currentStage?.toLowerCase() === "polishing").length;
      const inPairing = batchItems.filter((i) => i.currentStage === "Pairing").length;
      const inDgu = batchItems.filter((i) => i.currentStage === "DGU").length;
      const inLamination = batchItems.filter((i) => i.currentStage === "Lamination").length;
      const inPacking = batchItems.filter((i) => String(i.currentStage) === "Packing IGU" || String(i.currentStage) === "Auto Clave").length;
      const inFinished = batchItems.filter((i) => i.currentStage === "Finished").length;
      const completedPieces = inFinished;
      const totalSqm = batchItems.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
      const isCompleted = totalPieces > 0 && completedPieces >= totalPieces;
      const isPending = completedPieces === 0 && inPacking === 0 && inDgu === 0 && inLamination === 0 && inPairing === 0 && inPolishing === 0 && batchItems.every((i) => i.currentStage === "Cutting" && !i.completedStages?.length);
      const status = isCompleted ? "Completed" : isPending ? (pi.status === "Pending" ? "Pending" : "In Production") : "In Production";
      return { totalPieces, completedPieces, totalSqm, status, inCutting, inPolishing, inPairing, inLamination, inDgu, inFinished, progressPct: totalPieces > 0 ? Math.round((completedPieces / totalPieces) * 100) : 0 };
    }
    const isCompleted = (pi.completedItemsCount || 0) >= (pi.totalQty || pi.itemsCount || 1) && (pi.itemsCount || 0) > 0;
    return { totalPieces: pi.totalQty || pi.itemsCount || 0, completedPieces: pi.completedItemsCount || 0, totalSqm: pi.totalSqm || 0, status: isCompleted ? "Completed" : (pi.status || "Pending"), inCutting: 0, inPolishing: 0, inPairing: 0, inLamination: 0, inDgu: 0, inFinished: 0, progressPct: 0 };
  }, [batchItemsLookup]);

  const uploadedPdfsSummary = useMemo(() => {
    const map = new Map<string, { fileName: string; batches: PIMaster[]; totalPieces: number; completedPieces: number; totalSqm: number; customers: string[]; projects: string[]; uploadedAt: string; finish: "Clear" | "Colour" | "Mixed" }>();
    pis.forEach((pi) => {
      const rawFileName = pi.fileName || (pi.jobOrderNumber ? `${pi.jobOrderNumber}.pdf` : `${pi.piNumber}.pdf`);
      const key = rawFileName.trim().toLowerCase();
      if (!map.has(key)) { map.set(key, { fileName: pi.fileName || rawFileName, batches: [], totalPieces: 0, completedPieces: 0, totalSqm: 0, customers: [], projects: [], uploadedAt: pi.createdAt || pi.issueDate || "", finish: pi.colorOrClear === "Colour" ? "Colour" : "Clear" }); }
      const entry = map.get(key)!; entry.batches.push(pi); const m = getBatchMetrics(pi); entry.totalPieces += m.totalPieces; entry.completedPieces += m.completedPieces; entry.totalSqm += m.totalSqm; const cust = (pi.customerName || "").trim(); if (cust && !entry.customers.includes(cust)) entry.customers.push(cust); const proj = (pi.projectName || "").trim(); if (proj && !entry.projects.includes(proj)) entry.projects.push(proj); if (entry.finish !== "Mixed") { if ((pi.colorOrClear === "Colour" && entry.finish === "Clear") || (pi.colorOrClear !== "Colour" && entry.finish === "Colour")) entry.finish = "Mixed"; }
    });
    return Array.from(map.values()).sort((a, b) => a.fileName.localeCompare(b.fileName, undefined, { sensitivity: "base" }));
  }, [pis, getBatchMetrics]);

  const totalUploadedPdfs = uploadedPdfsSummary.length;
  const clearPdfCount = uploadedPdfsSummary.filter((p) => p.finish === "Clear").length;
  const colourPdfCount = uploadedPdfsSummary.filter((p) => p.finish === "Colour" || p.finish === "Mixed").length;
  const clearBatchesCount = pis.filter((p) => p.colorOrClear !== "Colour").length;
  const colourBatchesCount = pis.filter((p) => p.colorOrClear === "Colour").length;

  const sortedAndFilteredPIs = useMemo(() => [...pis].filter((pi) => { if (piFinishFilter === "CLEAR" && pi.colorOrClear === "Colour") return false; if (piFinishFilter === "COLOUR" && pi.colorOrClear !== "Colour") return false; if (selectedPdfFilter !== "ALL") { const pFileName = (pi.fileName || (pi.jobOrderNumber ? `${pi.jobOrderNumber}.pdf` : `${pi.piNumber}.pdf`)).trim().toLowerCase(); if (pFileName !== selectedPdfFilter.trim().toLowerCase()) return false; } if (!piSearchTerm.trim()) return true; const terms = piSearchTerm.toLowerCase().trim().split(/\s+/).filter(Boolean); return terms.every((term) => (pi.piNumber && pi.piNumber.toLowerCase().includes(term)) || (pi.customerName && pi.customerName.toLowerCase().includes(term)) || (pi.projectName && pi.projectName.toLowerCase().includes(term)) || (pi.batchNo && pi.batchNo.toLowerCase().includes(term)) ); }).sort((a, b) => { let valA: any = a[sortField]; let valB: any = b[sortField]; if (typeof valA === "string") valA = valA.toLowerCase(); if (typeof valB === "string") valB = valB.toLowerCase(); if (valA < valB) return sortOrder === "asc" ? -1 : 1; if (valA > valB) return sortOrder === "asc" ? 1 : -1; return String(a.id || "").localeCompare(String(b.id || "")); }), [pis, piFinishFilter, selectedPdfFilter, piSearchTerm, sortField, sortOrder]);

  const totalPages = Math.ceil(sortedAndFilteredPIs.length / pageSize) || 1;
  const paginatedPIs = sortedAndFilteredPIs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSort = (field: typeof sortField) => { if (sortField === field) setSortOrder(sortOrder === "asc" ? "desc" : "asc"); else { setSortField(field); setSortOrder("desc"); } };
  const renderSortIcon = (field: typeof sortField) => sortField !== field ? <ArrowUpDown className="w-3 h-3 ml-1 opacity-40 inline" /> : sortOrder === "asc" ? <ChevronUp className="w-3.5 h-3.5 ml-1 text-blue-600 inline font-bold" /> : <ChevronDown className="w-3.5 h-3.5 ml-1 text-blue-600 inline font-bold" />;

  const openPIDetails = async (pi: PIMaster) => {
    try { const res = await fetch(`/api/pi/${pi.id}`); if (!res.ok) throw new Error("Failed to fetch PI details"); const data = await res.json(); setSelectedPI(data.pi); setSelectedPIItems(data.items); setPiModalOpen(true); } catch (err: any) { toast.error(err.message); }
  };

  const handleDeletePI = async (piId: string) => {
    const targetPI = pis.find((p) => p.id === piId || p.piNumber === piId);
    const batchNumber = targetPI ? formatBatchNumber(targetPI.batchNo || targetPI.piNumber) : piId;
    if (userRole === "Operator") { toast.error("You do not have permission to delete batches"); return; }
    if (!window.confirm(`Are you sure you want to delete Batch ${batchNumber} and all its glass items?`)) return;
    try { const res = await fetch(`/api/pi/${piId}`, { method: "DELETE", headers: getAuthHeaders() }); if (!res.ok) throw new Error("Failed to delete"); toast.success(`Batch ${batchNumber} deleted!`); if (selectedPI && (selectedPI.id === piId || selectedPI.piNumber === piId)) { setSelectedPI(null); setSelectedPIItems([]); } fetchData(true); } catch (err: any) { toast.error(err.message); }
  };

  const handleReleaseToProduction = async (piId: string) => {
    const targetPI = pis.find((p) => p.id === piId || p.piNumber === piId);
    const isSticker = targetPI?.piNumber?.startsWith("STK-") || targetPI?.piNumber?.startsWith("SFO-") || targetPI?.id?.startsWith("stk-");
    const docLabel = isSticker ? "Sticker batch" : "PI document";
    if (userRole === "Operator") { toast.error(`You do not have permission to release ${docLabel.toLowerCase()}s to production`); return; }
    try { const res = await fetch(`/api/pi/${piId}/release`, { method: "POST", headers: getAuthHeaders() }); if (!res.ok) throw new Error("Failed to release"); toast.success(`${docLabel} released to production!`); fetchData(true); } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="h-screen bg-[#f8fafc] text-slate-900 flex font-sans overflow-hidden">
      <AppSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} activeTab="pis" setActiveTab={(tab) => navigate(`/app/${tab}`)} stats={stats} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="shrink-0 bg-white border-b border-slate-200 px-5 py-2.5 flex items-center justify-between z-30 shadow-xs">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"><Menu className="w-5 h-5" /></button>
            <div className="hidden md:block pl-2 border-l border-slate-200 ml-1"><h1 className="font-extrabold text-sm tracking-tight text-slate-900 leading-none uppercase">STICKER &amp; BATCHES UPLOAD</h1><p className="text-[11px] text-slate-500 font-medium leading-tight">Manage {totalUploadedPdfs} uploaded PDF{totalUploadedPdfs===1?"":"s"} ({pis.length} batches)</p></div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setUserMenuOpen(!userMenuOpen); setNotificationsOpen(false); }} className="flex items-center gap-2 pl-2 border-l border-slate-200 hover:opacity-80 transition-opacity"><div className="w-8 h-8 rounded-full bg-[#1a3a6b] text-white font-bold text-xs flex items-center justify-center">{user?.name?.charAt(0).toUpperCase() || "U"}</div><div className="hidden sm:block"><div className="text-xs font-bold text-slate-900">{user?.name || "User"}</div><div className="text-[10px] text-slate-500">Workstation Access</div></div></button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto bg-[#f8fafc] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3 min-w-0"><div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm"><Boxes className="w-5 h-5" /></div><div className="min-w-0"><h2 className="text-lg font-black text-slate-900">Sticker &amp; Batches Upload</h2><p className="text-xs text-slate-500 mt-0.5">Track and manage {totalUploadedPdfs} uploaded PDF{totalUploadedPdfs===1?" file":" files"} ({pis.length} batches)</p></div></div>
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => setUploadedPdfsModalOpen(true)} size="sm" variant="outline" className="border-rose-200 text-rose-700 bg-rose-50/70 hover:bg-rose-100 font-bold text-xs gap-1.5 rounded-xl shadow-xs h-9 px-3.5"><FileText className="w-3.5 h-3.5 text-rose-600" /> View Uploaded PDFs ({totalUploadedPdfs})</Button>
              <Button ref={batchExportBtnRef} size="sm" onClick={() => { const willOpen = !isBatchExportOpen; if (willOpen && batchExportBtnRef.current) { const rect = batchExportBtnRef.current.getBoundingClientRect(); setBatchExportPos({ top: rect.bottom + 6, right: window.innerWidth - rect.right }); } setIsBatchExportOpen(willOpen); }} className="bg-gradient-to-r from-emerald-500 to-emerald-700 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 rounded-xl shadow-xs h-9 px-3.5"><FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel <ChevronDown className={`w-3 h-3 transition-transform ${isBatchExportOpen ? "rotate-180" : ""}`} /></Button>
              {isBatchExportOpen && batchExportPos && ReactDOM.createPortal(<div style={{position:"fixed",top:batchExportPos.top,right:batchExportPos.right,zIndex:9999}} className="w-72 bg-white border-2 border-emerald-300 rounded-2xl shadow-2xl p-2 space-y-1 animate-in fade-in zoom-in-95"><div className="px-2.5 py-1.5 text-[11px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100">Export Excel Options</div><button onClick={()=>{setIsBatchExportOpen(false);import("@/lib/excelExport").then(m=>m.exportStageWipToExcel("Cutting",items,"All_Batch_Items_Full",pis));}} className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 transition-colors flex items-center gap-2"><FileSpreadsheet className="w-4 h-4 text-emerald-600" /><div><div>Export All Items ({items.length} Items)</div><div className="text-[10px] text-slate-400">Full item list across all batches</div></div></button>{pis.map(pi=><button key={pi.id} onClick={()=>{setIsBatchExportOpen(false);const batchItems=items.filter(i=>i.piId===pi.id||i.piNumber===pi.piNumber);import("@/lib/excelExport").then(m=>m.exportBatchProgressMatrixToExcel(pi,batchItems));}} className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-900 transition-colors flex items-center gap-2"><FileText className="w-4 h-4 text-blue-600" /><div><div>Batch {formatBatchNumber(pi.piNumber)||pi.piNumber}</div><div className="text-[10px] text-slate-400">{pi.customerName} — Progress matrix</div></div></button>)}</div>,document.body)}
              {(userRole==="Admin"||userRole==="Supervisor")&&(<><Button onClick={()=>setStickerUploadModalOpen(true)} size="sm" variant="outline" className="border-slate-300 text-slate-700 bg-white hover:bg-slate-50 font-bold text-xs gap-1.5 rounded-xl shadow-xs h-9 px-3.5"><Upload className="w-3.5 h-3.5 text-blue-600" /> Upload Sticker PDF</Button><Button onClick={()=>setManualPIModalOpen(true)} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 rounded-xl shadow-xs h-9 px-3.5"><Plus className="w-3.5 h-3.5" /> Manual Entry</Button></>)}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs cursor-pointer hover:border-rose-300 hover:shadow-md transition-all" onClick={()=>setUploadedPdfsModalOpen(true)}><div className="flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Uploaded PDFs</h3><strong className="text-2xl font-black text-slate-900">{totalUploadedPdfs} <span style={{fontSize:"16px"}}>{totalUploadedPdfs===1?"File":"Files"}</span></strong><div className="mt-1 text-rose-600 font-bold text-[11px] flex items-center gap-1"><FileText className="w-3 h-3" /> View {totalUploadedPdfs} Source {totalUploadedPdfs===1?"PDF":"PDFs"}</div></div><div className="w-12 h-12 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center text-white"><FileText className="w-6 h-6" /></div></div></div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs"><div className="flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Active Batches</h3><strong className="text-2xl font-black text-slate-900">{pis.length} <span style={{fontSize:"16px"}}>Batches</span></strong><div className="mt-1 text-emerald-600 font-bold text-[11px]">In Production</div></div><div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center"><Layers className="w-6 h-6 text-blue-600" /></div></div></div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs"><div className="flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Glass Units</h3><strong className="text-2xl font-black text-slate-900">{pis.reduce((a,b)=>a+(b.totalQty||b.itemsCount||0),0)} <span style={{fontSize:"16px"}}>Units</span></strong><div className="mt-1 text-blue-600 font-bold text-[11px]">{items.length} {items.length===1?"Piece":"Pieces"} Tracked</div></div><div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center"><Boxes className="w-6 h-6 text-emerald-600" /></div></div></div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs"><div className="flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Clear Batches</h3><strong className="text-2xl font-black text-slate-900">{clearBatchesCount} <span style={{fontSize:"16px"}}>Orders</span></strong><div className="mt-1 text-cyan-700 font-bold text-[11px]">{clearPdfCount} Clear {clearPdfCount===1?"PDF":"PDFs"}</div></div><div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-cyan-700 flex items-center justify-center text-white"><Truck className="w-6 h-6" /></div></div></div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs"><div className="flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Coloured Batches</h3><strong className="text-2xl font-black text-slate-900">{colourBatchesCount} <span style={{fontSize:"16px"}}>Orders</span></strong><div className="mt-1 text-purple-700 font-bold text-[11px]">{colourPdfCount} Coloured {colourPdfCount===1?"PDF":"PDFs"}</div></div><div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center text-white"><Briefcase className="w-6 h-6" /></div></div></div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-3 mb-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl border border-slate-200/80">
                  <button onClick={()=>setPiFinishFilter("ALL")} className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${piFinishFilter==="ALL"?"bg-white text-slate-900 shadow-xs ring-1 ring-slate-200":"text-slate-600 hover:text-slate-900 hover:bg-white/50"}`}><span>All Glass</span><span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${piFinishFilter==="ALL"?"bg-slate-200 text-slate-800":"bg-slate-200/60 text-slate-600"}`}>{pis.length}</span></button>
                  <button onClick={()=>setPiFinishFilter("CLEAR")} className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${piFinishFilter==="CLEAR"?"bg-cyan-600 text-white shadow-xs":"text-cyan-800 hover:bg-cyan-100/60"}`}><span>Clear Glass</span><span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${piFinishFilter==="CLEAR"?"bg-white/20 text-white":"bg-cyan-200 text-cyan-900"}`}>{clearBatchesCount}</span></button>
                  <button onClick={()=>setPiFinishFilter("COLOUR")} className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${piFinishFilter==="COLOUR"?"bg-purple-600 text-white shadow-xs":"text-purple-800 hover:bg-purple-100/60"}`}><span>Coloured Glass</span><span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${piFinishFilter==="COLOUR"?"bg-white/20 text-white":"bg-purple-200 text-purple-900"}`}>{colourBatchesCount}</span></button>
                </div>
                {uploadedPdfsSummary.length>1&&(<div className="flex items-center gap-2 bg-slate-50 border border-slate-200/90 rounded-xl px-3 py-1.5 shadow-2xs"><FileText className="w-3.5 h-3.5 text-rose-500" /><select value={selectedPdfFilter} onChange={e=>setSelectedPdfFilter(e.target.value)} className="bg-transparent border-none outline-none text-xs font-bold text-slate-700 cursor-pointer"><option value="ALL">All PDFs</option>{uploadedPdfsSummary.map(p=><option key={p.fileName} value={p.fileName.toLowerCase()}>{p.fileName} ({p.batches.length} batches)</option>)}</select></div>)}
              </div>
              <div className="flex items-center gap-2">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><Input placeholder="Search batches, customers, projects..." value={piSearchTerm} onChange={e=>setPiSearchTerm(e.target.value)} className="w-64 sm:w-80 pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-xl shadow-xs focus:border-blue-500 focus:ring-1 focus:ring-blue-500" /></div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-bold text-slate-500 uppercase tracking-wider"><th className="px-4 py-3 cursor-pointer select-none flex items-center gap-1" onClick={()=>handleSort("piNumber")}>Batch No {renderSortIcon("piNumber")}</th><th className="px-4 py-3 cursor-pointer select-none flex items-center gap-1" onClick={()=>handleSort("customerName")}>Customer {renderSortIcon("customerName")}</th><th className="px-4 py-3 cursor-pointer select-none flex items-center gap-1" onClick={()=>handleSort("projectName")}>Project {renderSortIcon("projectName")}</th><th className="px-4 py-3">Current Stage</th><th className="px-4 py-3 cursor-pointer select-none flex items-center gap-1" onClick={()=>handleSort("itemsCount")}>Finished / Total {renderSortIcon("itemsCount")}</th><th className="px-4 py-3 cursor-pointer select-none flex items-center gap-1" onClick={()=>handleSort("totalSqm")}>SQM {renderSortIcon("totalSqm")}</th><th className="px-4 py-3 cursor-pointer select-none flex items-center gap-1" onClick={()=>handleSort("createdAt")}>Uploaded At {renderSortIcon("createdAt")}</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody>{paginatedPIs.length>0?paginatedPIs.map(pi=>{const m=getBatchMetrics(pi);return <tr key={pi.id} className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={()=>openPIDetails(pi)}><td className="px-4 py-3"><span className="w-2 h-2 rounded-full bg-blue-500 inline-block mr-2" /><u className="font-black">{formatBatchNumber(pi.batchNo||pi.piNumber)}</u><ChevronRight className="w-3.5 h-3.5 text-slate-300 ml-1" /></td><td className="px-4 py-3">{pi.customerName}</td><td className="px-4 py-3">{pi.projectName||"—"}</td><td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">{m.status==="Completed"?"Finished":m.status==="In Production"?"In Production":"Cutting"}</span></td><td className="px-4 py-3"><strong>{m.completedPieces} / {m.totalPieces} pcs</strong><div className="w-full h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden"><div className="h-full bg-blue-500 rounded-full transition-all" style={{width:`${Math.max(5,m.progressPct)}%`}} /></div></td><td className="px-4 py-3">{m.totalSqm.toFixed(2)} m²</td><td className="px-4 py-3">{formatPlatformDate(pi.createdAt||pi.issueDate)}<br/><small className="text-slate-400">{formatPlatformTime(pi.createdAt)}</small></td><td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${m.status==="Completed"?"bg-emerald-100 text-emerald-800 border border-emerald-200":m.status==="In Production"?"bg-blue-100 text-blue-800 border border-blue-200":"bg-amber-100 text-amber-800 border border-amber-200"}`}>{m.status.toUpperCase()}</span></td><td className="px-4 py-3 text-right"><div className="flex items-center justify-end gap-1.5"><button onClick={e=>{e.stopPropagation();openPIDetails(pi);}} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="View Details"><Eye className="w-4 h-4" /></button><button onClick={e=>{e.stopPropagation();handleReleaseToProduction(pi.id);}} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="Release to Production"><CheckCircle className="w-4 h-4" /></button>{(userRole==="Admin"||userRole==="Supervisor")&&<button onClick={e=>{e.stopPropagation();handleDeletePI(pi.id);}} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors" title="Delete Batch"><Trash2 className="w-4 h-4" /></button>}</div></td></tr>;}):<tr><td colSpan={9} className="text-center py-12 text-slate-400 font-medium">No batches found. Upload a sticker PDF to get started.</td></tr>}</tbody></table></div>
            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between"><div className="text-sm text-slate-600">Showing {((currentPage-1)*pageSize)+1} to {Math.min(currentPage*pageSize,sortedAndFilteredPIs.length)} of {sortedAndFilteredPIs.length} batches</div><div className="flex items-center gap-1"><button onClick={()=>setCurrentPage(p=>Math.max(1,p-1))} disabled={currentPage===1} className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"><ChevronLeft className="w-4 h-4" /></button><span className="px-3 text-sm font-bold text-slate-700">{currentPage} / {totalPages}</span><button onClick={()=>setCurrentPage(p=>Math.min(totalPages,p+1))} disabled={currentPage===totalPages} className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"><ChevronRight className="w-4 h-4" /></button></div></div>
          </div>
        </main>
      </div>
    </div>
  );
}