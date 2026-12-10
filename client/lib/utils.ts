import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { isGlassTypeColour, isDlguGlass, isDguGlass, isLaminatedGlass, isStickerPairMatch, isDlguStickerPairMatch, isDguStickerPairMatch, isLaminationStickerPairMatch } from "@shared/api";
export { isDlguGlass, isDguGlass, isLaminatedGlass, isStickerPairMatch, isDlguStickerPairMatch, isDguStickerPairMatch, isLaminationStickerPairMatch };

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats numbers according to UAE standards (en-AE locale)
 * e.g., 1234.56 -> "1,234.56"
 */
export function formatAENumber(num: number | null | undefined, decimals: number = 2): string {
  if (num == null || !Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-AE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Formats currency in UAE Dirhams (AED / د.إ)
 * e.g., 1234.56 -> "AED 1,234.56"
 */
export function formatAEDCurrency(amount: number): string {
  if (isNaN(amount)) return "AED 0.00";
  return `AED ${formatAENumber(amount, 2)}`;
}

/**
 * Formats platform date in Gulf Standard Time (GST - Asia/Dubai time zone)
 * e.g., "01/09/2026"
 */
export function formatPlatformDate(dateInput: string | Date | number | undefined | null): string {
  if (!dateInput) return "—";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Dubai",
  });
}

/**
 * Formats platform time in Gulf Standard Time (GST - Asia/Dubai time zone)
 * e.g., "11:22:45 PM"
 */
export function formatPlatformTime(dateInput: string | Date | number | undefined | null): string {
  if (!dateInput) return "—";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "Asia/Dubai",
  });
}

/**
 * Formats date and time in Gulf Standard Time (GST - Asia/Dubai time zone)
 * e.g., "01/09/2026, 11:22:45 PM"
 */
export function formatPlatformDateTime(dateInput: string | Date | number | undefined | null): string {
  if (!dateInput) return "—";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  return `${formatPlatformDate(date)}, ${formatPlatformTime(date)}`;
}

/**
 * Formats dates in Gulf Standard Time (GST - Asia/Dubai time zone)
 * e.g., "25-Apr-2026"
 */
export function formatDubaiDate(dateInput: string | Date | number): string {
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dubai",
  });
}

/**
 * Formats date and time in Gulf Standard Time (GST - Asia/Dubai time zone)
 * e.g., "26/07/2026, 14:30:45 GST"
 */
export function formatDubaiDateTime(dateInput: string | Date | number): string {
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  return date.toLocaleString("en-AE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Dubai",
    timeZoneName: "short",
  });
}

/**
 * Safely parses Excel serial dates (e.g., 45400) while avoiding false positives on 5-digit product codes
 */
export function formatExcelDate(val: string | number | undefined): string {
  if (!val) return "";
  if (typeof val === "number") {
    if (val > 35000 && val < 65399) {
      const date = new Date(Math.round((val - (25567 + 2)) * 86400 * 1000));
      return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dubai" });
    }
    return String(val);
  }
  const str = String(val).trim();
  if (/^\d{5}$/.test(str)) {
    const n = Number(str);
    if (n > 35000 && n < 65399) {
      const date = new Date(Math.round((n - (25567 + 2)) * 86400 * 1000));
      return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dubai" });
    }
  }
  return str;
}

/**
 * Determines whether a glass item is Clear or Coloured glass.
 * Prioritizes user's explicit selection (colorOrClear: 'Clear' | 'Colour').
 */
export function getItemFinish(item: { finish?: string; colorOrClear?: string; category?: string; glassType?: string; glassColor?: string } | null | undefined): "Clear" | "Colour" {
  if (!item) return "Clear";

  const typeStr = (item.glassType || "").toLowerCase();
  const hasColourKeyword = isGlassTypeColour(item.glassType, item.glassColor, item.category);

  if (typeStr.includes("clear") && !hasColourKeyword) {
    return "Clear";
  }

  if (hasColourKeyword) {
    return "Colour";
  }

  if (item.finish === "Colour" || item.finish === "Color") return "Colour";
  if (item.colorOrClear === "Colour" || item.colorOrClear === "Color") return "Colour";
  if (item.finish === "Clear") return "Clear";
  if (item.colorOrClear === "Clear") return "Clear";

  return "Clear";
}

