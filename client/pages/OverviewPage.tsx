import React, { useMemo, useState, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  Upload,
  ScanLine,
  Search,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Check,
  Box,
  Layers,
  Flame,
  Building2,
  Briefcase,
  ShieldCheck,
  ClipboardList,
  Trash2,
  Grid,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  Menu,
  Bell,
  Sun,
  ArrowRight,
  ArrowLeft,
  Plus,
  Eye,
  Printer,
  Sparkles,
  RotateCw,
  Clock,
  Activity,
  X,
  Gauge,
  Zap,
  Workflow,
  Factory,
  Percent,
  SlidersHorizontal,
  Timer,
  Boxes,
  Truck,
  Scissors,
  Radio,
  Filter,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Calendar,
  FolderOpen,
  Folder,
  ExternalLink,
  LogOut,
  Users,
  Globe,
  MapPin,
  Settings,
  FileSpreadsheet,
  Scissors as ScissorsIcon,
  Sparkles as SparklesIcon,
  Factory as FactoryIcon,
  Layers as LayersIcon,
  CheckCircle as CheckCircleIcon,
  Boxes as BoxesIcon,
  Flame as FlameIcon,
  Truck as TruckIcon,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PIMaster, GlassItem, DashboardStats, UserRole, ProductionStage, SystemNotification, RejectRecord, ReworkRecord } from "@shared/api";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { toast } from "sonner";
import { AppSidebar } from "@/components/AppSidebar";
import { useAuth } from "@/context/AuthContext";
import { formatBatchNumber, formatPlatformDate, formatPlatformTime, getItemFinish, isDguGlass, isLaminatedGlass, isDlguGlass, isDispatchedItem, calculateAssembledUnits, countPackingUnits, parseRackInfo, isPackingIguItem, isPackingLamiItem, isItemInPackingStage, isItemInFinishedStage, isItemCompleted, getAllocatedPackingRack, getActivePackingShift } from "@/lib/utils";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { scannerAudio } from "@/lib/audioBeep";
import { findBestMatchingItem, cleanScannedBarcode, evaluateScanStatus } from "@/lib/barcode";
import { parseRackBarcode, formatRackBarcode } from "@shared/barcodeConfig";
import { subscribeProductionEvents } from "@/lib/productionEvents";
import { useProductionData, useProductionDataAuth } from "@/context/ProductionDataContext";

// Lazy-load heavy modals
const ManualPIModal = React.lazy(() =>
  import("@/components/ManualPIModal").then((m) => ({ default: m.ManualPIModal }))
);
const PIDocumentModal = React.lazy(() =>
  import("@/components/PIDocumentModal").then((m) => ({ default: m.PIDocumentModal }))
);
const BarcodeStickerModal = React.lazy(() =>
  import("@/components/BarcodeStickerModal").then((m) => ({ default: m.BarcodeStickerModal }))
);
const ScanLookupModal = React.lazy(() =>
  import("@/components/ScanLookupModal").then((m) => ({ default: m.ScanLookupModal }))
);
const RejectReworkModal = React.lazy(() =>
  import("@/components/RejectReworkModal").then((m) => ({ default: m.RejectReworkModal }))
);
const ReportsView = React.lazy(() =>
  import("@/components/ReportsView").then((m) => ({ default: m.ReportsView }))
);
const PerformanceAnalyticsView = React.lazy(() =>
  import("@/components/PerformanceAnalyticsView").then((m) => ({ default: m.PerformanceAnalyticsView }))
);
const DispatchedHistoryView = React.lazy(() =>
  import("@/components/DispatchedHistoryView").then((m) => ({ default: m.DispatchedHistoryView }))
);
const PackingListView = React.lazy(() =>
  import("@/components/PackingListView").then((m) => ({ default: m.PackingListView }))
);
const ProductionStageView = React.lazy(() =>
  import("@/components/ProductionStageView").then((m) => ({ default: m.ProductionStageView }))
);
const SettingsView = React.lazy(() =>
  import("@/components/SettingsView").then((m) => ({ default: m.SettingsView }))
);
const ProductionOverviewView = React.lazy(() =>
  import("@/components/ProductionOverviewView").then((m) => ({ default: m.ProductionOverviewView }))
);
const StickerUploaderModal = React.lazy(() =>
  import("@/components/StickerUploaderModal").then((m) => ({ default: m.StickerUploaderModal }))
);
const UploadedPdfsModal = React.lazy(() =>
  import("@/components/UploadedPdfsModal").then((m) => ({ default: m.UploadedPdfsModal }))
);

// Reused Intl formatters
const SUMMARY_DATE_FMT_GB = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", day: "2-digit", month: "2-digit", year: "numeric" });
const SUMMARY_DATE_FMT_CA = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" });

// Standalone Dubai Live Clock
const DubaiClock: React.FC = React.memo(() => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);

  const dateStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(now);

  return (
    <div className="flex flex-col leading-none text-right select-none">
      <span className="text-[11px] font-black text-slate-800">{dateStr}</span>
      <span className="text-[11px] font-mono font-bold text-slate-500">{timeStr}</span>
    </div>
  );
});

