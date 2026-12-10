import { describe, it, expect } from "vitest";
import { cn, formatBatchNumber, getDistinctPiDisplay, isLaminatedGlass, isDguGlass, isDguStickerPairMatch, isLaminationStickerPairMatch, getItemFinish, getGlassPaneRole, parseRackInfo, isItemInPackingStage, isItemInFinishedStage, isItemCompleted, extractStickerCustomerName, matchesStickerSearch } from "./utils";

describe("cn function", () => {
  it("should merge classes correctly", () => {
    expect(cn("text-red-500", "bg-blue-500")).toBe("text-red-500 bg-blue-500");
  });

  it("should handle conditional classes", () => {
    const isActive = true;
    expect(cn("base-class", isActive && "active-class")).toBe(
      "base-class active-class",
    );
  });

  it("should handle false and null conditions", () => {
    const isActive = false;
    expect(cn("base-class", isActive && "active-class", null)).toBe(
      "base-class",
    );
  });

  it("should merge tailwind classes properly", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("should work with object notation", () => {
    expect(cn("base", { conditional: true, "not-included": false })).toBe(
      "base conditional",
    );
  });
});

describe("formatBatchNumber", () => {
  it("should strip B prefix and legacy SFO prefix", () => {
    expect(formatBatchNumber("B5441")).toBe("5441");
    expect(formatBatchNumber("B5442")).toBe("5442");
    expect(formatBatchNumber("5442")).toBe("5442");
    expect(formatBatchNumber("")).toBe("-");
  });

  it("should correctly extract numeric batch number from multi-customer sub-batches", () => {
    expect(formatBatchNumber("5846-ASHBILIA")).toBe("5846");
    expect(formatBatchNumber("5846-MERAKI-DISTRICT_O")).toBe("5846");
    expect(formatBatchNumber("5846-MERAKI-HAVEN_BY_A")).toBe("5846");
    expect(formatBatchNumber("5826-MERAKI")).toBe("5826");
    expect(formatBatchNumber("5826-ASHBILIA")).toBe("5826");
  });
});

describe("getDistinctPiDisplay", () => {
  it("should return distinct order numbers when piNumber equals batchNo", () => {
    expect(
      getDistinctPiDisplay({
        piNumber: "6243",
        batchNo: "6243",
        orderNo: "03146",
      })
    ).toBe("03146");

    expect(
      getDistinctPiDisplay({
        piNumber: "6243",
        batchNo: "6243",
        orderList: ["03146", "03145"],
      })
    ).toBe("03146, 03145");
  });

  it("should return null if piNumber equals batchNo and no distinct orderNo exists", () => {
    expect(
      getDistinctPiDisplay({
        piNumber: "6243",
        batchNo: "6243",
      })
    ).toBeNull();

    expect(
      getDistinctPiDisplay({
        piNumber: "B6243",
        batchNo: "6243",
      })
    ).toBeNull();
  });

  it("should return genuine PI number if it differs from batchNo", () => {
    expect(
      getDistinctPiDisplay({
        piNumber: "PI-2026-001",
        batchNo: "1",
      })
    ).toBe("PI-2026-001");
  });

  it("should return distinct proformaInvNo, sfoNo, or obNo when piNumber equals batchNo", () => {
    expect(
      getDistinctPiDisplay({
        piNumber: "5651",
        batchNo: "5651",
        proformaInvNo: "2473",
      })
    ).toBe("2473");

    expect(
      getDistinctPiDisplay({
        piNumber: "5651",
        batchNo: "5651",
        sfoNo: "1981",
      })
    ).toBe("1981");

    expect(
      getDistinctPiDisplay({
        piNumber: "5651",
        batchNo: "5651",
        obNo: "4592",
      })
    ).toBe("4592");
  });
});

describe("isLaminatedGlass & isDguGlass", () => {
  it("should correctly identify laminated glass", () => {
    expect(isLaminatedGlass({ processRoute: ["Cutting", "Lamination", "Finished"] })).toBe(true);
    expect(isLaminatedGlass({ glassType: "10MM CLEAR + 1.52 PVB + 10MM CLEAR LAMINATED" })).toBe(true);
    expect(isLaminatedGlass({ glassType: "6MM SGP TOUGHENED" })).toBe(true);
    expect(isLaminatedGlass({ glassType: "6MM CLEAR FLOAT" })).toBe(false);
  });

  it("should correctly identify DGU glass", () => {
    expect(isDguGlass({ processRoute: ["Cutting", "Pairing", "DGU", "Finished"] })).toBe(true);
    expect(isDguGlass({ glassType: "28MM DGU (6MM STOPRAY + 16A + 6MM CLEAR)" })).toBe(true);
    expect(isDguGlass({ glassType: "6MM CLEAR FLOAT" })).toBe(false);
  });
});

describe("isDguStickerPairMatch Category Isolation", () => {
  it("should match two DGU panes with identical specifications", () => {
    const dguColour = {
      orderNo: "2045",
      posNo: "1",
      width: 1000,
      height: 2000,
      colorOrClear: "Colour",
      glassCategory: "DGU",
      processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
    };
    const dguClear = {
      orderNo: "2045",
      posNo: "1",
      width: 1000,
      height: 2000,
      colorOrClear: "Clear",
      glassCategory: "DGU",
      processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
    };
    expect(isDguStickerPairMatch(dguColour, dguClear)).toBe(true);
  });

  it("should NEVER match a DGU Colour pane with a Lamination Clear pane even with same dimensions and posNo", () => {
    const dguColour = {
      orderNo: "2045",
      posNo: "1",
      width: 1000,
      height: 2000,
      glassCategory: "DGU",
      processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
    };
    const lamClear = {
      orderNo: "2045",
      posNo: "1",
      width: 1000,
      height: 2000,
      glassCategory: "Lamination",
      processRoute: ["Cutting", "Pairing", "Lamination", "Finished"],
    };
    expect(isDguStickerPairMatch(dguColour, lamClear)).toBe(false);
    expect(isDguStickerPairMatch(lamClear, dguColour)).toBe(false);
  });

  it("should correctly identify DLGU glass and isolate from pure DGU/Lamination", () => {
    const dlguItem = {
      glassType: "37.52MM DLGU (8MM SN GREY + 16A + 13.52MM CLEAR LAMINATED)",
      glassCategory: "DLGU",
      processRoute: ["Cutting", "Pairing", "Lamination", "Pairing", "DGU", "Finished"],
    };
    expect(isLaminatedGlass(dlguItem)).toBe(false);
    expect(isDguGlass(dlguItem)).toBe(false);
  });

  it("should match DLGU Phase 1 (Lamination pairing) panes: 6mm Clear + 13.52mm Clear Laminated", () => {
    const pane1 = {
      orderNo: "00821",
      posNo: "1",
      width: 1500,
      height: 2500,
      glassCode: "13.52MM CLEAR LAMINATED",
      glassCategory: "DLGU" as const,
      dlguPhase: "LamPairing" as const,
      colorOrClear: "Clear" as const,
      completedStages: ["Cutting"],
    };
    const pane2 = {
      orderNo: "00821",
      posNo: "1",
      width: 1500,
      height: 2500,
      glassCode: "6MM CLEAR",
      glassCategory: "DLGU" as const,
      dlguPhase: "LamPairing" as const,
      colorOrClear: "Clear" as const,
      completedStages: ["Cutting"],
    };
    expect(isDguStickerPairMatch(pane1, pane2)).toBe(true);
  });

  it("should match DLGU Phase 2 (DGU pairing): post-Lamination unit + 8mm SN Grey", () => {
    const laminatedUnit = {
      orderNo: "00821",
      posNo: "1",
      width: 1500,
      height: 2500,
      glassCode: "13.52MM CLEAR LAMINATED",
      glassCategory: "DLGU" as const,
      dlguPhase: "DguPairing" as const,
      colorOrClear: "Clear" as const,
      completedStages: ["Cutting", "Pairing", "Lamination"],
    };
    const outerGrey = {
      orderNo: "00821",
      posNo: "1",
      width: 1500,
      height: 2500,
      glassCode: "8MM GUARDIAN SUNGUARD SN GREY 50 T",
      glassCategory: "DLGU" as const,
      dlguPhase: "DguPairing" as const,
      colorOrClear: "Colour" as const,
      completedStages: ["Cutting"],
    };
    expect(isDguStickerPairMatch(laminatedUnit, outerGrey)).toBe(true);
  });

  it("should correctly identify 6MM CARDINAL ADVANCED LOW-E C340 (Z1.pdf) as Colour finish and OP (Outer Pane)", () => {
    const z1Item = {
      glassType: "6MM CARDINAL ADVANCED LOW-E C340",
      glassCategory: "DGU" as const,
      colorOrClear: "Colour" as const,
    };
    expect(getItemFinish(z1Item)).toBe("Colour");
    const role = getGlassPaneRole(z1Item);
    expect(role.code).toBe("OP");
    expect(role.name).toBe("Outer Pane");
  });

  it("should correctly identify 6MM CLEAR (Z2.pdf) as Clear finish and IP (Inner Pane)", () => {
    const z2Item = {
      glassType: "6MM CLEAR",
      glassCategory: "DGU" as const,
      colorOrClear: "Clear" as const,
    };
    expect(getItemFinish(z2Item)).toBe("Clear");
    const role = getGlassPaneRole(z2Item);
    expect(role.code).toBe("IP");
    expect(role.name).toBe("Inner Pane");
  });

  it("should match Z1.pdf (Colour Low-E) with Z2.pdf (Clear) in DGU Pairing Buffer", () => {
    const z1Pane = {
      orderNo: "03145",
      obNo: "05863",
      posNo: "4",
      width: 1690,
      height: 1703,
      glassCode: "CW 13 C2 S 121",
      glassType: "6MM CARDINAL ADVANCED LOW-E C340",
      colorOrClear: "Colour" as const,
      glassCategory: "DGU" as const,
      processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
    };
    const z2Pane = {
      orderNo: "03145",
      obNo: "05863",
      posNo: "4",
      width: 1690,
      height: 1703,
      glassCode: "CW 13 C2 S 121",
      glassType: "6MM CLEAR",
      colorOrClear: "Clear" as const,
      glassCategory: "DGU" as const,
      processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
    };
    expect(isDguStickerPairMatch(z1Pane, z2Pane)).toBe(true);
  });
});

describe("isLaminationStickerPairMatch", () => {
  it("should match complementary laminated lites (10MM CLEAR Batch 5301 + 12MM CLEAR Batch 1620)", () => {
    const pane10mm = {
      id: "item-1",
      serialNumber: "S001",
      piNumber: "5301",
      orderNo: "1870",
      obNo: "3419",
      posNo: "16",
      width: 892,
      height: 1220,
      glassType: "10MM CLEAR",
      glassCategory: "Lamination" as const,
      processRoute: ["Cutting", "Polishing", "Pairing", "Lamination", "Finished"],
    };
    const pane12mm = {
      id: "item-2",
      serialNumber: "S002",
      piNumber: "1620",
      orderNo: "1870",
      obNo: "3419",
      posNo: "16",
      width: 892,
      height: 1220,
      glassType: "12MM CLEAR",
      glassCategory: "Lamination" as const,
      processRoute: ["Cutting", "Polishing", "Pairing", "Lamination", "Finished"],
    };

    expect(isLaminationStickerPairMatch(pane10mm, pane12mm)).toBe(true);
    expect(isLaminationStickerPairMatch(pane12mm, pane10mm)).toBe(true);
  });

  it("should reject two identical single panes of the same thickness from the same batch", () => {
    const paneA = {
      id: "item-1",
      serialNumber: "S001",
      piNumber: "5301",
      orderNo: "1870",
      posNo: "16",
      width: 892,
      height: 1220,
      glassType: "10MM CLEAR",
      glassCategory: "Lamination" as const,
    };
    const paneB = {
      id: "item-2",
      serialNumber: "S002",
      piNumber: "5301",
      orderNo: "1870",
      posNo: "16",
      width: 892,
      height: 1220,
      glassType: "10MM CLEAR",
      glassCategory: "Lamination" as const,
    };

    expect(isLaminationStickerPairMatch(paneA, paneB)).toBe(false);
  });
});

describe("parseRackInfo", () => {
  it("should parse Rack B and Rack C formats cleanly without defaulting to Rack A", () => {
    expect(parseRackInfo("Rack B - 50")).toEqual({ rackNo: "Rack B", rackSlot: "50" });
    expect(parseRackInfo("B - 50")).toEqual({ rackNo: "Rack B", rackSlot: "50" });
    expect(parseRackInfo("B-52")).toEqual({ rackNo: "Rack B", rackSlot: "52" });
    expect(parseRackInfo("Rack C - 1")).toEqual({ rackNo: "Rack C", rackSlot: "1" });
    expect(parseRackInfo("C - 3")).toEqual({ rackNo: "Rack C", rackSlot: "3" });
    expect(parseRackInfo("Rack D - 12")).toEqual({ rackNo: "Rack D", rackSlot: "12" });
    expect(parseRackInfo("Rack E")).toEqual({ rackNo: "Rack E", rackSlot: "" });
    expect(parseRackInfo("Direct Finish")).toEqual({ rackNo: "Direct Finish", rackSlot: "—" });
  });
});

describe("Finished vs Packing Stage Classification & Completion Rules", () => {
  it("should treat glass pending in IGU packing list as packing and NOT completed", () => {
    const dguPackingItem = {
      id: "item-6306-1",
      serialNumber: "S001",
      piNumber: "6306",
      glassCategory: "DGU" as const,
      currentStage: "Finished",
      completedStages: ["Cutting", "Pairing", "DGU"],
      status: "Completed", // Even if legacy backend marked status Completed
      sentToFinished: false,
    };

    expect(isItemInPackingStage(dguPackingItem)).toBe(true);
    expect(isItemInFinishedStage(dguPackingItem)).toBe(false);
    expect(isItemCompleted(dguPackingItem)).toBe(false);
  });

  it("should treat glass placed on a physical rack in packing list as packing and NOT completed", () => {
    const rackedPackingItem = {
      id: "item-6306-2",
      serialNumber: "S002",
      piNumber: "6306",
      glassCategory: "DGU" as const,
      currentStage: "Finished",
      completedStages: ["Cutting", "Pairing", "DGU"],
      packingRackNo: "Rack A - 25",
      status: "In Production",
      sentToFinished: false,
    };

    expect(isItemInPackingStage(rackedPackingItem)).toBe(true);
    expect(isItemInFinishedStage(rackedPackingItem)).toBe(false);
    expect(isItemCompleted(rackedPackingItem)).toBe(false);
  });

  it("should treat glass as finished and completed only when sentToFinished is true", () => {
    const sentFinishedItem = {
      id: "item-6306-3",
      serialNumber: "S003",
      piNumber: "6306",
      glassCategory: "DGU" as const,
      currentStage: "Finished",
      completedStages: ["Cutting", "Pairing", "DGU", "Finished"],
      packingRackNo: "Rack A - 25",
      sentToFinished: true,
      status: "Completed",
    };

    expect(isItemInPackingStage(sentFinishedItem)).toBe(false);
    expect(isItemInFinishedStage(sentFinishedItem)).toBe(true);
    expect(isItemCompleted(sentFinishedItem)).toBe(true);
  });

  it("should treat glass as finished and completed when assigned Direct Finish", () => {
    const directFinishItem = {
      id: "item-6306-4",
      serialNumber: "S004",
      piNumber: "6306",
      glassCategory: "DGU" as const,
      currentStage: "Finished",
      completedStages: ["Cutting", "Pairing", "DGU"],
      packingRackNo: "Direct Finish",
      status: "Completed",
    };

    expect(isItemInPackingStage(directFinishItem)).toBe(false);
    expect(isItemInFinishedStage(directFinishItem)).toBe(true);
    expect(isItemCompleted(directFinishItem)).toBe(true);
  });

  it("should treat monolithic glass at Finished stage as finished and completed", () => {
    const monoItem = {
      id: "item-mono-1",
      serialNumber: "S005",
      piNumber: "1001",
      glassType: "12MM CLEAR TEMPERED",
      currentStage: "Finished",
      completedStages: ["Cutting", "Polishing"],
      status: "Completed",
    };

    expect(isItemInPackingStage(monoItem)).toBe(false);
    expect(isItemInFinishedStage(monoItem)).toBe(true);
    expect(isItemCompleted(monoItem)).toBe(true);
  });
});

describe("countPairingBufferUnits", () => {
  it("counts 26 post-lamination DLGU Clear panes in Pairing as 13 laminated pieces while keeping pre-lamination panes individual", async () => {
    const { countPairingBufferUnits } = await import("@shared/api");

    const postLamClear = Array.from({ length: 26 }, (_, idx) => ({
      qty: 1,
      glassCategory: "DLGU",
      colorOrClear: "Clear",
      dlguPhase: "DguPairing",
      completedStages: ["Cutting", "Pairing", "Lamination"],
      glassType: "8MM CLEAR",
      posNo: String(Math.floor(idx / 2) + 1),
    }));

    expect(countPairingBufferUnits(postLamClear)).toBe(13);

    // Pre-lamination DLGU Clear panes (not yet laminated) remain 1:1
    const preLamClear = Array.from({ length: 4 }, () => ({
      qty: 1,
      glassCategory: "DLGU",
      colorOrClear: "Clear",
      dlguPhase: "LamPairing",
      completedStages: ["Cutting"],
      glassType: "8MM CLEAR",
    }));

    expect(countPairingBufferUnits([...postLamClear, ...preLamClear])).toBe(17);
  });
});

describe("extractStickerCustomerName", () => {
  it("keeps SOBHA customer names and excludes DEL. DATE and NO LOGO margin labels", () => {
    const blocks = [
      { text: "ORDER #", x: 9.6, y: 156.8 },
      { text: "DEL. DATE", x: 276.2, y: 128.6 },
      { text: "NO LOGO", x: 249.7, y: 120.0 },
      { text: "SOBHA FACADES IND LLC OPC – RAK B", x: 9.6, y: 118.8 },
      { text: "PROJECT;", x: 9.6, y: 106.2 },
      { text: "SOBHA_ONE", x: 56.3, y: 106.2 },
    ];
    expect(extractStickerCustomerName(blocks, 156.8)).toBe("SOBHA FACADES IND LLC OPC – RAK B");
  });
});

describe("getItemFinish", () => {
  it("treats AGC IPLUS on clear as Colour and plain CLEAR as Clear", () => {
    expect(getItemFinish({ glassType: "8MM AGC IPLUS SOLID ON CLEAR", colorOrClear: "Clear" })).toBe("Colour");
    expect(getItemFinish({ glassType: "8MM CLEAR", colorOrClear: "Clear" })).toBe("Clear");
  });
});

describe("matchesStickerSearch", () => {
  it("matches barcode, PI, batch, pos, dimensions, and multi-token queries", () => {
    const item = {
      serialNumber: "S042",
      barcode: "1012627029300061",
      orderNo: "13895",
      batchNo: "6552",
      posNo: "14",
      sfoNo: "27029",
      obNo: "OB-99",
      customerName: "DUSKAL ALUMINIUM WORKS",
      projectName: "UDDS_HANGE",
      glassCode: "6MM DS BLUE T",
      glassType: "6MM DS BLUE TEMPERED",
      width: 1200,
      height: 850,
    };
    expect(matchesStickerSearch(item, "1012627029300061")).toBe(true);
    expect(matchesStickerSearch(item, "13895")).toBe(true);
    expect(matchesStickerSearch(item, "pos#14")).toBe(true);
    expect(matchesStickerSearch(item, "1200x850")).toBe(true);
    expect(matchesStickerSearch(item, "duskal 1200x850")).toBe(true);
    expect(matchesStickerSearch(item, "nonexistent")).toBe(false);
  });
});




