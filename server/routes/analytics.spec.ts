import { describe, it, expect } from "vitest";
import { handleGetPerformanceAnalytics } from "./analytics";
import { glassItemsDatabase, productionHistoryDatabase } from "./pi";

describe("Performance Analytics Endpoint Handler", () => {
  it("should be defined as an Express request handler", () => {
    expect(handleGetPerformanceAnalytics).toBeDefined();
    expect(typeof handleGetPerformanceAnalytics).toBe("function");
  });

  it("should respond with analytics structure when called with mock req/res", () => {
    let responseData: any = null;
    let statusCode: number = 200;

    const mockReq: any = {
      query: { range: "all" },
    };

    const mockRes: any = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(data: any) {
        responseData = data;
        return this;
      },
    };

    handleGetPerformanceAnalytics(mockReq, mockRes, () => {});

    expect(statusCode).toBe(200);
    expect(responseData).not.toBeNull();
    expect(responseData).toHaveProperty("summary");
    expect(responseData).toHaveProperty("stages");
    expect(responseData).toHaveProperty("defects");
    expect(responseData).toHaveProperty("operators");
    expect(responseData).toHaveProperty("dailyTrends");
    expect(responseData).toHaveProperty("piFulfillment");

    expect(typeof responseData.summary.oee).toBe("number");
    expect(Array.isArray(responseData.stages)).toBe(true);
    expect(responseData.stages.length).toBeGreaterThan(0);
  });

  it("counts completed DGU units and unit SQM once per day in dailyTrends, not per stage scan", () => {
    const today = new Date().toISOString().split("T")[0];
    const nowIso = `${today}T10:00:00.000Z`;
    const initialItemsLen = glassItemsDatabase.length;
    const initialHistLen = productionHistoryDatabase.length;

    try {
      // 1 completed DGU unit = 2 panes (1 Colour + 1 Clear), each 3.0 SQM
      glassItemsDatabase.push(
        {
          id: "t-dgu-1",
          piId: "pi-1",
          piNumber: "1001",
          serialNumber: "SN-DGU-1",
          barcode: "BC-DGU-1",
          qrId: "QR-DGU-1",
          itemCode: "IC-1",
          glassType: "8MM EMICOOL COLOUR",
          glassCategory: "DGU",
          width: 1500,
          height: 2000,
          qty: 1,
          sqm: 3.0,
          delLocation: "PLANT",
          processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
          currentStage: "Finished",
          completedStages: ["Cutting", "Pairing", "DGU", "Finished"],
          sentToFinished: true,
          status: "Completed",
          updatedAt: nowIso,
        } as any,
        {
          id: "t-dgu-2",
          piId: "pi-1",
          piNumber: "1001",
          serialNumber: "SN-DGU-2",
          barcode: "BC-DGU-2",
          qrId: "QR-DGU-2",
          itemCode: "IC-2",
          glassType: "6MM CLEAR",
          glassCategory: "DGU",
          width: 1500,
          height: 2000,
          qty: 1,
          sqm: 3.0,
          delLocation: "PLANT",
          processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
          currentStage: "Finished",
          completedStages: ["Cutting", "Pairing", "DGU", "Finished"],
          sentToFinished: true,
          status: "Completed",
          updatedAt: nowIso,
        } as any
      );

      // Simulate multiple stage scan history logs for those 2 panes
      ["Cutting", "Pairing", "DGU", "Finished"].forEach((stage, idx) => {
        productionHistoryDatabase.push(
          { id: `h1-${idx}`, piNumber: "1001", serialNumber: "SN-DGU-1", barcode: "BC-DGU-1", stage, timestamp: nowIso } as any,
          { id: `h2-${idx}`, piNumber: "1001", serialNumber: "SN-DGU-2", barcode: "BC-DGU-2", stage, timestamp: nowIso } as any
        );
      });

      let responseData: any = null;
      const mockReq: any = { query: { range: "all" } };
      const mockRes: any = {
        status() { return this; },
        json(data: any) { responseData = data; return this; },
      };

      handleGetPerformanceAnalytics(mockReq, mockRes, () => {});
      const todayPoint = responseData.dailyTrends.find((d: any) => d.date === today);
      expect(todayPoint).toBeDefined();
      expect(todayPoint.itemsCompleted).toBe(1);
      expect(todayPoint.sqmCompleted).toBe(3);

      const dguStage = responseData.stages.find((s: any) => s.stage === "DGU");
      const finishedStage = responseData.stages.find((s: any) => s.stage === "Finished");
      const dguBreakdown = responseData.productTypeBreakdown.find((p: any) => p.type === "DGU / IGU Units");
      expect(dguStage.completedCount).toBe(1);
      expect(dguStage.pendingCount).toBe(0);
      expect(finishedStage.completedCount).toBe(1);
      expect(dguBreakdown.count).toBe(1);
      expect(dguBreakdown.completedCount).toBe(1);
      expect(dguBreakdown.sqm).toBe(3);
    } finally {
      glassItemsDatabase.length = initialItemsLen;
      productionHistoryDatabase.length = initialHistLen;
    }
  });

  it("counts Dispatched operator breakdown once per dispatched unit and excludes Packing/Finished warehouse moves", () => {
    const nowIso = new Date().toISOString();
    const initialItemsLen = glassItemsDatabase.length;
    const initialHistLen = productionHistoryDatabase.length;

    try {
      glassItemsDatabase.push(
        {
          id: "t-disp-1",
          piId: "pi-2",
          piNumber: "2002",
          serialNumber: "SN-DISP-1",
          barcode: "BC-DISP-1",
          qrId: "QR-DISP-1",
          itemCode: "IC-1",
          glassType: "8MM EMICOOL COLOUR",
          glassCategory: "DGU",
          width: 1000,
          height: 2000,
          qty: 1,
          sqm: 2.0,
          delLocation: "PLANT",
          processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
          currentStage: "Dispatched",
          isDispatched: true,
          completedStages: ["Cutting", "Pairing", "DGU", "Finished"],
          status: "Completed",
          updatedAt: nowIso,
        } as any,
        {
          id: "t-disp-2",
          piId: "pi-2",
          piNumber: "2002",
          serialNumber: "SN-DISP-2",
          barcode: "BC-DISP-2",
          qrId: "QR-DISP-2",
          itemCode: "IC-2",
          glassType: "6MM CLEAR",
          glassCategory: "DGU",
          width: 1000,
          height: 2000,
          qty: 1,
          sqm: 2.0,
          delLocation: "PLANT",
          processRoute: ["Cutting", "Pairing", "DGU", "Finished"],
          currentStage: "Dispatched",
          isDispatched: true,
          completedStages: ["Cutting", "Pairing", "DGU", "Finished"],
          status: "Completed",
          updatedAt: nowIso,
        } as any
      );

      // Packing, Sent to Finished, and Dispatched all use stage: "Finished"
      ["SN-DISP-1", "SN-DISP-2"].forEach((sn, idx) => {
        productionHistoryDatabase.push(
          { id: `hp-${idx}`, piNumber: "2002", serialNumber: sn, barcode: `BC-DISP-${idx + 1}`, stage: "Finished", action: "Packed onto Rack A", newStatus: "Packed", status: "Completed", operator: "TestOp", user: "TestOp", timestamp: nowIso } as any,
          { id: `hf-${idx}`, piNumber: "2002", serialNumber: sn, barcode: `BC-DISP-${idx + 1}`, stage: "Finished", action: "Sent to Finished Stage", newStatus: "Finished", status: "Completed", operator: "TestOp", user: "TestOp", timestamp: nowIso } as any,
          { id: `hd-${idx}`, piNumber: "2002", serialNumber: sn, barcode: `BC-DISP-${idx + 1}`, stage: "Finished", action: "Dispatched", newStatus: "Dispatched", status: "Completed", operator: "TestOp", user: "TestOp", timestamp: nowIso } as any
        );
      });

      let responseData: any = null;
      const mockReq: any = { query: { range: "all" } };
      const mockRes: any = {
        status() { return this; },
        json(data: any) { responseData = data; return this; },
      };

      handleGetPerformanceAnalytics(mockReq, mockRes, () => {});
      const op = responseData.operators.find((o: any) => o.operator === "TestOp");
      expect(op).toBeDefined();
      expect(op.stageBreakdown.Dispatched.completedCount).toBe(1);
      expect(op.stageBreakdown.Dispatched.completedSqm).toBe(2);
    } finally {
      glassItemsDatabase.length = initialItemsLen;
      productionHistoryDatabase.length = initialHistLen;
    }
  });
});
