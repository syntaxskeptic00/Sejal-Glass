import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react";
import { GlassItem, PIMaster, DashboardStats, SystemNotification, RejectRecord, ReworkRecord, ProductionStage, UserRole } from "@shared/api";
import { subscribeProductionEvents } from "@/lib/productionEvents";
import { toast } from "sonner";

// Define the shape of our production data context
interface ProductionDataContextType {
  // Data
  items: GlassItem[];
  pis: PIMaster[];
  stats: DashboardStats | null;
  rejects: RejectRecord[];
  reworks: ReworkRecord[];
  notifications: SystemNotification[];
  loading: boolean;
  lastUpdated: Date | null;
  
  // Actions
  fetchData: (silent?: boolean, options?: { skipNotifications?: boolean }) => Promise<void>;
  syncData: () => Promise<void>;
  optimisticAdvance: (serialNumbers: string[], fromStage: ProductionStage) => void;
  markNotificationsRead: (ids: string[]) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
  setAuthHeaders: (headers: Record<string, string>) => void;
  
  // Real-time
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
}

const ProductionDataContext = createContext<ProductionDataContextType | null>(null);

// Refs for preventing duplicate fetches
const isFetchingRef = { current: false };
const pendingFetchRef = { current: false };
const isSyncingRef = { current: false };
const pendingSyncRef = { current: false };
const lastSyncRef = { current: null as string | null };
const lastFullRefreshRef = { current: Date.now() };

// Stream debounce ref
const streamDebounceRef = { current: null as NodeJS.Timeout | null };