/**
 * Determines whether a glass item is OP (Outer Pane) or IP (Inner Pane).
 */
export function getGlassPaneRole(item: {
  finish?: string;
  colorOrClear?: string;
  glassType?: string;
  category?: string;
  layer?: string;
  paneRole?: string;
  paneType?: string;
} | null | undefined): {
  code: "OP" | "IP";
  name: string;
  badgeLabel: string;
  colorClass: string;
} {
  if (!item) {
    return {
      code: "OP",
      name: "Outer Pane",
      badgeLabel: "OP (Outer Pane)",
      colorClass: "bg-purple-100 text-purple-800 border-purple-300",
    };
  }

  const layer = String(item.layer || (item as any).paneRole || (item as any).paneType || "").toUpperCase();
  if (layer.includes("OP") || layer.includes("OUTER") || layer.includes("LAYER1") || layer.includes("PANE1") || layer.includes("FACE1")) {
    return {
      code: "OP",
      name: "Outer Pane",
      badgeLabel: "OP (Outer Pane)",
      colorClass: "bg-purple-100 text-purple-800 border-purple-300",
    };
  }
  if (layer.includes("IP") || layer.includes("INNER") || layer.includes("LAYER2") || layer.includes("PANE2") || layer.includes("FACE2")) {
    return {
      code: "IP",
      name: "Inner Pane",
      badgeLabel: "IP (Inner Pane)",
      colorClass: "bg-cyan-100 text-cyan-800 border-cyan-300",
    };
  }

  const finish = getItemFinish(item);
  if (finish === "Colour") {
    return {
      code: "OP",
      name: "Outer Pane",
      badgeLabel: "OP (Outer Pane)",
      colorClass: "bg-purple-100 text-purple-800 border-purple-300",
    };
  }

  return {
    code: "IP",
    name: "Inner Pane",
    badgeLabel: "IP (Inner Pane)",
    colorClass: "bg-cyan-100 text-cyan-800 border-cyan-300",
  };
}

/**
 * Returns human-readable display stage for a glass item.
 * For DLGU items at DGU workstation, displays "DLGU" instead of "DGU".
 */
export function getDisplayStage(
  item: { processRoute?: string[]; glassType?: string; glassCode?: string; itemCode?: string; glassCategory?: string; currentStage?: string; dlguPhase?: string; completedStages?: string[] } | null | undefined,
  rawStage?: string
): string {
  const stage = rawStage || item?.currentStage || "Cutting";
  if (!item) return stage;
  const isDlgu = isDlguGlass(item) || (item as any).glassCategory === "DLGU";
  if (isDlgu) {
    if (stage === "DGU") return "DLGU";
    if (stage === "Pairing") return (item.dlguPhase === "DguPairing" || item.completedStages?.includes("Lamination")) ? "DLGU Pairing" : "Lam Pairing";
  }
  return stage;
}

/**
 * Returns effective quantity, SQM, and unit label for a glass item.
 * For DGU glass after cutting or when displaying DGU / FG / Data:
 * The quantity is reduced to actual DGU unit quantity (Math.ceil(item.qty / 2) if in cut panes).
 */
export function getDguEffectiveQtyAndSqm(
  item: {
    qty: number;
    width: number;
    height: number;
    currentStage?: string;
    processRoute?: string[];
    glassType?: string;
    glassCode?: string;
    glassCategory?: string;
    isDguReduced?: boolean;
  } | null | undefined,
  targetStage?: string
): { qty: number; sqm: number; unitLabel: string; isDgu: boolean } {
  if (!item) return { qty: 0, sqm: 0, unitLabel: "PCS", isDgu: false };

  const isDlgu = isDlguGlass(item);
  const isDgu = isDguGlass(item) || isDlgu;
  if (!isDgu) {
    const rawSqm = parseFloat(((item.width * item.height * item.qty) / 1000000).toFixed(2));
    return { qty: item.qty, sqm: rawSqm, unitLabel: "PCS", isDgu: false };
  }

  const isAlreadyReduced = item.isDguReduced === true;
  const isAfterCutting = item.currentStage && item.currentStage !== "Cutting";
  const isTargetDguOrFg = targetStage === "DGU" || targetStage === "Finished" || !targetStage;

  let actualQty = item.qty;
  if (!isAlreadyReduced && (isAfterCutting || isTargetDguOrFg)) {
    actualQty = Math.ceil((item.qty || 1) / 2);
  }
  const calcSqm = parseFloat(((item.width * item.height * actualQty) / 1000000).toFixed(2));
  return {
    qty: actualQty,
    sqm: calcSqm,
    unitLabel: isDlgu ? "DLGU Units" : "DGU Units",
    isDgu: true,
  };
}