export default function OverviewPage() {
  const navigate = useNavigate();
  const { user, role: userRole, logout, getAuthHeaders, canAccessTab, isOnline } = useAuth();
  const {
    items,
    pis,
    stats,
    rejects,
    reworks,
    notifications,
    loading,
    lastUpdated,
    fetchData,
    syncData,
    optimisticAdvance,
    markNotificationsRead,
    deleteNotification,
    clearAllNotifications,
    setIsOnline,
  } = useProductionData();
  
  const { setAuthHeaders } = useProductionDataAuth();

  // Sync auth headers when they change
  useEffect(() => {
    setAuthHeaders(getAuthHeaders());
  }, [getAuthHeaders, setAuthHeaders]);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState<"all" | "unread" | "alerts">("all");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [activeSummarySlice, setActiveSummarySlice] = useState<"all" | "completed" | "inProgress" | "pending" | "rejected">("all");
  const [overviewThroughputStage, setOverviewThroughputStage] = useState<string>("Cutting");
  const [summaryTimeFilter, setSummaryTimeFilter] = useState<"Today" | "Week" | "Month" | "All">("Today");
  const [summaryFilterDropdownOpen, setSummaryFilterDropdownOpen] = useState(false);
  
  const notificationsRef = React.useRef<HTMLDivElement>(null);
  const userMenuRef = React.useRef<HTMLDivElement>(null);
  const recentLocalScansRef = React.useRef<Map<string, number>>(new Map());
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  // Auto-hide popovers when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Memoized computations for overview
  const pipelineMetrics = useMemo(() => {
    const isColour = (i: GlassItem) => getItemFinish(i) === "Colour";

    const cuttingItems = items.filter((i) => !isDispatchedItem(i) && (i.currentStage?.toLowerCase() === "cutting" || (!i.currentStage && i.status !== "Rejected")) && i.status !== "Rejected");
    const polishingItems = items.filter((i) => !isDispatchedItem(i) && i.currentStage?.toLowerCase() === "polishing" && i.status !== "Rejected");
    const pairingItems = items.filter((i) => !isDispatchedItem(i) && i.currentStage?.toLowerCase() === "pairing" && i.status !== "Rejected");
    const dguItems = items.filter((i) => !isDispatchedItem(i) && i.currentStage?.toLowerCase() === "dgu" && i.status !== "Rejected" && i.status !== "Completed");
    const laminationItems = items.filter((i) => !isDispatchedItem(i) && i.currentStage?.toLowerCase() === "lamination" && i.status !== "Rejected");
    const finishedItems = items.filter((i) => !isDispatchedItem(i) && i.currentStage?.toLowerCase() === "finished" && i.status !== "Rejected");
    const dispatchedList = items.filter((i) => isDispatchedItem(i) && i.status !== "Rejected");
    const unresolvedRejectSerials = new Set(rejects.filter((r) => !(r as any).resolved).map((r) => r.serialNumber));
    const unresolvedReworkSerials = new Set(reworks.filter((rw) => !(rw as any).resolved).map((rw) => rw.serialNumber));
    const rejectedItems = items.filter((i) => (i.status === "Rejected" || ((i as any).isRejected && i.status !== "Completed") || unresolvedRejectSerials.has(i.serialNumber)) && i.status !== "Completed");
    const reworkItems = items.filter((i) => (i.status === "Reworking" || ((i as any).isReworking && i.status !== "Completed") || unresolvedReworkSerials.has(i.serialNumber)) && i.status !== "Completed" && i.status !== "Rejected");

    const totalItems = items.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const cuttingCount = cuttingItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const polishingCount = polishingItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const pairingCount = pairingItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const dguCount = dguItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const laminationCount = laminationItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const finishedCount = finishedItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const rejectedCount = stats?.rejectItems !== undefined ? stats.rejectItems : rejectedItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const reworkCount = stats?.reworkItems !== undefined ? stats.reworkItems : reworkItems.reduce((acc, curr) => acc + (curr.qty || 1), 0);

    const totalSqm = items.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
    const cuttingSqm = cuttingItems.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
    const polishingSqm = polishingItems.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
    const pairingSqm = pairingItems.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
    const dguSqm = dguItems.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
    const laminationSqm = laminationItems.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
    const finishedSqm = finishedItems.reduce((acc, curr) => acc + (curr.sqm || 0), 0);

    const distinctCuttingSheets = new Set(cuttingItems.map((i) => i.rackNo || "1")).size;

    const cuttingColour = cuttingItems.filter(isColour).reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const cuttingClear = cuttingCount - cuttingColour;
    const polishingColour = polishingItems.filter(isColour).reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const polishingClear = polishingCount - polishingColour;

    return {
      totalItems,
      totalSqm,
      cuttingItems: cuttingCount,
      cuttingSqm,
      cuttingColour,
      cuttingClear,
      distinctCuttingSheets,
      polishingItems: polishingCount,
      polishingSqm,
      polishingColour,
      polishingClear,
      pairingItems: pairingCount,
      pairingSqm,
      dguItems: dguCount,
      dguSqm,
      laminationItems: laminationCount,
      laminationSqm,
      finishedItems: finishedCount,
      finishedSqm,
      rejectedItems: rejectedCount,
      reworkItems: reworkCount,
    };
  }, [items, rejects, reworks, stats]);

  const effectiveStats = useMemo(() => {
    const dguUnitsCount = pipelineMetrics.dguItems > 0 ? pipelineMetrics.dguItems : 0;

    const uniqueStickerUploads = new Set(
      pis.map((p) => (p.customerName || "Unassigned Customer").trim()).filter(Boolean)
    ).size;

    const isPackingIguItem = (i: GlassItem) => {
      if (isDispatchedItem(i) || i.status === "Rejected") return false;
      const isIgu = isDguGlass(i) || isDlguGlass(i) || (i as any).glassCategory === "DGU" || (i as any).glassCategory === "DLGU";
      if (!isIgu) return false;
      if (i.sentToFinished) return false;
      if (i.packingRackNo && parseRackInfo(i.packingRackNo).rackNo === "Direct Finish") return false;
      if (i.packingRackNo) return true;
      const sentFromUpstream =
        i.currentStage === "Finished" ||
        (i.completedStages && (i.completedStages.includes("DGU") || i.completedStages.includes("Finished")));
      return Boolean(sentFromUpstream);
    };

    const isPackingLamiItem = (i: GlassItem) => {
      if (isDispatchedItem(i) || i.status === "Rejected") return false;
      const isIgu = isDguGlass(i) || isDlguGlass(i) || (i as any).glassCategory === "DGU" || (i as any).glassCategory === "DLGU";
      if (isIgu) return false;
      const isLami = isLaminatedGlass(i) || (i as any).glassCategory === "Lamination";
      if (!isLami) return false;
      if (i.sentToFinished) return false;
      if (i.packingRackNo && parseRackInfo(i.packingRackNo).rackNo === "Direct Finish") return false;
      if (i.packingRackNo) return true;
      const sentFromUpstream =
        i.currentStage === "Finished" ||
        (i.completedStages && (i.completedStages.includes("Lamination") || i.completedStages.includes("Finished")));
      return Boolean(sentFromUpstream);
    };

    const packingIguCount = countPackingUnits(items.filter(isPackingIguItem), "IGU");
    const packingLamiCount = countPackingUnits(items.filter(isPackingLamiItem), "LAMI");
    const finishedIguUnits = countPackingUnits(
      items.filter(
        (i) =>
          isItemInFinishedStage(i) &&
          (isDguGlass(i) || isDlguGlass(i) || (i as any).glassCategory === "DGU" || (i as any).glassCategory === "DLGU")
      ),
      "IGU"
    );
    const finishedLamiUnits = countPackingUnits(
      items.filter(
        (i) =>
          isItemInFinishedStage(i) &&
          !isDguGlass(i) &&
          !isDlguGlass(i) &&
          (i as any).glassCategory !== "DGU" &&
          (i as any).glassCategory !== "DLGU"
      ),
      "LAMI"
    );
    const packedFinishedUnits = finishedIguUnits + finishedLamiUnits;

    return {
      totalPI: pis.length || (stats?.totalPI ?? 0),
      stickerUploadCount: pis.length > 0 ? uniqueStickerUploads : (stats?.stickerUploadCount ?? 0),
      pendingPI: pis.filter((p) => p.status === "Pending" || p.status === "In Production").length || (stats?.pendingPI ?? 0),
      completedPI: pis.filter((p) => p.status === "Completed").length || (stats?.completedPI ?? 0),
      pendingCutting: pipelineMetrics.cuttingItems,
      pendingPolishing: pipelineMetrics.polishingItems,
      pendingPairing: pipelineMetrics.pairingItems,
      pendingDGU: dguUnitsCount,
      pendingLamination: pipelineMetrics.laminationItems,
      pendingPackingIGU: packingIguCount,
      pendingPackingLami: packingLamiCount,
      finishedItems: packedFinishedUnits,
      dispatchedItems: stats?.dispatchedItems !== undefined ? stats.dispatchedItems : pipelineMetrics.finishedItems,
      totalCompletedItems: packedFinishedUnits + (stats?.dispatchedItems !== undefined ? stats.dispatchedItems : pipelineMetrics.finishedItems),
      rejectItems: stats?.rejectItems !== undefined ? stats.rejectItems : pipelineMetrics.rejectedItems,
      reworkItems: stats?.reworkItems !== undefined ? stats.reworkItems : pipelineMetrics.reworkItems,
    };
  }, [stats, pis, items, pipelineMetrics, rejects, reworks]);

  // Overview summary memoized
  const overviewSummary = useMemo(() => {
    const now = new Date();
    const todayDubaiStr = SUMMARY_DATE_FMT_GB.format(now);
    const todayIsoDubai = SUMMARY_DATE_FMT_CA.format(now);
    const unresolvedRejectSerials = new Set(
      rejects.filter((r) => !(r as any).resolved).map((r) => r.serialNumber)
    );

    const filteredSummaryItems: GlassItem[] = [];
    for (const item of items) {
      let include = true;
      if (summaryTimeFilter !== "All") {
        const rawDate = item.optDate || item.delDate || item.updatedAt || (item as any).createdAt || "";
        let formattedItemDate = "";
        let isoItemDate = "";
        if (item.updatedAt) {
          const updated = new Date(item.updatedAt);
          if (!isNaN(updated.getTime())) {
            formattedItemDate = SUMMARY_DATE_FMT_GB.format(updated);
            isoItemDate = SUMMARY_DATE_FMT_CA.format(updated);
          }
        }
        const isToday =
          rawDate.includes(todayDubaiStr) ||
          rawDate.includes(todayIsoDubai) ||
          formattedItemDate === todayDubaiStr ||
          isoItemDate === todayIsoDubai ||
          Boolean(item.dispatchedAt && item.dispatchedAt.startsWith(todayIsoDubai));

        if (summaryTimeFilter === "Today") {
          include = isToday || (!isDispatchedItem(item) && !isItemInFinishedStage(item));
        } else if (summaryTimeFilter === "Week") {
          const itemTime = item.updatedAt ? new Date(item.updatedAt).getTime() : now.getTime();
          const diffDays = Math.abs(now.getTime() - itemTime) / (1000 * 60 * 60 * 24);
          include = diffDays <= 7 || (!isDispatchedItem(item) && !isItemInFinishedStage(item));
        } else if (summaryTimeFilter === "Month") {
          const itemTime = item.updatedAt ? new Date(item.updatedAt).getTime() : now.getTime();
          const diffDays = Math.abs(now.getTime() - itemTime) / (1000 * 60 * 60 * 24);
          include = diffDays <= 30 || (!isDispatchedItem(item) && !isItemInFinishedStage(item));
        }
      }
      if (include) filteredSummaryItems.push(item);
    }

    const rejectedSummaryItems: GlassItem[] = [];
    const completedSummaryItems: GlassItem[] = [];
    const inProgressSummaryItems: GlassItem[] = [];
    const pendingSummaryItems: GlassItem[] = [];

    for (const i of filteredSummaryItems) {
      if (
        (i.status === "Rejected" || ((i as any).isRejected && i.status !== "Completed") || unresolvedRejectSerials.has(i.serialNumber)) &&
        i.status !== "Completed"
      ) {
        rejectedSummaryItems.push(i);
        continue;
      }
      const cleanCompleted =
        !(i as any).isRejected &&
        !unresolvedRejectSerials.has(i.serialNumber) &&
        isItemCompleted(i);
      if (cleanCompleted) {
        completedSummaryItems.push(i);
        continue;
      }
      const cleanBase =
        !(i as any).isRejected &&
        !unresolvedRejectSerials.has(i.serialNumber);
      if (!cleanBase) continue;
      const inProgress =
        i.status === "In Production" ||
        i.status === "Reworking" ||
        isItemInPackingStage(i) ||
        (i.completedStages && i.completedStages.length > 0) ||
        (i.currentStage && i.currentStage !== "Cutting");
      if (inProgress) {
        inProgressSummaryItems.push(i);
      } else {
        pendingSummaryItems.push(i);
      }
    }

    const sumQty = (list: GlassItem[]) => list.reduce((acc, curr) => acc + (curr.qty || 1), 0);
    const totalItems = sumQty(filteredSummaryItems);
    const completedItems = sumQty(completedSummaryItems);
    const inProgressItems = sumQty(inProgressSummaryItems);
    const pendingItems = sumQty(pendingSummaryItems);
    const rejectedItems = stats?.rejectItems !== undefined ? stats.rejectItems : sumQty(rejectedSummaryItems);

    const totalUnitsCalculated = calculateAssembledUnits(filteredSummaryItems).totalUnits;
    const totalUnits = totalItems > 0 ? (totalUnitsCalculated > 0 ? totalUnitsCalculated : Math.ceil(totalItems / 2)) : 0;
    const completedUnitsCalculated = calculateAssembledUnits(completedSummaryItems).totalUnits;
    const completedUnits = completedItems > 0 ? (completedUnitsCalculated > 0 ? completedUnitsCalculated : Math.ceil(completedItems / 2)) : 0;
    const inProgressUnitsCalculated = calculateAssembledUnits(inProgressSummaryItems).totalUnits;
    const inProgressUnits = inProgressItems > 0 ? (inProgressUnitsCalculated > 0 ? inProgressUnitsCalculated : Math.ceil(inProgressItems / 2)) : 0;
    const pendingUnitsCalculated = calculateAssembledUnits(pendingSummaryItems).totalUnits;
    const pendingUnits = pendingItems > 0 ? (pendingUnitsCalculated > 0 ? pendingUnitsCalculated : Math.ceil(pendingItems / 2)) : 0;
    const rejectedUnitsCalculated = calculateAssembledUnits(rejectedSummaryItems).totalUnits;
    const rejectedUnits = rejectedItems > 0 ? (rejectedUnitsCalculated > 0 ? rejectedUnitsCalculated : Math.ceil(rejectedItems / 2)) : 0;

    const grandTotal = Math.max(1, totalItems);
    const grandTotalUnits = Math.max(1, totalUnits);
    const completedPct = totalUnits > 0 ? Math.round((completedUnits / grandTotalUnits) * 100) : (totalItems > 0 ? Math.round((completedItems / grandTotal) * 100) : 0);
    const inProgressPct = totalUnits > 0 ? Math.round((inProgressUnits / grandTotalUnits) * 100) : (totalItems > 0 ? Math.round((inProgressItems / grandTotal) * 100) : 0);
    const pendingPct = totalUnits > 0 ? Math.round((pendingUnits / grandTotalUnits) * 100) : (totalItems > 0 ? Math.round((pendingItems / grandTotal) * 100) : 0);
    const rejectedPct = totalUnits > 0 ? Math.round((rejectedUnits / grandTotalUnits) * 100) : (totalItems > 0 ? Math.round((rejectedItems / grandTotal) * 100) : 0);

    let donutGrad = "#e2e8f0";
    if (totalUnits > 0 || totalItems > 0) {
      if (completedPct === 100) donutGrad = "#10b981";
      else if (inProgressPct === 100) donutGrad = "#3b82f6";
      else if (pendingPct === 100) donutGrad = "#f59e0b";
      else if (rejectedPct === 100) donutGrad = "#ef4444";
      else {
        donutGrad = `conic-gradient(#10b981 0 ${completedPct}%, #3b82f6 ${completedPct}% ${completedPct + inProgressPct}%, #f59e0b ${completedPct + inProgressPct}% ${completedPct + inProgressPct + pendingPct}%, #ef4444 ${completedPct + inProgressPct + pendingPct}% 100%)`;
      }
    }

    return {
      totalItems,
      completedItems,
      inProgressItems,
      pendingItems,
      rejectedItems,
      totalUnits,
      completedUnits,
      inProgressUnits,
      pendingUnits,
      rejectedUnits,
      grandTotal,
      grandTotalUnits,
      completedPct,
      inProgressPct,
      pendingPct,
      rejectedPct,
      donutGrad,
    };
  }, [items, rejects, summaryTimeFilter, stats?.rejectItems]);

  // Pipeline batches for overview
  const pipelineBatches = useMemo(() => {
    const map = new Map<string, {
      id: string;
      piNumber: string;
      customerName: string;
      projectName: string;
      jobOrderNumber: string;
      sfoNo: string;
      items: GlassItem[];
      cuttingCount: number;
      polishingCount: number;
      pairingCount: number;
      dguCount: number;
      laminationCount: number;
      packingIguCount: number;
      packingLamiCount: number;
      finishedCount: number;
      totalSqm: number;
      finish: "Clear" | "Colour";
      primaryStage: "Cutting" | "Polishing" | "Pairing" | "DGU" | "Lamination" | "Packing IGU" | "Auto Clave" | "Finished";
      progress: number;
    }>();

    items.forEach((item) => {
      const key = item.piId || item.piNumber || item.batchNo || "default";
      const parentPI = pis.find((p) => p.id === item.piId || p.piNumber === item.piNumber);
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          piNumber: (item.piNumber || parentPI?.piNumber || `BATCH-${item.batchNo || "1"}`).replace(/^STK-/i, ""),
          customerName: parentPI?.customerName || (item as any).customerName || (item as any).clientName || "Customer",
          projectName: parentPI?.projectName || (item as any).projectName || item.sectionName || "Project",
          jobOrderNumber: parentPI?.jobOrderNumber || item.orderNo || item.sfoNo || "",
          sfoNo: item.sfoNo || parentPI?.sfoNo || "",
          items: [],
          cuttingCount: 0,
          polishingCount: 0,
          pairingCount: 0,
          dguCount: 0,
          laminationCount: 0,
          packingIguCount: 0,
          packingLamiCount: 0,
          finishedCount: 0,
          totalSqm: 0,
          finish: "Clear",
          primaryStage: "Cutting",
          progress: 0,
        });
      }
      const b = map.get(key)!;
      b.items.push(item);
      b.totalSqm += (item.sqm || 0);

      const st = item.currentStage?.toLowerCase();
      const itemPieces = item.qty || 1;
      if (isDispatchedItem(item)) {
      } else if (isPackingIguItem(item)) {
        b.packingIguCount += itemPieces;
      } else if (isPackingLamiItem(item)) {
        b.packingLamiCount += itemPieces;
      } else if (isItemInFinishedStage(item)) {
        b.finishedCount += itemPieces;
      } else if (st === "cutting" || (!item.currentStage && item.status !== "Rejected")) b.cuttingCount += itemPieces;
      else if (st === "polishing") b.polishingCount += itemPieces;
      else if (st === "pairing") b.pairingCount += itemPieces;
      else if (st === "dgu") b.dguCount += itemPieces;
      else if (st === "lamination") b.laminationCount += itemPieces;
      else if (st === "finished") b.finishedCount += itemPieces;
    });

    pis.forEach((p) => {
      if (!map.has(p.id) && !map.has(p.piNumber)) {
        map.set(p.id, {
          id: p.id,
          piNumber: (p.piNumber || "").replace(/^STK-/i, ""),
          customerName: p.customerName || "Customer",
          projectName: p.projectName || "Project",
          jobOrderNumber: p.jobOrderNumber || p.sfoNo || "",
          sfoNo: p.sfoNo || "",
          items: [],
          cuttingCount: p.totalQty || p.itemsCount || 0,
          polishingCount: 0,
          pairingCount: 0,
          dguCount: 0,
          laminationCount: 0,
          packingIguCount: 0,
          packingLamiCount: 0,
          finishedCount: p.completedItemsCount || 0,
          totalSqm: p.totalSqm || 0,
          finish: p.colorOrClear === "Colour" ? "Colour" : "Clear",
          primaryStage: "Cutting",
          progress: (p.totalQty || p.itemsCount) ? Math.round(((p.completedItemsCount || 0) / (p.totalQty || p.itemsCount)) * 100) : 0,
        });
      }
    });

    return Array.from(map.values()).map((b) => {
      const parentPI = pis.find((p) => p.id === b.id || p.piNumber === b.piNumber);
      const clearCount = b.items.filter((i) => getItemFinish(i) === "Clear").reduce((acc, curr) => acc + (curr.qty || 1), 0);
      const colourCount = b.items.filter((i) => getItemFinish(i) === "Colour").reduce((acc, curr) => acc + (curr.qty || 1), 0);

      const isColour =
        parentPI?.colorOrClear === "Colour" ||
        (parentPI as any)?.category?.toLowerCase().includes("colour") ||
        (parentPI as any)?.category?.toLowerCase().includes("color") ||
        colourCount > 0 ||
        b.items.some((i) => i.colorOrClear === "Colour" || getItemFinish(i) === "Colour");

      const finish: "Clear" | "Colour" = isColour ? "Colour" : "Clear";

      let primaryStage: "Cutting" | "Polishing" | "Pairing" | "DGU" | "Lamination" | "Packing IGU" | "Auto Clave" | "Finished" = "Cutting";
      if (b.cuttingCount > 0) primaryStage = "Cutting";
      else if (b.polishingCount > 0) primaryStage = "Polishing";
      else if (b.pairingCount > 0) primaryStage = "Pairing";
      else if (b.dguCount > 0) primaryStage = "DGU";
      else if (b.laminationCount > 0) primaryStage = "Lamination";
      else if (b.packingIguCount > 0) primaryStage = "Packing IGU";
      else if (b.packingLamiCount > 0) primaryStage = "Auto Clave";
      else if (b.finishedCount > 0) primaryStage = "Finished";

      const totalPieces = b.items.reduce((acc, curr) => acc + (curr.qty || 1), 0) || parentPI?.totalQty || parentPI?.itemsCount || 1;
      const progress = Math.round((b.finishedCount / totalPieces) * 100);

      return { ...b, finish, primaryStage, progress };
    });
  }, [items, pis]);

  // Dashboard rack overview
  const dashboardRackOverview = useMemo(() => {
    const rackAItems: GlassItem[] = [];
    const rackBItems: GlassItem[] = [];
    const rackCItems: GlassItem[] = [];
    const rackDItems: GlassItem[] = [];
    const rackEItems: GlassItem[] = [];

    items.forEach((item) => {
      if (!item.packingRackNo) return;
      if (isDispatchedItem(item)) return;
      const { rackNo } = parseRackInfo(item.packingRackNo);
      if (rackNo === "Rack B") rackBItems.push(item);
      else if (rackNo === "Rack C") rackCItems.push(item);
      else if (rackNo === "Rack D") rackDItems.push(item);
      else if (rackNo === "Rack E") rackEItems.push(item);
      else if (rackNo === "Rack A") rackAItems.push(item);
    });

    const metricsA = calculateAssembledUnits(rackAItems);
    const metricsB = calculateAssembledUnits(rackBItems);
    const metricsC = calculateAssembledUnits(rackCItems);
    const metricsD = calculateAssembledUnits(rackDItems);
    const metricsE = calculateAssembledUnits(rackEItems);

    const totalRacked = metricsA.totalUnits + metricsB.totalUnits + metricsC.totalUnits + metricsD.totalUnits + metricsE.totalUnits;
    const totalSqm = parseFloat((metricsA.totalSqm + metricsB.totalSqm + metricsC.totalSqm + metricsD.totalSqm + metricsE.totalSqm).toFixed(2));

    return {
      rackACount: metricsA.totalUnits,
      rackASqm: metricsA.totalSqm,
      rackBCount: metricsB.totalUnits,
      rackBSqm: metricsB.totalSqm,
      rackCCount: metricsC.totalUnits,
      rackCSqm: metricsC.totalSqm,
      rackDCount: metricsD.totalUnits,
      rackDSqm: metricsD.totalSqm,
      rackECount: metricsE.totalUnits,
      rackESqm: metricsE.totalSqm,
      totalRacked,
      totalSqm,
    };
  }, [items]);

  // Recent activity
  const dashboardRecentActivity = useMemo(() => {
    return [...items]
      .filter((i) => i.currentStage && !isDispatchedItem(i))
      .sort((a, b) => {
        const timeB = new Date(b.updatedAt || b.packedAt || b.createdAt || 0).getTime();
        const timeA = new Date(a.updatedAt || a.packedAt || a.createdAt || 0).getTime();
        return timeB - timeA;
      })
      .slice(0, 4);
  }, [items]);

  // Active rack slots
  const activeRackASlot = useMemo(() => {
    try {
      return localStorage.getItem("sejal_finished_packing_rack_slot_Rack A") || localStorage.getItem("sejal_finished_packing_rack_slot") || "25";
    } catch { return "25"; }
  }, []);
  const activeRackBSlot = useMemo(() => {
    try { return localStorage.getItem("sejal_finished_packing_rack_slot_Rack B") || "50"; } catch { return "50"; }
  }, []);
  const activeRackCSlot = useMemo(() => {
    try { return localStorage.getItem("sejal_finished_packing_rack_slot_Rack C") || "1"; } catch { return "1"; }
  }, []);
  const activeRackDSlot = useMemo(() => {
    try { return localStorage.getItem("sejal_finished_packing_rack_slot_Rack D") || "1"; } catch { return "1"; }
  }, []);
  const activeRackESlot = useMemo(() => {
    try { return localStorage.getItem("sejal_finished_packing_rack_slot_Rack E") || "1"; } catch { return "1"; }
  }, []);

  // Uploaded PDFs summary
  const uploadedPdfsSummary = useMemo(() => {
    const map = new Map<string, {
      fileName: string;
      batches: PIMaster[];
      totalPieces: number;
      completedPieces: number;
      totalSqm: number;
      customers: string[];
      projects: string[];
      uploadedAt: string;
      finish: "Clear" | "Colour" | "Mixed";
    }>();

    pis.forEach((pi) => {
      const rawFileName = pi.fileName || (pi.jobOrderNumber ? `${pi.jobOrderNumber}.pdf` : `${pi.piNumber}.pdf`);
      const key = rawFileName.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          fileName: pi.fileName || rawFileName,
          batches: [],
          totalPieces: 0,
          completedPieces: 0,
          totalSqm: 0,
          customers: [],
          projects: [],
          uploadedAt: pi.createdAt || pi.issueDate || "",
          finish: pi.colorOrClear === "Colour" ? "Colour" : "Clear",
        });
      }
      const entry = map.get(key)!;
      entry.batches.push(pi);
      // Simplified metrics for overview
      entry.totalPieces += pi.totalQty || pi.itemsCount || 0;
      entry.completedPieces += pi.completedItemsCount || 0;
      entry.totalSqm += pi.totalSqm || 0;
      const cust = (pi.customerName || "").trim();
      if (cust && !entry.customers.includes(cust)) entry.customers.push(cust);
      const proj = (pi.projectName || "").trim();
      if (proj && !entry.projects.includes(proj)) entry.projects.push(proj);
      if (entry.finish !== "Mixed") {
        if ((pi.colorOrClear === "Colour" && entry.finish === "Clear") || (pi.colorOrClear !== "Colour" && entry.finish === "Colour")) {
          entry.finish = "Mixed";
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.fileName.localeCompare(b.fileName, undefined, { sensitivity: "base" }));
  }, [pis]);

  const totalUploadedPdfs = uploadedPdfsSummary.length;
  const clearPdfCount = uploadedPdfsSummary.filter((p) => p.finish === "Clear").length;
  const colourPdfCount = uploadedPdfsSummary.filter((p) => p.finish === "Colour" || p.finish === "Mixed").length;
  const clearBatchesCount = pis.filter((p) => p.colorOrClear !== "Colour").length;
  const colourBatchesCount = pis.filter((p) => p.colorOrClear === "Colour").length;

  // Barcode scanner handler (simplified for overview - just opens lookup modal)
  const handleGlobalScan = useCallback(async (code: string) => {
    const cleanCode = cleanScannedBarcode(code);
    if (!cleanCode) return;
    // Open scan lookup modal
    // This would need scanModalOpen state - keeping it simple for overview
    console.log("Scanned:", cleanCode);
  }, []);

  useBarcodeScanner({
    enabled: true,
    priority: 0,
    duplicateCooldownMs: 400,
    onScan: handleGlobalScan,
  });

  const handleMarkAllNotificationsRead = async () => {
    try {
      const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
      await markNotificationsRead(unreadIds);
    } catch (err) {
      console.error("Failed to mark all notifications read", err);
    }
  };

  const handleClearDatabase = async () => {
    if (userRole !== "Admin") {
      toast.error("Only Admin role can clear the database");
      return;
    }
    const confirmationText = window.prompt(
      "WARNING: This action will permanently erase ALL Proforma Invoices (PIs), Glass Items, Audit History, Rejects, and Rework logs.\n\nType 'CLEAR DATABASE' to confirm destruction:"
    );
    if (confirmationText !== "CLEAR DATABASE") {
      if (confirmationText !== null) toast.error("Confirmation text did not match. Database clear cancelled.");
      return;
    }
    try {
      const res = await fetch("/api/production/clear-db", { method: "POST", headers: getAuthHeaders() });
      if (!res.ok) throw new Error("Failed to clear database");
      toast.success("Database cleared successfully!");
      fetchData(true);
    } catch (err: any) {
      toast.error(err.message || "Error clearing database");
    }
  };

  const openPIDetails = async (pi: PIMaster) => {
    try {
      const res = await fetch(`/api/pi/${pi.id}`);
      if (!res.ok) throw new Error("Failed to fetch PI details");
      const data = await res.json();
      // Would open modal - simplified
      console.log("PI Details:", data);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleGoBack = () => navigate("/app");

  const {
    totalItems,
    completedItems,
    inProgressItems,
    pendingItems,
    rejectedItems,
    totalUnits,
    completedUnits,
    inProgressUnits,
    pendingUnits,
    rejectedUnits,
    completedPct,
    inProgressPct,
    pendingPct,
    rejectedPct,
    donutGrad,
  } = overviewSummary;

  const now = new Date();

  return (
    <div className="h-screen bg-[#f8fafc] text-slate-900 flex font-sans overflow-hidden">
      <AppSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeTab="overview"
        setActiveTab={(tab) => navigate(`/app/${tab}`)}
        stats={effectiveStats}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="shrink-0 bg-white border-b border-slate-200 px-5 py-2.5 flex items-center justify-between z-30 shadow-xs relative">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors" title="Toggle Sidebar">
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden md:block pl-2 border-l border-slate-200 ml-1">
              <h1 className="font-extrabold text-sm tracking-tight text-slate-900 leading-none uppercase">SEJAL GLASS PRODUCTION OPERATIONS</h1>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">Architectural Glass Processing & Shop Floor Execution System</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden lg:flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 border border-amber-200/80 rounded-xl text-xs font-semibold text-amber-800 shadow-2xs select-none">
                <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <div className="flex flex-col leading-none">
                  <span className="font-black text-slate-800 text-[12px]">36°C</span>
                  <span className="text-[9.5px] text-slate-500 font-medium">Dubai, UAE</span>
                </div>
              </div>
              <DubaiClock />
            </div>
            <div className="flex items-center gap-3 relative">
              <div className="relative" ref={notificationsRef}>
                <button onClick={() => { setNotificationsOpen(!notificationsOpen); setUserMenuOpen(false); }} className="relative p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-slate-200/80 bg-white shadow-2xs" title="Notifications">
                  <Bell className="w-5 h-5 text-slate-700" strokeWidth={2.2} />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#e31e24] text-white text-[10px] font-black flex items-center justify-center shadow-xs border-2 border-white pointer-events-none">{unreadNotifications}</span>
                  )}
                </button>
                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-88 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl p-3.5 z-50 animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="font-extrabold text-xs text-slate-900 tracking-tight">System Notifications</div>
                        <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Live
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {unreadNotifications > 0 && <button onClick={(e) => { e.stopPropagation(); handleMarkAllNotificationsRead(); }} className="text-[10.5px] text-blue-700 font-bold hover:text-blue-900 transition-colors">Mark all read</button>}
                        {notifications.length > 0 && <button onClick={(e) => { e.stopPropagation(); clearAllNotifications(); }} className="text-[10.5px] text-slate-400 font-bold hover:text-rose-500 transition-colors">Clear all</button>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 mb-2.5 pb-2 border-b border-slate-100">
                      <button onClick={() => setNotificationFilter("all")} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${notificationFilter === "all" ? "bg-[#1a3a6b] text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>All ({notifications.length})</button>
                      <button onClick={() => setNotificationFilter("unread")} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${notificationFilter === "unread" ? "bg-[#1a3a6b] text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Unread ({unreadNotifications})</button>
                      <button onClick={() => setNotificationFilter("alerts")} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${notificationFilter === "alerts" ? "bg-[#1a3a6b] text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Alerts ({notifications.filter((n) => n.type === "warning" || n.type === "destructive").length})</button>
                    </div>
                    <div className="space-y-2 text-xs max-h-80 overflow-y-auto pr-0.5">
                      {(() => {
                        const filtered = notifications.filter((n) => { if (notificationFilter === "unread") return !n.read; if (notificationFilter === "alerts") return n.type === "warning" || n.type === "destructive"; return true; });
                        if (filtered.length === 0) return <div className="py-8 text-center text-[11px] text-slate-400 font-medium flex flex-col items-center justify-center gap-1.5"><div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-1"><Bell className="w-4 h-4" /></div><span className="font-semibold text-slate-600">No {notificationFilter !== "all" ? `${notificationFilter} ` : ""}notifications</span><span className="text-[10px] text-slate-400 max-w-[200px]">Live shop floor actions will appear here automatically in real time.</span></div>;
                        return filtered.map((n) => {
                          const isDestructive = n.type === "destructive"; const isWarning = n.type === "warning"; const isSuccess = n.type === "success";
                          return <div key={n.id} onClick={() => markNotificationsRead([n.id])} className={`relative p-2.5 pl-3 pr-7 rounded-xl border transition-all cursor-pointer ${isDestructive ? "bg-rose-50/70 border-rose-200 hover:bg-rose-50" : isWarning ? "bg-amber-50/70 border-amber-200 hover:bg-amber-50" : isSuccess ? "bg-emerald-50/70 border-emerald-200 hover:bg-emerald-50" : "bg-blue-50/70 border-blue-200 hover:bg-blue-50"} ${!n.read ? "ring-2 ring-blue-500/20 shadow-xs" : "opacity-85"}`}><button onClick={(e) => { e.stopPropagation(); deleteNotification(n.id); }} className="absolute top-2 right-2 text-slate-400 hover:text-slate-700 transition-colors rounded p-0.5 hover:bg-white/80" title="Dismiss"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg></button><div className="flex items-start gap-2"><div className="mt-0.5 shrink-0">{isDestructive && <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />}{isWarning && <AlertCircle className="w-3.5 h-3.5 text-amber-600" />}{isSuccess && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}{!isDestructive && !isWarning && !isSuccess && <Sparkles className="w-3.5 h-3.5 text-[#1a3a6b]" />}</div><div className="flex-1 min-w-0"><div className="flex items-center gap-1.5"><div className={`font-bold text-[11px] truncate ${isDestructive ? "text-rose-950" : isWarning ? "text-amber-950" : isSuccess ? "text-emerald-950" : "text-blue-950"}`}>{n.title}</div>{!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#1a3a6b] shrink-0" />}</div><div className="text-[10px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">{n.message}</div><div className="text-[9px] text-slate-400 mt-1 font-mono flex items-center gap-1"><Clock className="w-2.5 h-2.5 text-slate-400" />{new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dubai", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).format(new Date(n.timestamp || n.createdAt || Date.now()))}</div></div></div></div>;
                        });
                      })()}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative" ref={userMenuRef}>
                <button onClick={() => { setUserMenuOpen(!userMenuOpen); setNotificationsOpen(false); }} className="flex items-center gap-2 pl-2 border-l border-slate-200 hover:opacity-80 transition-opacity text-left">
                  <div className="w-8 h-8 rounded-full bg-[#1a3a6b] text-white font-bold text-xs flex items-center justify-center shadow-xs">{user?.name ? user.name.charAt(0).toUpperCase() : userRole === "Admin" ? "A" : "U"}</div>
                  <div className="hidden sm:block"><div className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1">{user?.name || (userRole === "Admin" ? "Administrator" : "User")} <ChevronDown className="w-3 h-3 text-slate-400" /></div><div className="text-[10px] text-slate-500 font-medium leading-tight">{userRole === "Admin" ? "Administrator" : user?.assignedStages && user.assignedStages.length > 0 ? user.assignedStages.join(", ") : userRole === "Supervisor" ? "Plant Floor Access" : "Workstation Access"}</div></div>
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-2 z-50 animate-in fade-in slide-in-from-top-2">
                    <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/60 rounded-lg mb-1"><div className="font-bold text-xs text-slate-900">{user?.name || (userRole === "Admin" ? "Administrator" : "User")}</div><div className="text-[11px] text-slate-500 truncate">{user?.email || (userRole === "Admin" ? "admin@sejalglass.com" : user?.username ? `${user.username}@sejalglass.com` : "user@sejalglass.com")}</div><div className="mt-1.5 flex items-center gap-1.5 flex-wrap">{userRole === "Admin" ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold bg-purple-100 text-purple-900 border border-purple-200"><ShieldCheck className="w-2.5 h-2.5" /> Administrator Account</span> : <><span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200"><ShieldCheck className="w-2.5 h-2.5" /> Assigned Access</span><span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-700 border border-slate-200">{user?.assignedStages && user.assignedStages.length > 0 ? user.assignedStages.join(" • ") : userRole === "Supervisor" ? "Full Plant Access" : "All Workstations"}</span></>}</div></div>
                    <div className="py-1 text-xs space-y-0.5">
                      {userRole === "Admin" && <button onClick={() => { setUserMenuOpen(false); handleClearDatabase(); }} className="w-full text-left px-3 py-1.5 rounded-lg text-amber-700 hover:bg-amber-50 font-medium flex items-center gap-2 transition-all"><Trash2 className="w-3.5 h-3.5 text-amber-600" /> Clear System Database</button>}
                      <button onClick={() => { setUserMenuOpen(false); window.open("https://www.sejalglass.co.in", "_blank", "noopener,noreferrer"); }} className="w-full text-left px-3 py-1.5 rounded-lg text-slate-700 hover:bg-slate-100 font-medium flex items-center justify-between transition-all"><div className="flex items-center gap-2"><Globe className="w-3.5 h-3.5 text-blue-600" /> Sejal Glass Website</div><ExternalLink className="w-3 h-3 text-slate-400" /></button>
                      <button onClick={async () => { setUserMenuOpen(false); await logout(); toast.success("Signed out successfully"); navigate("/login"); }} className="w-full text-left px-3 py-2 rounded-lg text-red-600 hover:bg-red-50 font-bold flex items-center gap-2 transition-all border-t border-slate-100 mt-1 pt-2"><LogOut className="w-3.5 h-3.5 text-red-600" /> Sign Out</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-[#f8fafc] p-4 sm:p-5 space-y-4" style={{ padding: '13px 14px 15px' }}>
          <div style={{ backgroundImage: "url('/bg-overview-welcome.jpg')", marginBottom: '13px', borderRadius: '12px', overflow: 'hidden', height: '120px', backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative' }}>
            <div className="absolute inset-0 bg-gradient-to-r from-[#061836] via-[#0a1e3f]/80 to-transparent p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-white">Good {now.getHours() < 12 ? 'Morning' : now.getHours() < 17 ? 'Afternoon' : 'Evening'}, {user?.name || (userRole === "Admin" ? 'Administrator' : 'User')} 👋</h2>
                <p className="text-slate-300 mt-1">{userRole === "Admin" ? "Admin Dashboard • Central glass plant execution & management console" : "Keep pushing, great things are built here!"}</p>
              </div>
              <div className="text-right"><div className="text-white font-black text-lg sm:text-xl">Better Glass<br />Brighter Tomorrow</div></div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:shadow-sm transition-shadow cursor-pointer" onClick={() => navigate("/app/pis")}>
              <div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center"><Upload className="w-6 h-6 text-blue-600" /></div><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Total Orders Uploaded</h3><strong className="text-2xl font-black text-slate-900">{totalUploadedPdfs}</strong></div></div><div className="w-24 h-24 flex items-end gap-1">{[20,25,24,34,30,48,51,72].map((h,i)=> (<div key={i} style={{height: h + '%', background: '#3b82f6', width: '6px', borderRadius: '3px'}} />))}</div></div>
              <div className="mt-3 text-xs font-semibold text-blue-700 flex items-center gap-1"><span style={{width:8,height:8,borderRadius:'50%',background:'#3b82f6',display:'inline-block'}} />{totalUploadedPdfs} PDF{totalUploadedPdfs===1?" File":" Files"} Uploaded • {effectiveStats.pendingPI} Batches in Production</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:shadow-sm transition-shadow cursor-pointer" onClick={() => navigate("/app/finished")}>
              <div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center"><CheckCircle className="w-6 h-6 text-emerald-600" /></div><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Completed Glass</h3><strong className="text-2xl font-black text-slate-900">{effectiveStats.totalCompletedItems ?? effectiveStats.finishedItems} <small className="text-xs font-bold text-slate-500">Units</small></strong></div></div><div className="w-24 h-24 flex items-end gap-1">{[12,21,27,35,41,50,64,78].map((h,i)=> (<div key={i} style={{height: h + '%', background: '#10b981', width: '6px', borderRadius: '3px'}} />))}</div></div>
              <div className="mt-3 text-xs font-semibold text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Quality Inspected • {completedItems} Pcs{effectiveStats.dispatchedItems > 0 ? ` (${effectiveStats.dispatchedItems} Dispatched)` : ""}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:shadow-sm transition-shadow cursor-pointer" onClick={() => { navigate("/app/reports"); }}>
              <div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center"><AlertTriangle className="w-6 h-6 text-rose-600" /></div><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Rejected Glass</h3><strong className="text-2xl font-black text-slate-900">{effectiveStats.rejectItems}</strong></div></div><div className="w-24 h-24 flex items-end gap-1">{[15,23,32,45,59,72,86,100].map((h,i)=> (<div key={i} style={{height: h + '%', background: '#ef4444', width: '6px', borderRadius: '3px'}} />))}</div></div>
              <div className="mt-3 text-xs font-semibold text-rose-700 flex items-center gap-1"><span style={{width:8,height:8,borderRadius:'50%',background:effectiveStats.rejectItems===0?'#10b981':'#ef4444',display:'inline-block'}} />{effectiveStats.rejectItems===0?'No active rejection':`${effectiveStats.rejectItems} Active Rejection${effectiveStats.rejectItems>1?'s':''}`}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:shadow-sm transition-shadow cursor-pointer" onClick={() => { navigate("/app/reports"); }}>
              <div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center"><RotateCw className="w-6 h-6 text-amber-600" /></div><div><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Rework Glass</h3><strong className="text-2xl font-black text-slate-900">{effectiveStats.reworkItems}</strong></div></div><div className="w-24 h-24 flex items-end gap-1">{[16,28,46,18,37,25,51,68].map((h,i)=> (<div key={i} style={{height: h + '%', background: '#f59e0b', width: '6px', borderRadius: '3px'}} />))}</div></div>
              <div className="mt-3 text-xs font-semibold text-amber-700 flex items-center gap-1"><RotateCw className="w-3.5 h-3.5" />{effectiveStats.reworkItems===0?'All reworks cleared':`${effectiveStats.reworkItems} In Progress on Line`}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-4">
              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
                <div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2"><Zap className="w-5 h-5 text-blue-600" /><h3 className="font-bold text-slate-900">Live Production Line</h3></div><button onClick={() => navigate("/app/production-overview")} className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">View All <ChevronRight className="w-3.5 h-3.5" /></button></div>
                <div className="space-y-2">
                  <button onClick={() => navigate("/app/cutting")} className="w-full flex items-center justify-between p-3 rounded-xl bg-blue-50 border border-blue-100 hover:bg-blue-100 transition-colors text-left"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center"><ScissorsIcon className="w-5 h-5 text-blue-600" /></div><div><strong className="text-slate-900">Cutting Line</strong><span className="block text-xs text-slate-500"><b>{effectiveStats.pendingCutting ?? 0}</b> Pcs</span></div></div><ChevronRight className="w-5 h-5 text-blue-400" /></button>
                  <button onClick={() => navigate("/app/polishing")} className="w-full flex items-center justify-between p-3 rounded-xl bg-cyan-50 border border-cyan-100 hover:bg-cyan-100 transition-colors text-left"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-cyan-100 flex items-center justify-center"><SparklesIcon className="w-5 h-5 text-cyan-600" /></div><div><strong className="text-slate-900">Polishing Line</strong><span className="block text-xs text-slate-500"><b>{effectiveStats.pendingPolishing ?? 0}</b> Pcs</span></div></div><ChevronRight className="w-5 h-5 text-cyan-400" /></button>
                  <button onClick={() => navigate("/app/dgu")} className="w-full flex items-center justify-between p-3 rounded-xl bg-emerald-50 border border-emerald-100 hover:bg-emerald-100 transition-colors text-left"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center"><FactoryIcon className="w-5 h-5 text-emerald-600" /></div><div><strong className="text-slate-900">DGU Line</strong><span className="block text-xs text-slate-500"><b>{effectiveStats.pendingDGU ?? 0}</b> Units</span></div></div><ChevronRight className="w-5 h-5 text-emerald-400" /></button>
                  <button onClick={() => navigate("/app/lamination")} className="w-full flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-100 hover:bg-amber-100 transition-colors text-left"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center"><LayersIcon className="w-5 h-5 text-amber-600" /></div><div><strong className="text-slate-900">Lamination Line</strong><span className="block text-xs text-slate-500"><b>{effectiveStats.pendingLamination ?? 0}</b> Units</span></div></div><ChevronRight className="w-5 h-5 text-amber-400" /></button>
                  <button onClick={() => navigate("/app/finished")} className="w-full flex items-center justify-between p-3 rounded-xl bg-green-50 border border-green-100 hover:bg-green-100 transition-colors text-left"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center"><CheckCircleIcon className="w-5 h-5 text-green-600" /></div><div><strong className="text-slate-900">Finished Glass</strong><span className="block text-xs text-slate-500"><b>{effectiveStats.finishedItems ?? 0}</b> Units</span></div></div></button>
                </div>
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
                <div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2"><Grid className="w-5 h-5 text-blue-600" /><h3 className="font-bold text-slate-900">Active Sticker &amp; Batch Status</h3></div><button onClick={() => navigate("/app/pis")} className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">View All Batches <ArrowRight className="w-3.5 h-3.5" /></button></div>
                <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-slate-200 text-left text-xs font-bold text-slate-500 uppercase tracking-wider"><th className="pb-2 pr-4">Batch No</th><th className="pb-2 pr-4">Customer</th><th className="pb-2 pr-4">Project</th><th className="pb-2 pr-4">Current Stage</th><th className="pb-2 pr-4">Finished / Total</th><th className="pb-2 pr-4">SQM</th><th className="pb-2 pr-4">Uploaded At</th><th className="pb-2 pr-4">Status</th></tr></thead><tbody>{pis.length > 0 ? pis.slice(0, 5).map((pi) => <tr key={pi.id} className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => openPIDetails(pi)}><td className="py-2 pr-4"><span className="w-2 h-2 rounded-full bg-blue-500 inline-block mr-2" /><u className="font-black">{formatBatchNumber(pi.batchNo || pi.piNumber)}</u><ChevronRight className="w-3.5 h-3.5 text-slate-300 inline-block ml-1" /></td><td className="py-2 pr-4">{pi.customerName}</td><td className="py-2 pr-4">{pi.projectName || "—"}</td><td className="py-2 pr-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">Cutting</span></td><td className="py-2 pr-4"><strong>0 / {pi.totalQty || pi.itemsCount || 0} pcs</strong></td><td className="py-2 pr-4">{(pi.totalSqm || 0).toFixed(2)} m²</td><td className="py-2 pr-4">{formatPlatformDate(pi.createdAt || pi.issueDate)}<br/><small className="text-slate-400">{formatPlatformTime(pi.createdAt)}</small></td><td className="py-2 pr-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">{pi.status || "Pending"}</span></td></tr>) : <tr><td colSpan={8} className="text-center py-8 text-slate-400 font-medium">No batch data yet. Upload a sticker PDF to get started.</td></tr>}</tbody></table></div>
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
                <div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2"><Factory className="w-5 h-5 text-blue-600" /><h3 className="font-bold text-slate-900">Worker Daily Progress</h3></div><button onClick={() => navigate("/app/analytics")} className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">Daily Reports <ArrowRight className="w-3.5 h-3.5" /></button></div>
                <div className="flex items-center gap-1.5 flex-wrap mb-3">{["Cutting","Polishing","Pairing","DGU","Lamination","Dispatched"].map((stg) => <button key={stg} onClick={() => setOverviewThroughputStage(stg)} className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${overviewThroughputStage === stg ? "bg-blue-600 text-white shadow-xs" : "bg-white text-slate-600 hover:bg-slate-200 border border-slate-200"}`}>{stg}</button>)}</div>
                <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-slate-200 text-left text-xs font-bold text-slate-500 uppercase tracking-wider"><th className="pb-2 pr-4">Worker Name</th><th className="pb-2 pr-4">Stage</th><th className="pb-2 pr-4 text-center">Pieces Done</th><th className="pb-2 pr-4 text-right">Total Area (m²)</th></tr></thead><tbody>{(() => { const stageMap = (stats as any)?.userThroughputByStage?.[overviewThroughputStage] || {}; const entries = Object.entries(stageMap); if (entries.length === 0) return <tr><td colSpan={4} className="text-center py-8 text-slate-400 font-medium">No scan records for {overviewThroughputStage} yet.</td></tr>; return entries.map(([opName, opData]: [string, any]) => { const displayName = opData.name || opName; return <tr key={opName} className="border-b border-slate-100"><td className="py-2 pr-4"><div className="flex items-center gap-2"><div className="w-6 h-6 rounded bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">{displayName.charAt(0).toUpperCase()}</div><strong className="text-slate-800 text-xs">{displayName}</strong></div></td><td className="py-2 pr-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">{overviewThroughputStage}</span></td><td className="py-2 pr-4 text-center"><strong className="text-emerald-600 font-mono text-xs">{opData.stickers.toLocaleString()} pcs</strong></td><td className="py-2 pr-4 text-right"><strong className="text-blue-600 font-mono text-xs">{opData.sqm.toFixed(2)} m²</strong></td></tr>; }); })()}</tbody></table></div>
              </section>
            </div>

            <div className="space-y-4">
              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
                <div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2"><Activity className="w-5 h-5 text-blue-600" /><h3 className="font-bold text-slate-900">Production Summary</h3><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Live</span></div><div className="relative"><button onClick={() => setSummaryFilterDropdownOpen(!summaryFilterDropdownOpen)} className="flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-md transition-colors border border-slate-200">{summaryTimeFilter === "Today" ? <> <span>{new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", day: "2-digit", month: "2-digit", year: "numeric" }).format(now).replace(/\//g, '.')}</span><span className="text-blue-600 font-extrabold">Today</span></> : summaryTimeFilter === "Week" ? <span className="text-blue-600 font-extrabold">This Week</span> : summaryTimeFilter === "Month" ? <span className="text-blue-600 font-extrabold">This Month</span> : <span className="text-blue-600 font-extrabold">All Time</span>}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${summaryFilterDropdownOpen ? "rotate-180" : ""}`} /></button>{summaryFilterDropdownOpen && <div className="absolute right-0 top-full mt-1 w-32 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-30 text-xs font-semibold">{[ {label:"Today",value:"Today"}, {label:"This Week",value:"Week"}, {label:"This Month",value:"Month"}, {label:"All Time",value:"All"} ].map((opt) => <button key={opt.value} onClick={() => { setSummaryTimeFilter(opt.value as any); setSummaryFilterDropdownOpen(false); }} className={`w-full text-left px-3 py-1.5 hover:bg-blue-50 hover:text-blue-700 transition-colors flex items-center justify-between ${summaryTimeFilter === opt.value ? "text-blue-600 bg-blue-50/50 font-bold" : "text-slate-700"}`}><span>{opt.label}</span>{summaryTimeFilter === opt.value && <CheckCircle className="w-3.5 h-3.5 text-blue-600" />}</button>)}</div>}</div></div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div className="w-32 h-32 rounded-full flex items-center justify-center relative" style={{ background: donutGrad }}><div className="w-24 h-24 bg-[#f8fafc] rounded-full flex flex-col items-center justify-center"><strong className="text-2xl font-black text-slate-900">{completedPct}%</strong><span className="text-[10px] font-bold text-slate-500 uppercase">COMPLETED</span><small className="text-[9px] text-slate-400">{totalUnits > 0 ? `${completedUnits} / ${totalUnits} Units` : `${completedItems} / ${overviewSummary.grandTotal} Pcs`}</small></div></div>
                  <div className="flex-1 space-y-2">
                    <button onClick={() => navigate("/app/finished")} className="w-full cursor-pointer hover:bg-emerald-50 px-2 py-1.5 rounded transition-colors text-left flex items-center gap-2" title={`View Finished & Dispatched Items (${completedUnits} Units • ${completedItems} Pcs)`}><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />Completed <b>{completedUnits} Units <small className="text-slate-400">({completedItems !== completedUnits ? `${completedItems} Pcs • ` : ""}{completedPct}%)</small></b></button>
                    <button onClick={() => navigate("/app/production-overview")} className="w-full cursor-pointer hover:bg-blue-50 px-2 py-1.5 rounded transition-colors text-left flex items-center gap-2" title={`View In-Progress Workstations (${inProgressUnits} Units • ${inProgressItems} Pcs)`}><span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />In Progress <b>{inProgressUnits} Units <small className="text-slate-400">({inProgressItems !== inProgressUnits ? `${inProgressItems} Pcs • ` : ""}{inProgressPct}%)</small></b></button>
                    <button onClick={() => navigate("/app/pis")} className="w-full cursor-pointer hover:bg-amber-50 px-2 py-1.5 rounded transition-colors text-left flex items-center gap-2" title={`View Batches (${pendingUnits} Units • ${pendingItems} Pcs)`}><span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />Pending <b>{pendingUnits} Units <small className="text-slate-400">({pendingPct}%)</small></b></button>
                    <button onClick={() => navigate("/app/reports")} className="w-full cursor-pointer hover:bg-red-50 px-2 py-1.5 rounded transition-colors text-left flex items-center gap-2" title="View Rejections Report"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />Rejected <b>{rejectedUnits} Units <small className="text-slate-400">({rejectedPct}%)</small></b></button>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <button onClick={() => navigate("/app/cutting")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-purple-50 hover:text-purple-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#7c3aed'}} title={`Cutting (${Math.ceil((effectiveStats.pendingCutting ?? 0)/2)} Units • ${effectiveStats.pendingCutting ?? 0} Pcs)`}><span>◉</span> Cut <b>{Math.ceil((effectiveStats.pendingCutting ?? 0)/2)}</b></button>
                  <button onClick={() => navigate("/app/polishing")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-cyan-50 hover:text-cyan-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#0891b2'}} title={`Polishing (${Math.ceil((effectiveStats.pendingPolishing ?? 0)/2)} Units • ${effectiveStats.pendingPolishing ?? 0} Pcs)`}><span>◉</span> Polish <b>{Math.ceil((effectiveStats.pendingPolishing ?? 0)/2)}</b></button>
                  <button onClick={() => navigate("/app/pairing")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#9333ea'}} title={`Pairing (${effectiveStats.pendingPairing ?? 0} Units)`}><span>◉</span> Pair <b>{effectiveStats.pendingPairing ?? 0}</b></button>
                  <button onClick={() => navigate("/app/dgu")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#059669'}} title={`DGU (${effectiveStats.pendingDGU ?? 0} Units)`}><span>◉</span> DGU <b>{effectiveStats.pendingDGU ?? 0}</b></button>
                  <button onClick={() => navigate("/app/lamination")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-amber-50 hover:text-amber-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#b45309'}} title={`Lamination (${effectiveStats.pendingLamination ?? 0} Units)`}><span>◉</span> Lam <b>{effectiveStats.pendingLamination ?? 0}</b></button>
                  <button onClick={() => navigate("/app/packing-igu")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-teal-50 hover:text-teal-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#0d9488'}} title={`IGU Packing (${effectiveStats.pendingPackingIGU ?? 0} Units)`}><span>◉</span> IGU Pack <b>{effectiveStats.pendingPackingIGU ?? 0}</b></button>
                  <button onClick={() => navigate("/app/packing-lami")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-amber-50 hover:text-amber-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#d97706'}} title={`Auto Clave (${effectiveStats.pendingPackingLami ?? 0} Units)`}><span>◉</span> AC Pack <b>{effectiveStats.pendingPackingLami ?? 0}</b></button>
                  <button onClick={() => navigate("/app/finished")} className="cursor-pointer hover:scale-105 active:scale-95 transition-all px-2 py-1 rounded bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1" style={{color:'#10b981'}} title={`Finished (${effectiveStats.finishedItems ?? completedUnits} Units • ${completedItems} Pcs)`}><span>◉</span> Fin <b>{effectiveStats.finishedItems ?? completedUnits}</b></button>
                </div>
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
                <div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2"><Boxes className="w-5 h-5 text-emerald-600" /><h3 className="font-bold text-slate-900">Warehouse Racks &amp; Storage</h3></div><button onClick={() => navigate("/app/packing-igu")} className="text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50/70 hover:bg-blue-100/70 px-2 py-0.5 rounded flex items-center gap-1 transition-colors"><span>Packing Lists</span><ArrowUpRight className="w-3.5 h-3.5" /></button></div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
                  {[{name:"Rack A",count:dashboardRackOverview.rackACount,sqm:dashboardRackOverview.rackASqm,slot:activeRackASlot,color:"teal"},{name:"Rack B",count:dashboardRackOverview.rackBCount,sqm:dashboardRackOverview.rackBSqm,slot:activeRackBSlot,color:"amber"},{name:"Rack C",count:dashboardRackOverview.rackCCount,sqm:dashboardRackOverview.rackCSqm,slot:activeRackCSlot,color:"indigo"},{name:"Rack D",count:dashboardRackOverview.rackDCount,sqm:dashboardRackOverview.rackDSqm,slot:activeRackDSlot,color:"sky"},{name:"Rack E",count:dashboardRackOverview.rackECount,sqm:dashboardRackOverview.rackESqm,slot:activeRackESlot,color:"emerald"},{name:"Total",count:dashboardRackOverview.totalRacked,sqm:dashboardRackOverview.totalSqm,slot:"5 Racks",color:"blue"}].map((rk) => { const cls = {teal:{border:"border-teal-200",bg:"bg-teal-50",text:"text-teal-800",dot:"bg-teal-500",badge:"bg-teal-100 text-teal-800",barBg:"bg-teal-100",bar:"bg-teal-500"},amber:{border:"border-amber-200",bg:"bg-amber-50",text:"text-amber-900",dot:"bg-amber-500",badge:"bg-amber-100 text-amber-800",barBg:"bg-amber-100",bar:"bg-amber-500"},indigo:{border:"border-indigo-200",bg:"bg-indigo-50",text:"text-indigo-900",dot:"bg-indigo-500",badge:"bg-indigo-100 text-indigo-800",barBg:"bg-indigo-100",bar:"bg-indigo-500"},sky:{border:"border-sky-200",bg:"bg-sky-50",text:"text-sky-900",dot:"bg-sky-500",badge:"bg-sky-100 text-sky-800",barBg:"bg-sky-100",bar:"bg-sky-500"},emerald:{border:"border-emerald-200",bg:"bg-emerald-50",text:"text-emerald-900",dot:"bg-emerald-500",badge:"bg-emerald-100 text-emerald-800",barBg:"bg-emerald-100",bar:"bg-emerald-500"},blue:{border:"border-blue-200",bg:"bg-blue-50",text:"text-blue-900",dot:"bg-blue-500",badge:"bg-blue-100 text-blue-800",barBg:"bg-blue-100",bar:"bg-blue-500"}}[rk.color]; return <button key={rk.name} onClick={() => { if(rk.name!=="Total"){try{localStorage.setItem("sejal_finished_packing_rack_letter",rk.name);const slotVal=rk.slot?`${rk.name} - ${rk.slot}`:rk.name;localStorage.setItem("sejal_finished_packing_rack",slotVal);}catch{}} navigate("/app/packing-igu"); }} className={`p-3 rounded-xl border ${cls.border} ${cls.bg} hover:shadow-xs cursor-pointer transition-all min-w-0 flex flex-col justify-between ${cls.text}`} title={rk.name==="Total"?"View All Racks in Packing List":`View ${rk.name} in Packing List`}><div className="flex items-center justify-between mb-1.5 gap-1 min-w-0"><span className="text-[11px] font-black tracking-wide uppercase flex items-center gap-1.5 min-w-0"><span className={`w-2 h-2 rounded-full ${cls.dot} ${rk.count>0?"animate-pulse":"opacity-60"} shrink-0`} /><span className="truncate whitespace-nowrap">{rk.name}</span></span><span className={`text-[10px] font-mono font-bold ${cls.badge} px-1.5 py-0.5 rounded border shrink-0 whitespace-nowrap`}>{rk.name==="Total"?rk.slot:`Slot: ${rk.slot}`}</span></div><div className="flex items-baseline justify-between gap-1 min-w-0"><div className="whitespace-nowrap shrink-0"><span className="text-lg font-black text-slate-800 leading-none">{rk.count}</span><span className="text-[10px] text-slate-500 ml-1 font-semibold">{rk.count===1?"unit":"units"}</span></div><span className={`text-[11px] font-bold font-mono whitespace-nowrap truncate`}>{rk.sqm.toFixed(1)} m²</span></div><div className={`w-full ${cls.barBg} h-1.5 rounded-full mt-2 overflow-hidden`}><div className={`${cls.bar} h-full rounded-full transition-all duration-500`} style={{width:rk.name==="Total"?"100%":rk.count===0?"0%":`${Math.min(100,Math.max(10,dashboardRackOverview.totalRacked>0?(rk.count/dashboardRackOverview.totalRacked)*100:20))}%`}} /></div></button>; })}
                </div>
                <div className="grid grid-cols-3 gap-1.5"><button onClick={() => navigate("/app/packing-igu")} className="text-[10px] font-bold py-1.5 px-2 rounded-lg bg-slate-50 hover:bg-teal-50 hover:text-teal-700 border border-slate-200 text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"><Boxes className="w-3.5 h-3.5 text-teal-600 shrink-0" /><span className="truncate">IGU Packing List</span></button><button onClick={() => navigate("/app/packing-lami")} className="text-[10px] font-bold py-1.5 px-2 rounded-lg bg-slate-50 hover:bg-amber-50 hover:text-amber-700 border border-slate-200 text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"><Layers className="w-3.5 h-3.5 text-amber-600 shrink-0" /><span className="truncate">Auto Clave Packing List</span></button><button onClick={() => navigate("/app/dispatched-history")} className="text-[10px] font-bold py-1.5 px-2 rounded-lg bg-slate-50 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"><Truck className="w-3.5 h-3.5 text-blue-600 shrink-0" /><span className="truncate">Dispatched</span></button></div>
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
                <div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2"><Activity className="w-5 h-5 text-indigo-600" /><h3 className="font-bold text-slate-900">Recent Floor Activity</h3><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Live</span></div><button onClick={() => navigate("/app/production-overview")} className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5"><span>Overview</span><ChevronRight className="w-3.5 h-3.5" /></button></div>
                <div className="space-y-1.5 mb-3">{dashboardRecentActivity.length===0 ? <div className="text-center py-4 text-xs text-slate-400">No recent activity logged yet.</div> : dashboardRecentActivity.map((item) => { const displayStage = isPackingIguItem(item)?"IGU Packing List":isPackingLamiItem(item)?"Auto Clave Packing List":item.currentStage; const stageColor = displayStage==="Cutting"?"bg-purple-50 text-purple-700 border-purple-200":displayStage==="Polishing"?"bg-cyan-50 text-cyan-700 border-cyan-200":displayStage==="Pairing"?"bg-indigo-50 text-indigo-700 border-indigo-200":displayStage==="DGU"?"bg-emerald-50 text-emerald-700 border-emerald-200":displayStage==="Lamination"?"bg-amber-50 text-amber-700 border-amber-200":displayStage==="IGU Packing List"?"bg-teal-50 text-teal-700 border-teal-200":displayStage==="Auto Clave Packing List"?"bg-amber-50 text-amber-700 border-amber-200":displayStage==="Finished"?"bg-green-50 text-green-700 border-green-200":"bg-blue-50 text-blue-700 border-blue-200"; return <div key={item.id} className="flex items-center justify-between p-1.5 rounded-lg bg-slate-50/80 hover:bg-blue-50/60 border border-slate-100 transition-colors text-xs"><div className="flex items-center gap-2 min-w-0"><span className="font-mono font-bold text-slate-700 bg-white px-1.5 py-0.5 rounded border border-slate-200 shrink-0 text-[10.5px]">POS {item.posNo||"—"}</span><div className="min-w-0"><div className="font-semibold text-slate-800 truncate text-[11px]" title={item.customerName||""}>{item.customerName||"Customer Glass Order"}</div><div className="text-[10px] text-slate-400 font-mono">{item.width} × {item.height} mm</div></div></div><div className="flex flex-col items-end shrink-0 ml-2"><span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full border ${stageColor}`}>{displayStage}</span><span className="text-[9px] text-slate-400 mt-0.5">{formatPlatformTime(item.updatedAt||item.packedAt||item.createdAt)}</span></div></div>; })}</div>
                <div className="pt-2 border-t border-slate-100"><div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between"><span>Workstation Launchpad</span><span className="text-[8.5px] text-slate-400">Direct Jump</span></div><div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">{"cutting,polishing,pairing,dgu,lamination,packing-igu,packing-lami,finished".split(",").map((tab) => { const config = {cutting:{icon:ScissorsIcon,color:"purple",label:"Cutting"},polishing:{icon:SparklesIcon,color:"cyan",label:"Polishing"},pairing:{icon:LayersIcon,color:"indigo",label:"Pairing"},dgu:{icon:FactoryIcon,color:"emerald",label:"DGU Line"},lamination:{icon:FlameIcon,color:"amber",label:"Lamination"},"packing-igu":{icon:BoxesIcon,color:"teal",label:"IGU Packing"},"packing-lami":{icon:FlameIcon,color:"amber",label:"Auto Clave"},finished:{icon:CheckCircleIcon,color:"emerald",label:"Finished"}}[tab]; const Icon = config.icon; return <button key={tab} onClick={() => navigate(`/app/${tab}`)} className="px-2 py-1 rounded bg-slate-50 hover:bg-white hover:border-slate-300 border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1 transition-colors cursor-pointer"><Icon className={`w-3.5 h-3.5 text-${config.color}-600 shrink-0`} /><span className="truncate">{config.label}</span></button>; })}</div></div>
              </section>
            </div>
          </div>

          <div className="mt-5 w-full bg-white rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.04)] border border-slate-200 flex items-center relative overflow-hidden h-[70px]"><div className="absolute right-0 top-0 h-full pointer-events-none z-0" style={{width:'40%'}}><div className="absolute inset-0 bg-gradient-to-r from-white via-white/40 to-transparent z-10" /><img src="/bg-skyline.jpg" alt="Skyline Background" className="h-full w-full object-cover object-right opacity-90 mix-blend-multiply" /></div><div className="flex w-full relative z-10 items-center justify-between pl-5 pr-4 h-full"><div className="flex items-center gap-3 py-2 shrink-0 bg-white/60 pr-4 rounded-r-3xl backdrop-blur-sm"><div className="w-8 h-8 bg-blue-600 rounded-md flex items-center justify-center text-white font-bold shrink-0 shadow-sm"><Building2 className="w-4 h-4" /></div><div className="flex flex-col justify-center"><h4 className="text-[10px] font-black text-slate-900 leading-tight">SEJAL GLASS &amp; GLASS MANUFACTURING PRODUCTS LLC</h4><p className="text-[7.5px] font-bold text-slate-500 mt-0.5">Reflecting Values • Precision Glass Production • Built for Dubai. Made for Excellence.</p></div></div></div></div>
        </main>
      </div>
    </div>
  );
}