export function ProductionDataProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<GlassItem[]>([]);
  const [pis, setPis] = useState<PIMaster[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [rejects, setRejects] = useState<RejectRecord[]>([]);
  const [reworks, setReworks] = useState<ReworkRecord[]>([]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  // Auth headers getter (will be set via useAuth in consumer components)
  const authHeadersRef = useRef<Record<string, string>>({});
  
  const setAuthHeaders = useCallback((headers: Record<string, string>) => {
    authHeadersRef.current = headers;
  }, []);

  const fetchData = useCallback(async (silent = false, options?: { skipNotifications?: boolean }) => {
    if (isFetchingRef.current) {
      pendingFetchRef.current = true;
      return;
    }
    isFetchingRef.current = true;
    if (!silent) setLoading(true);
    
    try {
      const requests: Promise<Response>[] = [
        fetch("/api/production/dashboard"),
        fetch("/api/pi"),
      ];
      if (!options?.skipNotifications) {
        requests.push(fetch("/api/notifications"));
      }
      const [dashRes, piRes, notifRes] = await Promise.all(requests);

      if (dashRes.ok) {
        const dashData = await dashRes.json();
        const freshItems: GlassItem[] = dashData.items || [];
        setItems(freshItems);
        setStats(dashData);
        if (Array.isArray(dashData.rejects)) setRejects(dashData.rejects);
        if (Array.isArray(dashData.reworks)) setReworks(dashData.reworks);
        lastSyncRef.current = dashData.serverTime || new Date().toISOString();
      }
      if (piRes.ok) setPis(await piRes.json());
      if (notifRes && notifRes.ok) {
        const serverNotifs = await notifRes.json();
        if (Array.isArray(serverNotifs)) setNotifications(serverNotifs);
      }
      setLastUpdated(new Date());
      lastFullRefreshRef.current = Date.now();
      if (!silent) toast.success("Dashboard data refreshed");
    } catch (err: any) {
      if (!silent) toast.error("Error connecting to server database");
    } finally {
      if (!silent) setLoading(false);
      isFetchingRef.current = false;
      if (pendingFetchRef.current) {
        pendingFetchRef.current = false;
        fetchData(true);
      }
    }
  }, []);

  // Incremental sync - only fetches changed items since last sync
  const syncData = useCallback(async () => {
    if (isFetchingRef.current) return;
    if (isSyncingRef.current) {
      pendingSyncRef.current = true;
      return;
    }
    isSyncingRef.current = true;
    try {
      const since = lastSyncRef.current;
      const params = new URLSearchParams();
      if (since) params.set("since", since);
      params.set("excludeDispatched", "1");
      const needsPis = !since;
      if (!needsPis) params.set("includePis", "0");
      
      const query = params.toString();
      const res = await fetch(`/api/production/sync${query ? `?${query}` : ""}`);
      if (!res.ok) throw new Error("sync failed");
      const data = await res.json();
      const changedItems: GlassItem[] = Array.isArray(data.items) ? data.items : [];

      if (data.full) {
        setItems(changedItems);
      } else if (changedItems.length > 0) {
        const changedById = new Map<string, GlassItem>();
        for (const it of changedItems) {
          if (it && it.id) changedById.set(it.id, it);
        }
        setItems((prev) => {
          const next = prev.map((i) => (i.id && changedById.has(i.id) ? changedById.get(i.id)! : i));
          const knownIds = new Set(prev.map((i) => i.id));
          for (const it of changedItems) {
            if (it && it.id && !knownIds.has(it.id)) next.push(it);
          }
          return next;
        });
      }

      setStats(data);
      if (Array.isArray(data.rejects)) setRejects(data.rejects);
      if (Array.isArray(data.reworks)) setReworks(data.reworks);
      if (Array.isArray(data.pis)) setPis(data.pis);
      if (data.serverTime) lastSyncRef.current = data.serverTime;
      setLastUpdated(new Date());
    } catch {
      // Silent: next poll or SSE event will retry
    } finally {
      isSyncingRef.current = false;
      if (pendingSyncRef.current) {
        pendingSyncRef.current = false;
        void syncData();
      }
    }
  }, []);

  const optimisticAdvance = useCallback((serialNumbers: string[], fromStage: ProductionStage) => {
    const serialSet = new Set(serialNumbers.map((s) => String(s).toLowerCase().trim()));
    setItems((prev) =>
      prev.map((item) => {
        const itemSerial = String(item.serialNumber || "").toLowerCase().trim();
        const itemId = String(item.id || "").toLowerCase().trim();
        if ((serialSet.has(itemSerial) || serialSet.has(itemId)) && item.currentStage === fromStage) {
          const route = item.processRoute || [];
          let idx = -1;
          if (fromStage === "Pairing" && item.completedStages?.includes("Lamination")) {
            idx = route.lastIndexOf("Pairing");
          } else {
            idx = route.indexOf(fromStage);
          }
          const nextStage: ProductionStage = idx >= 0 && idx < route.length - 1 ? route[idx + 1] : "Finished";
          return {
            ...item,
            currentStage: nextStage,
            completedStages: Array.from(new Set([...(item.completedStages || []), fromStage])),
            status: nextStage === "Finished" ? "Completed" : "In Production",
          };
        }
        return item;
      })
    );
  }, []);

  const markNotificationsRead = useCallback(async (ids: string[]) => {
    try {
      setNotifications((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
      await Promise.all(ids.map(id => fetch(`/api/notifications/${id}/read`, { method: "PATCH" })));
    } catch (err) {
      console.error("Failed to mark notifications read", err);
    }
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await fetch(`/api/notifications/${id}`, { method: "DELETE" });
    } catch (err) {
      console.error("Failed to delete notification", err);
    }
  }, []);

  const clearAllNotifications = useCallback(async () => {
    try {
      setNotifications([]);
      await fetch("/api/notifications", { method: "DELETE" });
    } catch (err) {
      console.error("Failed to clear notifications", err);
    }
  }, []);

  // Set up SSE and polling on mount
  useEffect(() => {
    fetchData(true);

    const handleDeltaUpdate = () => {
      if (streamDebounceRef.current) clearTimeout(streamDebounceRef.current);
      streamDebounceRef.current = setTimeout(() => {
        void syncData();
      }, 400);
    };

    const handleFullUpdate = () => {
      if (streamDebounceRef.current) clearTimeout(streamDebounceRef.current);
      streamDebounceRef.current = setTimeout(() => {
        fetchData(true, { skipNotifications: true });
      }, 650);
    };

    const unsubscribe = subscribeProductionEvents((eventName, rawData) => {
      if (eventName === "system_notification") {
        try {
          const notif: SystemNotification = JSON.parse(rawData);
          if (notif && notif.id) {
            setNotifications((prev) => {
              const exists = prev.some((n) => n.id === notif.id);
              if (exists) return prev;
              return [notif, ...prev.slice(0, 49)];
            });
            if (notif.type === "destructive") {
              toast.error(`${notif.title}: ${notif.message}`);
            } else if (notif.type === "warning") {
              toast.warning(`${notif.title}: ${notif.message}`);
            } else if (notif.type === "success") {
              if (notif.title !== "Stage Advanced" && notif.category !== "STAGE_ADVANCE") {
                toast.success(notif.message || notif.title, { id: notif.id });
              }
            }
          }
        } catch (err) {
          console.error("Error receiving system notification:", err);
        }
        return;
      }

      if (eventName === "notifications_updated") {
        fetch("/api/notifications")
          .then((r) => (r.ok ? r.json() : null))
          .then((notifs) => {
            if (Array.isArray(notifs)) setNotifications(notifs);
          })
          .catch(() => { });
        return;
      }

      if (
        eventName === "stage_advanced" ||
        eventName === "item_rejected" ||
        eventName === "item_reworked" ||
        eventName === "message"
      ) {
        handleDeltaUpdate();
        return;
      }

      if (
        eventName === "excel_uploaded" ||
        eventName === "sticker_batch_uploaded" ||
        eventName === "pi_released" ||
        eventName === "pi_deleted" ||
        eventName === "item_deleted" ||
        eventName === "database_cleared"
      ) {
        handleFullUpdate();
        return;
      }
    });

    // Polling interval - incremental sync every minute, full refresh every 5 minutes
    const timer = setInterval(() => {
      if (Date.now() - lastFullRefreshRef.current > 5 * 60 * 1000) {
        fetchData(true);
      } else {
        void syncData();
      }
    }, 60000);

    return () => {
      unsubscribe();
      clearInterval(timer);
      if (streamDebounceRef.current) clearTimeout(streamDebounceRef.current);
    };
  }, [fetchData, syncData]);

  const value: ProductionDataContextType = {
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
    setAuthHeaders,
    isOnline,
    setIsOnline,
  };

  return (
    <ProductionDataContext.Provider value={value}>
      {children}
    </ProductionDataContext.Provider>
  );
}

export function useProductionData() {
  const context = useContext(ProductionDataContext);
  if (!context) {
    throw new Error("useProductionData must be used within a ProductionDataProvider");
  }
  return context;
}

// Helper hook for components that need to set auth headers
export function useProductionDataAuth() {
  const context = useContext(ProductionDataContext);
  if (!context) {
    throw new Error("useProductionDataAuth must be used within a ProductionDataProvider");
  }
  return context;
}