/**
 * Strips any legacy SFO or 'B' prefix from batch identifiers to display only the clean Batch Number.
 * e.g., "201765-B5442" -> "5442"
 * e.g., "1765-B5441" -> "5441"
 * e.g., "STK-201765-B5442" -> "5442"
 * e.g., "B5442" -> "5442"
 * e.g., "B5441" -> "5441"
 * e.g., "5442" -> "5442"
 */
export function formatBatchNumber(batchIdentifier?: string): string {
  if (!batchIdentifier) return "-";
  let clean = String(batchIdentifier).replace(/^STK-/i, "").replace(/^PI-/i, "").replace(/^BATCH-/i, "").trim();

  // If already clean number or B+number (e.g. "5442", "B5442")
  if (/^B?\d+$/i.test(clean)) {
    return clean.replace(/^B(?=\d)/i, "");
  }

  if (clean.includes("-")) {
    const parts = clean.split("-").map((p) => p.trim()).filter(Boolean);

    // 1. Look for part that is B followed by digits (e.g. "B5442" in "201765-B5442")
    const bPart = parts.find((p) => /^B\d+$/i.test(p));
    if (bPart) {
      return bPart.replace(/^B(?=\d)/i, "");
    }

    // 2. Look for part that is purely digits (e.g. "5846" in "5846-ASHBILIA" or "5826" in "5826-MERAKI-DISTRICT_O")
    const numPart = parts.find((p) => /^\d+$/.test(p));
    if (numPart) {
      return numPart;
    }

    // 3. Fallback: find any part that has digits (e.g. "B1", "BATCH1")
    const partWithDigits = parts.find((p) => /\d/.test(p));
    if (partWithDigits) {
      return partWithDigits.replace(/^B(?=\d)/i, "");
    }

    // 4. If no digits at all, return the clean string
    return clean;
  }

  return clean.replace(/^B(?=\d)/i, "");
}

/**
 * Resolves the genuine Proforma Invoice (PI) or Order reference for display.
 * If the provided piNumber is identical to the batch number (e.g. both are "6243"),
 * it checks for an explicit orderNo or orderList (e.g. "03146").
 * If neither is distinct from the batch number, it returns null to prevent duplicate badges.
 */
export function getDistinctPiDisplay(
  itemOrSheet?: {
    orderNo?: string;
    piNumber?: string;
    batchNo?: string;
    orderList?: string[];
    proformaInvNo?: string;
    jobOrderNumber?: string;
    sfoNo?: string;
    obNo?: string;
  } | null,
  fallbackBatch?: string
): string | null {
  if (!itemOrSheet) return null;
  const batch = fallbackBatch || itemOrSheet.batchNo || "";
  const fmtBatch = formatBatchNumber(batch);

  // 1. If explicit orderList is available and has non-batch order numbers
  if (Array.isArray(itemOrSheet.orderList) && itemOrSheet.orderList.length > 0) {
    const validOrders = itemOrSheet.orderList.filter(
      (ord) => Boolean(ord) && ord !== batch && formatBatchNumber(ord) !== fmtBatch
    );
    if (validOrders.length > 0) {
      return validOrders.join(", ");
    }
  }

  // 2. If proformaInvNo is present and distinct from batch
  if (
    itemOrSheet.proformaInvNo &&
    itemOrSheet.proformaInvNo !== batch &&
    formatBatchNumber(itemOrSheet.proformaInvNo) !== fmtBatch
  ) {
    return itemOrSheet.proformaInvNo;
  }

  // 3. If orderNo is present and distinct from batch
  if (
    itemOrSheet.orderNo &&
    itemOrSheet.orderNo !== batch &&
    formatBatchNumber(itemOrSheet.orderNo) !== fmtBatch
  ) {
    return itemOrSheet.orderNo;
  }

  // 4. If piNumber is present and distinct from batch
  if (
    itemOrSheet.piNumber &&
    itemOrSheet.piNumber !== batch &&
    formatBatchNumber(itemOrSheet.piNumber) !== fmtBatch
  ) {
    return String(itemOrSheet.piNumber).replace(/^STK-/i, "").trim();
  }

  // 5. If jobOrderNumber is present and distinct from batch
  if (
    itemOrSheet.jobOrderNumber &&
    itemOrSheet.jobOrderNumber !== batch &&
    formatBatchNumber(itemOrSheet.jobOrderNumber) !== fmtBatch
  ) {
    return itemOrSheet.jobOrderNumber;
  }

  // 6. If sfoNo is present and distinct from batch
  if (
    itemOrSheet.sfoNo &&
    itemOrSheet.sfoNo !== batch &&
    formatBatchNumber(itemOrSheet.sfoNo) !== fmtBatch
  ) {
    return itemOrSheet.sfoNo;
  }

  // 7. If obNo is present and distinct from batch
  if (
    itemOrSheet.obNo &&
    itemOrSheet.obNo !== batch &&
    formatBatchNumber(itemOrSheet.obNo) !== fmtBatch
  ) {
    return itemOrSheet.obNo;
  }

  return null;
}

export function isDispatchedItem(item: any): boolean {
  if (!item) return false;
  return (
    item.isDispatched === true ||
    item.currentStage === "Dispatched" ||
    Boolean(item.dispatchedAt)
  );
}

/**
 * Calculates assembled glass units for a collection of glass items.
 * Distinguishes between raw piece/pane count (pcs) and assembled multi-pane units:
 * - DGU: 2 panes (1 Colour + 1 Clear, or 2 clear panes) = 1 DGU Unit
 * - DLGU: 3 panes (1 Colour + 2 Clear Laminated) = 1 DLGU Unit
 * - Lamination: 2 panes = 1 Laminated Unit
 * - Monolithic: 1 pane = 1 Monolithic Unit
 */
export function calculateAssembledUnits(itemList: any[]): { totalUnits: number; totalSqm: number } {
  if (!Array.isArray(itemList) || itemList.length === 0) {
    return { totalUnits: 0, totalSqm: 0 };
  }

  const isColour = (i: any) => getItemFinish(i) === "Colour";
  const dlguList = itemList.filter((i) => isDlguGlass(i));
  const pureDguList = itemList.filter((i) => isDguGlass(i) && !isDlguGlass(i));
  const nonDguList = itemList.filter((i) => !isDguGlass(i) && !isDlguGlass(i));

  const dlguCol = dlguList.filter(isColour).reduce((acc, curr) => acc + (curr.qty || 1), 0);
  const dlguClr = dlguList.filter((i) => !isColour(i)).reduce((acc, curr) => acc + (curr.qty || 1), 0);
  const dlguU = dlguCol > 0 && dlguClr > 0 ? Math.min(dlguCol, Math.floor(dlguClr / 2)) : Math.floor((dlguCol + dlguClr) / 3);

  const dguColPanes = pureDguList.filter(isColour).reduce((acc, curr) => acc + (curr.qty || 1), 0);
  const dguClrPanes = pureDguList.filter((i) => !isColour(i)).reduce((acc, curr) => acc + (curr.qty || 1), 0);
  const pureDguU = dguColPanes > 0 && dguClrPanes > 0 ? Math.min(dguColPanes, dguClrPanes) : (dguColPanes > 0 ? dguColPanes : Math.ceil(pureDguList.reduce((acc, curr) => acc + (curr.qty || 1), 0) / 2));

  const lamList = nonDguList.filter((i) => isLaminatedGlass(i) || i.glassCategory === "Lamination" || i.processRoute?.includes("Lamination"));
  const monoList = nonDguList.filter((i) => !isLaminatedGlass(i) && i.glassCategory !== "Lamination" && !i.processRoute?.includes("Lamination"));
  const lamU = Math.ceil(lamList.reduce((acc, curr) => acc + (curr.qty || 1), 0) / 2);
  const monoU = monoList.reduce((acc, curr) => acc + (curr.qty || 1), 0);

  const dlguColSqm = dlguList.filter(isColour).reduce((acc, curr) => acc + (curr.sqm || 0), 0);
  const dlguSqmTotal = dlguColSqm > 0 ? dlguColSqm : dlguList.reduce((acc, curr) => acc + (curr.sqm || 0), 0) / 3;

  const dguColSqm = pureDguList.filter(isColour).reduce((acc, curr) => acc + (curr.sqm || 0), 0);
  const pureDguSqmTotal = dguColSqm > 0 ? dguColSqm : pureDguList.reduce((acc, curr) => acc + (curr.sqm || 0), 0) / 2;

  const lamSqm = lamList.length > 0 ? lamList.reduce((acc, curr) => acc + (curr.sqm || 0), 0) / 2 : 0;
  const monoSqm = monoList.reduce((acc, curr) => acc + (curr.sqm || 0), 0);
  const nonDguSqmTotal = lamSqm + monoSqm;

  return {
    totalUnits: dlguU + pureDguU + lamU + monoU,
    totalSqm: parseFloat((dlguSqmTotal + pureDguSqmTotal + nonDguSqmTotal).toFixed(2)),
  };
}

export type RackLetter = "Rack A" | "Rack B" | "Rack C" | "Rack D" | "Rack E";

/**
 * Parses raw rack string into Rack letter ('Rack A' to 'Rack E') and slot number.
 */
export function parseRackInfo(raw?: string): { rackNo: RackLetter | "Direct Finish"; rackSlot: string } {
  if (!raw) return { rackNo: "Rack A", rackSlot: "" };
  const str = String(raw).trim();
  const up = str.toUpperCase();
  if (up === "DIRECT FINISH" || up === "DIRECT" || up === "NO RACK") {
    return { rackNo: "Direct Finish", rackSlot: "—" };
  }
  let rackNo: RackLetter = "Rack A";
  if (
    up.startsWith("RACK E") ||
    up.startsWith("RACK-E") ||
    up.startsWith("E -") ||
    up.startsWith("E-") ||
    up.includes("RACK-05") ||
    up.includes("RACK 05") ||
    up === "E"
  ) {
    rackNo = "Rack E";
  } else if (
    up.startsWith("RACK D") ||
    up.startsWith("RACK-D") ||
    up.startsWith("D -") ||
    up.startsWith("D-") ||
    up.includes("RACK-04") ||
    up.includes("RACK 04") ||
    up === "D"
  ) {
    rackNo = "Rack D";
  } else if (
    up.startsWith("RACK C") ||
    up.startsWith("RACK-C") ||
    up.startsWith("C -") ||
    up.startsWith("C-") ||
    up.includes("RACK-03") ||
    up.includes("RACK 03") ||
    up === "C"
  ) {
    rackNo = "Rack C";
  } else if (
    up.startsWith("RACK B") ||
    up.startsWith("RACK-B") ||
    up.startsWith("B -") ||
    up.startsWith("B-") ||
    up.includes("RACK-02") ||
    up.includes("RACK 02") ||
    up === "B"
  ) {
    rackNo = "Rack B";
  } else {
    rackNo = "Rack A";
  }

  let rackSlot = "";
  if (str.includes("-")) {
    rackSlot = str.substring(str.indexOf("-") + 1).trim();
  }
  return { rackNo, rackSlot };
}

/**
 * Exact unit row counting logic matching PackingListView:
 * - DLGU: 1 Colour + 2 Clears = 1 Unit
 * - Pure DGU: 1 Colour + 1 Clear = 1 Unit
 * - Orphaned Clears: 1 Unit each
 * - Lami: 1 Pane = 1 Unit
 */
export function countPackingUnits(itemList: any[], type: "IGU" | "LAMI"): number {
  if (!Array.isArray(itemList) || itemList.length === 0) return 0;
  if (type === "LAMI") {
    const usedIds = new Set<string>();
    let unitCount = 0;
    const sorted = [...itemList].sort((a, b) => {
      const numA = parseInt(String(a.serialNumber || "").replace(/\D/g, ""), 10) || 0;
      const numB = parseInt(String(b.serialNumber || "").replace(/\D/g, ""), 10) || 0;
      return numA - numB;
    });

    for (let i = 0; i < sorted.length; i++) {
      const paneA = sorted[i];
      if (usedIds.has(paneA.id)) continue;

      const lamPairIdA = (paneA as any).lamPairId;
      let partner = lamPairIdA
        ? sorted.find(
            (pB) => !usedIds.has(pB.id) && pB.id !== paneA.id && (pB as any).lamPairId === lamPairIdA
          )
        : null;

      if (!partner) {
        partner =
          sorted.find(
            (pB) =>
              !usedIds.has(pB.id) &&
              pB.id !== paneA.id &&
              isLaminationStickerPairMatch(paneA, pB)
          ) || null;
      }

      if (!partner) {
        partner =
          sorted.find(
            (pB) =>
              !usedIds.has(pB.id) &&
              pB.id !== paneA.id &&
              String(pB.posNo || "").trim() === String(paneA.posNo || "").trim() &&
              Number(pB.width) === Number(paneA.width) &&
              Number(pB.height) === Number(paneA.height) &&
              (pB.glassType !== paneA.glassType || pB.piNumber !== paneA.piNumber || pB.batchNo !== paneA.batchNo)
          ) || null;
      }

      usedIds.add(paneA.id);
      if (partner) usedIds.add(partner.id);
      unitCount++;
    }

    return unitCount || Math.ceil(itemList.length / 2);
  }

  const usedClearIds = new Set<string>();
  const dlguItems = itemList.filter((i) => isDlguGlass(i) || i.glassCategory === "DLGU");
  const pureDguItems = itemList.filter((i) => !isDlguGlass(i) && i.glassCategory !== "DLGU");

  const dlguColour = dlguItems.filter((i) => getItemFinish(i) === "Colour");
  const dlguClear = dlguItems.filter((i) => getItemFinish(i) !== "Colour");

  dlguColour.forEach((col) => {
    const colDguPairId = col.dguPairId;
    let matchingClears = colDguPairId
      ? dlguClear.filter(
          (clr) => !usedClearIds.has(clr.id) && clr.dguPairId === colDguPairId
        ).slice(0, 2)
      : [];

    if (matchingClears.length === 0) {
      matchingClears = dlguClear.filter(
        (clr) =>
          !usedClearIds.has(clr.id) &&
          ((clr.posNo && col.posNo && String(clr.posNo).trim() === String(col.posNo).trim()) ||
            (clr.width === col.width && clr.height === col.height))
      ).slice(0, 2);
    }
    matchingClears.forEach((clr) => usedClearIds.add(clr.id));
  });

  const dguColour = pureDguItems.filter((i) => getItemFinish(i) === "Colour");
  const dguClear = pureDguItems.filter((i) => getItemFinish(i) !== "Colour");

  dguColour.forEach((col) => {
    const colDguPairId = col.dguPairId;
    let partner = colDguPairId
      ? dguClear.find(
          (clr) => !usedClearIds.has(clr.id) && clr.dguPairId === colDguPairId
        )
      : null;

    if (!partner) {
      partner = dguClear.find(
        (clr) =>
          !usedClearIds.has(clr.id) &&
          ((clr.posNo && col.posNo && String(clr.posNo).trim() === String(col.posNo).trim()) ||
            (clr.width === col.width && clr.height === col.height))
      );
    }

    if (partner) usedClearIds.add(partner.id);
  });

  const allClears = [...dlguClear, ...dguClear];
  let orphanedClearCount = 0;
  allClears.forEach((clr) => {
    if (!usedClearIds.has(clr.id)) {
      orphanedClearCount++;
    }
  });

  return dlguColour.length + dguColour.length + orphanedClearCount;
}

/**
 * Checks whether an item is currently pending or racked in Packing List IGU
 */
export function isPackingIguItem(i: any): boolean {
  if (!i || isDispatchedItem(i) || i.status === "Rejected") return false;
  const isIgu = isDguGlass(i) || isDlguGlass(i) || i.glassCategory === "DGU" || i.glassCategory === "DLGU" || Boolean(i.dguPairId);
  if (!isIgu) return false;
  if (i.sentToFinished) return false;
  if (i.packingRackNo && parseRackInfo(i.packingRackNo).rackNo === "Direct Finish") return false;
  if (i.packingRackNo) return true;
  const sentFromUpstream =
    i.currentStage === "Finished" ||
    (Array.isArray(i.completedStages) && (i.completedStages.includes("DGU") || i.completedStages.includes("Finished")));
  return Boolean(sentFromUpstream);
}

/**
 * Checks whether an item is currently pending or racked in Auto Clave (Lami Packing List)
 */
export function isPackingLamiItem(i: any): boolean {
  if (!i || isDispatchedItem(i) || i.status === "Rejected") return false;
  const isIgu = isDguGlass(i) || isDlguGlass(i) || i.glassCategory === "DGU" || i.glassCategory === "DLGU" || Boolean(i.dguPairId);
  if (isIgu) return false;
  const isLami = isLaminatedGlass(i) || i.glassCategory === "Laminated" || i.glassCategory === "Lamination";
  if (!isLami) return false;
  if (i.sentToFinished) return false;
  if (i.packingRackNo && parseRackInfo(i.packingRackNo).rackNo === "Direct Finish") return false;
  if (i.packingRackNo) return true;
  const sentFromUpstream =
    i.currentStage === "Finished" ||
    (Array.isArray(i.completedStages) && (i.completedStages.includes("Lamination") || i.completedStages.includes("Finished")));
  return Boolean(sentFromUpstream);
}

/**
 * Checks whether an item is currently in either packing stage (IGU or Lami)
 */
export function isItemInPackingStage(i: any): boolean {
  return isPackingIguItem(i) || isPackingLamiItem(i);
}

/**
 * Checks whether an item has genuinely arrived in Finished Glass stage (sent from packing or Direct Finish or monolithic)
 */
export function isItemInFinishedStage(i: any): boolean {
  if (!i || isDispatchedItem(i) || i.status === "Rejected") return false;
  // If currently pending or racked in packing stage (IGU or Auto Clave), it is in Packing, NOT Finished!
  if (isItemInPackingStage(i)) return false;
  // If explicitly sent to finished or history
  if (Boolean(i.sentToFinished)) return true;
  // If direct finish
  if (i.packingRackNo && parseRackInfo(i.packingRackNo).rackNo === "Direct Finish") return true;
  // Monolithic glass that reached Finished stage directly (never goes through packing)
  if (i.currentStage === "Finished" && !isDguGlass(i) && !isDlguGlass(i) && !isLaminatedGlass(i)) return true;
  return false;
}

/**
 * Checks whether an item is considered Completed:
 * Only glass which has genuinely reached the Finished stage or has been Dispatched is considered Completed!
 * Glass in packing stages (IGU Packing List or Auto Clave Packing List) is in WIP packing, NEVER completed.
 */
export function isItemCompleted(i: any): boolean {
  if (!i || i.status === "Rejected" || (i as any).isRejected) return false;
  if (isItemInPackingStage(i)) return false;
  if (isDispatchedItem(i) || isItemInFinishedStage(i)) return true;
  return false;
}

const VALID_RACK_LETTERS: RackLetter[] = ["Rack A", "Rack B", "Rack C", "Rack D", "Rack E"];
const DEFAULT_RACK_SLOTS: Record<RackLetter, string> = {
  "Rack A": "25",
  "Rack B": "50",
  "Rack C": "1",
  "Rack D": "1",
  "Rack E": "1",
};

/**
 * Resolves the currently allocated target rack + slot from localStorage
 * (shared between Packing List - IGU, Auto Clave, DGU, and Lamination).
 */
export function getAllocatedPackingRack(): string {
  try {
    const savedLetter = (localStorage.getItem("sejal_finished_packing_rack_letter") || "").trim();
    const letter: RackLetter = VALID_RACK_LETTERS.includes(savedLetter as RackLetter)
      ? (savedLetter as RackLetter)
      : "Rack A";

    const rawSlotForLetter = localStorage.getItem(`sejal_finished_packing_rack_slot_${letter}`);
    if (rawSlotForLetter !== null) {
      const slot = rawSlotForLetter.trim();
      return slot ? `${letter} - ${slot}` : letter;
    }

    const combined = (localStorage.getItem("sejal_finished_packing_rack") || "").trim();
    if (combined && (!savedLetter || combined.toLowerCase().startsWith(letter.toLowerCase()))) {
      return combined;
    }

    const legacySlot = (localStorage.getItem("sejal_finished_packing_rack_slot") || "").trim();
    const slot = legacySlot || DEFAULT_RACK_SLOTS[letter];
    return slot ? `${letter} - ${slot}` : letter;
  } catch {
    return "Rack A - 25";
  }
}

/**
 * Resolves the active packing shift ("Day" | "Night") from localStorage or Dubai time.
 */
export function getActivePackingShift(): "Day" | "Night" {
  try {
    const saved = localStorage.getItem("sejal_finished_packing_shift");
    if (saved === "Day" || saved === "Night") return saved;
    if (saved === "A") return "Day";
    if (saved === "B") return "Night";
    const dubaiHour = parseInt(
      new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", hour: "2-digit", hour12: false }).format(new Date()),
      10
    );
    return dubaiHour >= 7 && dubaiHour < 19 ? "Day" : "Night";
  } catch {
    return "Day";
  }
}

/**
 * Extracts customer name from PDF sticker text blocks without rejecting company names
 * containing substrings like "ob" (e.g. SOBHA) or picking right-margin "DEL. DATE" / "NO LOGO".
 */
export function extractStickerCustomerName(
  textBlocks: Array<{ text: string; x: number; y: number }>,
  headerY: number
): string {
  const custCandidates = textBlocks.filter((b) => {
    const text = b.text.trim();
    if (text.length < 3) return false;
    if (/\b(?:order|sfo|batch|ob|width|height|qty|pos|project)\b|opt\.?\s*date|del\.?\s*date|glass\s*code|cut\/|no\s*logo/i.test(text)) {
      return false;
    }
    if (/^\d+([xX*]\d+)?$/.test(text)) return false;
    const hasCompanyTerm =
      /\b(l\.?l\.?c|llc|ltd|limited|inc|corp|co\.|aluminium|aluminum|glass|industries|fitout|contracting|fabrication|facades|metals|cladding|systems|architecture|trading)\b/i.test(
        text
      );
    const inCustomerZone = b.y >= headerY - 50 && b.y <= headerY - 20;
    return hasCompanyTerm || inCustomerZone;
  });

  if (custCandidates.length === 0) return "";
  const priorityCust = custCandidates.find((b) =>
    /\b(l\.?l\.?c|llc|ltd|limited|inc|corp|aluminium|aluminum|glass|industries|fitout|contracting|fabrication|facades|metals)\b/i.test(
      b.text
    )
  );
  return (priorityCust || custCandidates[0]).text.trim();
}

/**
 * Universal sticker/glass search matcher across all sticker, order, dimension, and route fields.
 */
export function matchesStickerSearch(
  item: Record<string, any> | null | undefined,
  query: string,
  extraFields: Array<string | number | null | undefined> = []
): boolean {
  const q = String(query || "").toLowerCase().trim();
  if (!q) return true;
  if (!item && extraFields.length === 0) return false;

  const parts: string[] = [];
  if (item) {
    const pos = item.posNo != null ? String(item.posNo) : "";
    const batch = item.batchNo || item.piNumber || "";
    const w = item.width != null ? String(item.width) : "";
    const h = item.height != null ? String(item.height) : "";
    parts.push(
      item.serialNumber,
      item.barcode,
      item.qrId,
      item.piNumber,
      item.orderNo,
      item.proformaInvNo,
      item.batchNo,
      batch ? formatBatchNumber(batch) : "",
      item.sfoNo,
      item.obNo,
      pos,
      pos ? `pos ${pos}` : "",
      pos ? `pos#${pos}` : "",
      item.srNo != null ? String(item.srNo) : "",
      item.customerName,
      item.projectName,
      item.delLocation,
      item.glassCode,
      item.itemCode,
      item.glassType,
      item.glassSpec,
      item.glassColor,
      item.colorOrClear,
      item.category,
      item.glassCategory,
      item.makeup,
      item.rackNo,
      item.packingRackNo,
      item.dispatchNoteNo,
      item.remarks,
      item.stickerRoute,
      w && h ? `${w}x${h}` : "",
      w && h ? `${w}*${h}` : "",
      w && h ? `${w} × ${h}` : "",
      w,
      h
    );
  }
  for (const f of extraFields) {
    if (f !== null && f !== undefined && f !== "") parts.push(String(f));
  }

  const haystack = parts.filter(Boolean).join(" ").toLowerCase();
  if (haystack.includes(q)) return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    return tokens.every((t) => haystack.includes(t));
  }
  return false;
}




