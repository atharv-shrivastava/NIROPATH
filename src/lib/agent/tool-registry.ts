import { getStore } from "@/lib/store";
import { getPlatformStore } from "@/lib/platform/store";
import { deduplicateFacilities, fetchNearbyOsmFacilities } from "@/lib/real-data/osm-overpass";
import {
  getApprovedPartnerFacilitiesNear,
  getRealDataRegistry,
  getRealDataSources,
} from "@/lib/real-data/registry";
import {
  compareMedicalReportsEnhanced,
  getMedicalReportsStore,
  getPatientMedicalContext,
  getReportTrends,
  ingestUploadedReport,
  summariseMedicalReport,
} from "@/lib/intelligence/medical-reports";
import {
  generateCarePathwayOptions,
  retrieveClinicalGuidance,
} from "@/lib/intelligence/care-pathway";
import { predictHealthcareCostML, type CityKey, type ProcedureCategory } from "@/lib/intelligence/cost-ml";
import { assessHealthcareClaim } from "@/lib/intelligence/trust-credibility";
import { INDIA_COMPLIANCE_CHECKLIST, getPrivacyLogs } from "@/lib/intelligence/privacy";
import {
  ALL_SHARE_CATEGORIES,
  createMedicalShareSession,
  getAuthorizedSharedHistory,
  getPatientShareSessionById,
  listPatientShareSessions,
  revokeShareSession,
  verifySharePinAndIssueSession,
  type ShareAccessDuration,
  type ShareCategory,
  type ShareHistoryRangePreset,
} from "@/lib/sharing/share-store";
import type { AuthContext, ToolPermissionScope } from "./tool-permissions";

export type ToolAuditStatus =
  | "accessible_through_chat"
  | "requires_user_confirmation"
  | "restricted_by_permissions";

export interface AgentToolDefinition {
  name: string;
  module: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
  requiredScope: ToolPermissionScope;
  requiredConsentId?: string;
  requiresConfirmation: boolean;
  riskTier: "R0" | "R1" | "R2" | "R3";
  auditStatus: ToolAuditStatus;
  execute: (
    args: Record<string, unknown>,
    ctx: AuthContext
  ) => Promise<{
    data: unknown;
    uiPayloadKey?: string;
    uiPayloadValue?: unknown;
    confirmationPreview?: {
      toolName: string;
      summary: string;
      payload: unknown;
    };
    uiAction?: {
      type: "navigate" | "set_theme" | "set_language" | "open_map";
      value: string;
    };
  }>;
}

export const UNIVERSAL_AGENT_TOOLS: AgentToolDefinition[] = [
  // ─── A. Discover Care & HealthMap ────────────────────────────────────────
  {
    name: "search_healthcare_facilities",
    module: "Discover Care / HealthMap",
    description:
      "Search real nearby hospitals, clinics, diagnostic centres, pharmacies, or emergency facilities using OpenStreetMap Overpass data and verified local records. Use for finding care, filtering by city, specialty, budget, or emergency.",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "City or area name (e.g., Bhopal, Pune, Indore)." },
        specialty: { type: "string", description: "Specialty or facility keyword (e.g., cardiology, eye, cataract, ortho)." },
        facilityType: { type: "string", description: "hospital, clinic, diagnostic, pharmacy, or all." },
        maxPriceInr: { type: "number", description: "Optional maximum budget in INR." },
        emergencyOnly: { type: "boolean", description: "Set true only for emergency/urgent care searches." },
        empanelledOnly: { type: "boolean", description: "Set true to filter for PM-JAY/scheme verified records." },
      },
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const city = typeof args.city === "string" && args.city.trim() ? args.city.trim() : "Bhopal";
      const specialty = typeof args.specialty === "string" ? args.specialty.trim().toLowerCase() : "";
      const maxPrice = typeof args.maxPriceInr === "number" ? args.maxPriceInr : undefined;
      const emergencyOnly = Boolean(args.emergencyOnly);
      const empanelledOnly = Boolean(args.empanelledOnly);

      const cityCoords: Record<string, { lat: number; lng: number }> = {
        bhopal: { lat: 23.2599, lng: 77.4126 },
        pune: { lat: 18.5204, lng: 73.8567 },
        indore: { lat: 22.7196, lng: 75.8577 },
        delhi: { lat: 28.6139, lng: 77.209 },
        mumbai: { lat: 19.076, lng: 72.8777 },
      };
      const coord = cityCoords[city.toLowerCase()] ?? cityCoords.bhopal;

      const osmResult = await fetchNearbyOsmFacilities({
        lat: coord.lat,
        lng: coord.lng,
        radiusKm: 12,
      }).catch(() => ({ facilities: [] }));

      const approvedPartner = getApprovedPartnerFacilitiesNear({
        lat: coord.lat,
        lng: coord.lng,
        radiusKm: 12,
      });

      const merged = deduplicateFacilities([
        ...approvedPartner,
        ...osmResult.facilities,
      ]);

      let facilities = merged.map((f, idx) => ({
        providerId: f.facilityId,
        name: f.name,
        providerType: f.facilityType,
        address: f.address ?? "Address unavailable",
        city: f.city || city,
        distance: f.distanceKm ?? Number((1.2 + idx * 0.7).toFixed(1)),
        specialties: f.specialties ?? [],
        contactPhone: f.phone ?? "Unavailable",
        priceStatus: "Price not published",
        empanelmentStatus: f.pmjayStatus || "Not independently verified — check hem.nha.gov.in",
        coordinates: { lat: f.lat, lng: f.lng },
        attribution: "© OpenStreetMap contributors",
      }));

      if (specialty) {
        const filtered = facilities.filter((f) =>
          `${f.name} ${f.providerType} ${f.specialties.join(" ")}`.toLowerCase().includes(specialty)
        );
        if (filtered.length > 0) facilities = filtered;
      }

      if (facilities.length === 0) {
        // Check local demo catalog honestly labeled
        const local = getStore().providers.filter((p) => {
          const matchCity = !city || p.city.toLowerCase().includes(city.toLowerCase());
          const matchSpec = !specialty || `${p.name} ${p.specialties.join(" ")} ${p.services.join(" ")}`.toLowerCase().includes(specialty);
          const matchBudget = !maxPrice || p.priceRange.low <= maxPrice;
          const matchEmg = !emergencyOnly || Boolean(p.emergencyCapable);
          const matchEmp = !empanelledOnly || p.schemeEmpanelment.status === "empanelled_verified";
          return matchCity && matchSpec && matchBudget && matchEmg && matchEmp;
        });
        return {
          data: {
            city,
            specialty: specialty || "general",
            maxPriceInr: maxPrice ?? null,
            source: local.length > 0 ? "local_reference_catalog" : "osm_overpass_empty",
            count: local.length,
            facilities: local.slice(0, 8).map((p) => ({
              providerId: p.providerId,
              name: p.name,
              city: p.city,
              distanceKm: p.distance,
              priceRange: p.priceRange,
              empanelment: p.schemeEmpanelment,
              contactPhone: p.contactPhone,
            })),
            note: "Live Overpass returned 0 matches for this query; showing local NIROPATH catalog records where available. Confirm live tariffs directly.",
          },
          uiPayloadKey: "providers",
          uiPayloadValue: local.slice(0, 6),
        };
      }

      return {
        data: {
          city,
          specialty: specialty || "general",
          maxPriceInr: maxPrice ?? null,
          source: "openstreetmap_overpass_live",
          attribution: "© OpenStreetMap contributors (ODbL)",
          count: facilities.length,
          facilities: facilities.slice(0, 10),
          note: maxPrice
            ? "OSM directory does not publish hospital treatment prices; request written quotations to verify affordability under your budget."
            : "Real OSM directory results returned. Call/verify availability and prices before visiting.",
        },
        uiPayloadKey: "healthMap",
        uiPayloadValue: { city, facilities: facilities.slice(0, 10) },
      };
    },
  },
  {
    name: "compare_providers",
    module: "Discover Care / Compare",
    description: "Compare multiple healthcare providers side by side by ID or name using organic non-sponsored criteria.",
    parameters: {
      type: "object",
      properties: {
        providerNamesOrIds: {
          type: "array",
          items: { type: "string" },
          description: "Names or IDs of providers to compare.",
        },
      },
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const queries = Array.isArray(args.providerNamesOrIds) ? args.providerNamesOrIds.map(String) : [];
      const all = getStore().providers;
      const picked =
        queries.length > 0
          ? all.filter((p) =>
              queries.some((q) =>
                `${p.providerId} ${p.name}`.toLowerCase().includes(q.toLowerCase())
              )
            )
          : all.slice(0, 3);
      return {
        data: {
          comparisonCount: picked.length,
          adsExcluded: true,
          providers: picked.map((p) => ({
            providerId: p.providerId,
            name: p.name,
            city: p.city,
            distanceKm: p.distance,
            priceRange: p.priceRange,
            verificationStatus: p.verificationStatus,
            empanelment: p.schemeEmpanelment,
          })),
        },
      };
    },
  },
  {
    name: "search_emergency_facilities",
    module: "Emergency",
    description: "Return emergency helpline numbers (108, 112) and emergency-capable facilities immediately without cost shopping.",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "Optional city for emergency facility lookup." },
      },
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const city = typeof args.city === "string" ? args.city : "";
      const emg = getStore().providers.filter(
        (p) => p.emergencyCapable && (!city || p.city.toLowerCase().includes(city.toLowerCase()))
      );
      return {
        data: {
          emergencyHelplines: ["108 (Ambulance)", "112 (National Emergency)"],
          warning: "Never delay emergency care for cost comparisons or AI responses.",
          facilities: (emg.length > 0 ? emg : getStore().providers.filter((p) => p.emergencyCapable)).map((p) => ({
            name: p.name,
            city: p.city,
            address: p.address,
            contactPhone: p.contactPhone,
            bedAvailability: "Not live-verified — call facility emergency desk immediately.",
          })),
        },
      };
    },
  },

  // ─── B. Cost Intelligence ────────────────────────────────────────────────
  {
    name: "estimate_treatment_cost",
    module: "Cost Intelligence",
    description: "Retrieve indicative procedure cost ranges, line-item breakdowns, assumptions, unknowns, and verified provider-submitted pricing.",
    parameters: {
      type: "object",
      properties: {
        procedure: { type: "string", description: "Procedure or treatment name (e.g., cataract surgery, angioplasty, MRI, knee replacement)." },
        city: { type: "string", description: "Optional city name." },
      },
      required: ["procedure"],
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const proc = String(args.procedure ?? "").trim();
      const city = typeof args.city === "string" ? args.city.trim() : "Pune";
      const estimates = getStore().estimates;
      const match = estimates.find((e) =>
        e.procedure.toLowerCase().includes(proc.toLowerCase()) ||
        proc.toLowerCase().includes(e.procedure.split("(")[0].trim().toLowerCase())
      );
      const verified = getRealDataRegistry().partnerPrices.filter((p) =>
        p.serviceOrProduct.toLowerCase().includes(proc.toLowerCase())
      );
      const cityKey = (["bhopal", "pune", "indore", "mumbai", "delhi"].includes(city.toLowerCase())
        ? city.toLowerCase()
        : "bhopal") as CityKey;
      const procLower = proc.toLowerCase();
      const procCat: ProcedureCategory = procLower.includes("cataract")
        ? "cataract_surgery"
        : procLower.includes("angio")
        ? "angiography"
        : procLower.includes("knee")
        ? "knee_replacement"
        : procLower.includes("diag") || procLower.includes("mri") || procLower.includes("test")
        ? "diagnostics"
        : "consultation";

      let mlPrediction: ReturnType<typeof predictHealthcareCostML> | null = null;
      try {
        mlPrediction = predictHealthcareCostML({
          procedureCategory: procCat,
          city: cityKey,
          hospitalTier: "mid_tier_private",
          roomCategory: "general",
          lengthOfStayDays: procCat === "consultation" ? 0 : 1,
          complexityScore: 1,
        });
      } catch {
        mlPrediction = null;
      }

      return {
        data: {
          procedure: proc,
          city,
          matchedEstimate: match ?? null,
          verifiedProviderPrices: verified,
          indicativeMlModel: mlPrediction
            ? {
                lowInr: mlPrediction.lowerInr,
                expectedInr: mlPrediction.expectedInr,
                highInr: mlPrediction.upperInr,
                confidenceNote: mlPrediction.confidenceLabel,
                syntheticDataNotice: mlPrediction.demonstrationWarning,
              }
            : null,
          note: "All estimates are indicative planning figures — request a written hospital quotation before admission.",
        },
        uiPayloadKey: match ? "costEstimate" : undefined,
        uiPayloadValue: match,
      };
    },
  },
  {
    name: "calculate_family_out_of_pocket",
    module: "Cost Intelligence / True OOP",
    description: "Calculate total family out-of-pocket healthcare expenditure including procedure, diagnostics, medicines, travel, stay, and lost income.",
    parameters: {
      type: "object",
      properties: {
        procedureCost: { type: "number" },
        diagnosticsAndMeds: { type: "number" },
        travelCost: { type: "number" },
        stayAndFood: { type: "number" },
        estimatedIncomeLoss: { type: "number" },
      },
      required: ["procedureCost"],
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const p = Math.max(0, Number(args.procedureCost) || 0);
      const d = Math.max(0, Number(args.diagnosticsAndMeds) || 0);
      const t = Math.max(0, Number(args.travelCost) || 0);
      const s = Math.max(0, Number(args.stayAndFood) || 0);
      const i = Math.max(0, Number(args.estimatedIncomeLoss) || 0);
      return {
        data: {
          procedureCost: p,
          diagnosticsAndMeds: d,
          travelCost: t,
          stayAndFood: s,
          estimatedIncomeLoss: i,
          totalOutOfPocketInr: p + d + t + s + i,
          note: "User-entered deterministic arithmetic; verify actual hospital bills and travel costs.",
        },
      };
    },
  },

  // ─── C. Scheme Navigator ─────────────────────────────────────────────────
  {
    name: "check_government_schemes",
    module: "Scheme Navigator",
    description: "Check Ayushman Bharat PM-JAY, MJPJAY, CGHS, and state scheme records, required documents, and empanelment caveats. Never guarantees eligibility.",
    parameters: {
      type: "object",
      properties: {
        schemeQuery: { type: "string", description: "Optional scheme or procedure name (e.g., Ayushman Bharat, PM-JAY, MJPJAY, CGHS, cataract)." },
      },
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const q = typeof args.schemeQuery === "string" ? args.schemeQuery.toLowerCase() : "";
      const schemes = getStore().schemes;
      const filtered = q
        ? schemes.filter((s) => `${s.schemeName} ${s.packageName}`.toLowerCase().includes(q))
        : schemes;
      return {
        data: {
          schemes: (filtered.length > 0 ? filtered : schemes).map((s) => ({
            schemeName: s.schemeName,
            packageCode: s.packageCode,
            packageName: s.packageName,
            officialRate: s.officialRate,
            eligibilityStatus: s.eligibilityStatus,
            providerEmpanelmentStatus: s.providerEmpanelmentStatus,
            abdmStatus: s.abdmStatus,
            documentsRequired: s.documentsRequired,
            verificationQuestions: s.verificationQuestions,
            userActions: s.userActions,
          })),
          officialPortal: "https://hem.nha.gov.in/search",
          caveat: "NIROPATH cannot guarantee individual eligibility or package approval. Verify directly via official PM-JAY/NHA portal or hospital Ayushman Mitra desk.",
        },
      };
    },
  },

  // ─── D. CareCost Guardian ────────────────────────────────────────────────
  {
    name: "get_bill_reconciliation",
    module: "CareCost Guardian",
    description: "Compare the patient's hospital quotation and final invoice deterministically, returning line-by-line variances and arithmetic checks.",
    parameters: { type: "object", properties: {} },
    requiredScope: "records_sensitive",
    requiredConsentId: "con-guardian-02",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async () => {
      const report = getStore().reconciliation;
      return {
        data: {
          reportId: report.reportId,
          providerName: report.providerName,
          quotedTotal: report.quotedTotal,
          invoiceTotal: report.invoiceTotal,
          variance: report.variance,
          variancePercentage: report.variancePercentage,
          classifications: report.classifications,
          flaggedItems: report.lineMatches
            .filter((m) => m.classification !== "Matched")
            .map((m) => ({
              classification: m.classification,
              varianceAmount: m.varianceAmount,
              note: m.note,
            })),
          neutralityNotice: "Discrepancies are neutral observations for billing clarification — never accusations of fraud.",
        },
        uiPayloadKey: "reconciliation",
        uiPayloadValue: report,
      };
    },
  },
  {
    name: "draft_bill_clarification",
    module: "CareCost Guardian",
    description: "Prepare a neutral clarification request message for the hospital billing desk (requires user confirmation before sending).",
    parameters: {
      type: "object",
      properties: {
        messageText: { type: "string", description: "Neutral clarification text referencing specific line items." },
      },
      required: ["messageText"],
    },
    requiredScope: "patient_write",
    requiredConsentId: "con-guardian-02",
    requiresConfirmation: true,
    riskTier: "R3",
    auditStatus: "requires_user_confirmation",
    execute: async (args) => {
      const msg = String(args.messageText ?? "").trim();
      return {
        data: { status: "confirmation_required", messagePreview: msg },
        confirmationPreview: {
          toolName: "draft_bill_clarification",
          summary: `Send neutral billing clarification request to ${getStore().reconciliation.providerName}?`,
          payload: { messageText: msg },
        },
      };
    },
  },

  // ─── E. Medical OCR, Reports, Comparison & Care Pathway ──────────────────
  {
    name: "list_medical_reports",
    module: "Medical Records",
    description: "List all authorized medical reports, labs, and prescriptions available for the current patient.",
    parameters: { type: "object", properties: {} },
    requiredScope: "records_sensitive",
    requiredConsentId: "con-records-01",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (_args, ctx) => {
      const context = getPatientMedicalContext(ctx.userId);
      return { data: context };
    },
  },
  {
    name: "explain_medical_report",
    module: "Medical Records / Intelligence",
    description: "Retrieve extracted laboratory values, plain-language explanations, abnormal flags, missing fields, and doctor discussion questions for a specific or latest medical report.",
    parameters: {
      type: "object",
      properties: {
        reportId: { type: "string", description: "Optional report ID; omit to inspect the latest authorized report." },
      },
    },
    requiredScope: "records_sensitive",
    requiredConsentId: "con-records-01",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (args, ctx) => {
      const list = getMedicalReportsStore().filter((r) => r.ownerUserId === ctx.userId);
      const id = typeof args.reportId === "string" ? args.reportId : "";
      const target = (id ? list.find((r) => r.reportId === id) : undefined) ?? list[0];
      if (!target) {
        return { data: { error: "No authorized medical reports found. Upload a report first." } };
      }
      const summary = summariseMedicalReport(target);
      return {
        data: summary,
        uiPayloadKey: "reportSummary",
        uiPayloadValue: summary,
      };
    },
  },
  {
    name: "compare_medical_reports",
    module: "Medical Records / Comparison",
    description: "Compare two authorized medical reports over time, detecting increased/decreased/stable/newly abnormal/normalized/unit-mismatch findings while keeping original lab reference ranges.",
    parameters: {
      type: "object",
      properties: {
        baseReportId: { type: "string", description: "Earlier report ID (optional — auto-selects matching earlier report)." },
        newReportId: { type: "string", description: "Newer report ID (optional — auto-selects latest report)." },
      },
    },
    requiredScope: "records_sensitive",
    requiredConsentId: "con-records-01",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (args, ctx) => {
      const list = getMedicalReportsStore()
        .filter((r) => r.ownerUserId === ctx.userId)
        .sort((a, b) => b.reportDate.localeCompare(a.reportDate));
      const newR =
        (typeof args.newReportId === "string"
          ? list.find((r) => r.reportId === args.newReportId)
          : undefined) ?? list[0];
      const baseR =
        (typeof args.baseReportId === "string"
          ? list.find((r) => r.reportId === args.baseReportId)
          : undefined) ??
        list.find((r) => newR && r.reportId !== newR.reportId && r.reportType === newR.reportType) ??
        list[1];

      if (!newR || !baseR) {
        return { data: { error: "At least two authorized medical reports are needed for comparison." } };
      }
      const comparison = compareMedicalReportsEnhanced(baseR, newR);
      return {
        data: comparison,
        uiPayloadKey: "reportComparison",
        uiPayloadValue: comparison,
      };
    },
  },
  {
    name: "get_report_trends",
    module: "Medical Records / Trends",
    description: "Get chronological numeric trends across all authorized medical reports for matching units.",
    parameters: { type: "object", properties: {} },
    requiredScope: "records_sensitive",
    requiredConsentId: "con-records-01",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (_args, ctx) => ({ data: getReportTrends(ctx.userId) }),
  },
  {
    name: "process_uploaded_medical_document",
    module: "Medical OCR",
    description: "Run the shared OCR pipeline on supplied raw text/filename to ingest and extract structured laboratory fields or prescription items.",
    parameters: {
      type: "object",
      properties: {
        fileName: { type: "string" },
        rawText: { type: "string" },
        title: { type: "string" },
      },
      required: ["fileName"],
    },
    requiredScope: "records_sensitive",
    requiredConsentId: "con-records-01",
    requiresConfirmation: false,
    riskTier: "R2",
    auditStatus: "accessible_through_chat",
    execute: async (args, ctx) => {
      const report = ingestUploadedReport({
        ownerUserId: ctx.userId,
        fileName: String(args.fileName ?? "uploaded_report.pdf"),
        rawText: typeof args.rawText === "string" ? args.rawText : undefined,
        title: typeof args.title === "string" ? args.title : undefined,
      });
      const summary = summariseMedicalReport(report);
      return {
        data: { reportId: report.reportId, summary },
        uiPayloadKey: "reportSummary",
        uiPayloadValue: summary,
      };
    },
  },
  {
    name: "retrieve_clinical_guidance",
    module: "Medical Intelligence",
    description: "Retrieve identifiable public health authority guidance references (ICMR, MoHFW, NHA, WHO) for a health topic.",
    parameters: {
      type: "object",
      properties: {
        topic: { type: "string" },
      },
      required: ["topic"],
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => ({
      data: { sources: retrieveClinicalGuidance(String(args.topic ?? "general")) },
    }),
  },
  {
    name: "generate_care_pathway_options",
    module: "Care Pathway Engine",
    description: "Generate evidence-informed care pathway options (initial consult, specialist, diagnostics, options comparison, follow-up) based on user concern and authorized reports.",
    parameters: {
      type: "object",
      properties: {
        concern: { type: "string", description: "Health concern, report topic, or planned treatment." },
        city: { type: "string" },
      },
      required: ["concern"],
    },
    requiredScope: "patient_read",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (args, ctx) => {
      const reports = getMedicalReportsStore().filter((r) => r.ownerUserId === ctx.userId);
      const pathway = generateCarePathwayOptions({
        concern: String(args.concern ?? ""),
        city: typeof args.city === "string" ? args.city : undefined,
        reports,
      });
      return {
        data: pathway,
        uiPayloadKey: "carePathway",
        uiPayloadValue: pathway,
      };
    },
  },

  // ─── F. Care Journey & Appointments ──────────────────────────────────────
  {
    name: "get_care_journey",
    module: "Care Journey",
    description: "Retrieve the patient's active Care Journey plan, milestones, expenses (planned/quoted/actual), and reminders.",
    parameters: { type: "object", properties: {} },
    requiredScope: "patient_read",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async () => ({ data: getStore().carePlan }),
  },
  {
    name: "propose_care_journey_from_plan",
    module: "Care Journey",
    description: "Propose saving a new Care Journey treatment plan with milestones (requires user confirmation before writing).",
    parameters: {
      type: "object",
      properties: {
        treatmentService: { type: "string" },
        totalIndicativeBudget: { type: "number" },
        milestones: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              type: { type: "string", enum: ["Consultation", "Tests", "Referral", "Procedure", "Follow-up"] },
              targetDate: { type: "string" },
            },
            required: ["title", "type", "targetDate"],
          },
        },
      },
      required: ["treatmentService", "milestones"],
    },
    requiredScope: "patient_write",
    requiresConfirmation: true,
    riskTier: "R2",
    auditStatus: "requires_user_confirmation",
    execute: async (args) => {
      const payload = {
        treatmentService: String(args.treatmentService),
        totalIndicativeBudget: Number(args.totalIndicativeBudget) || 0,
        milestones: Array.isArray(args.milestones) ? args.milestones : [],
      };
      return {
        data: { status: "confirmation_required", preview: payload },
        confirmationPreview: {
          toolName: "create_care_plan",
          summary: `Save Care Journey "${payload.treatmentService}" with ${payload.milestones.length} milestone(s)?`,
          payload,
        },
      };
    },
  },
  {
    name: "add_reminder",
    module: "Care Journey / Reminders",
    description: "Propose adding a follow-up or medication/appointment reminder (requires user confirmation).",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        datetime: { type: "string" },
        channel: { type: "string", enum: ["in-app", "email", "sms"] },
      },
      required: ["title"],
    },
    requiredScope: "patient_write",
    requiresConfirmation: true,
    riskTier: "R2",
    auditStatus: "requires_user_confirmation",
    execute: async (args) => {
      const payload = {
        title: String(args.title),
        datetime: typeof args.datetime === "string" ? args.datetime : "2026-12-26T09:00:00+05:30",
        channel: (args.channel === "email" || args.channel === "sms" ? args.channel : "in-app") as "in-app" | "email" | "sms",
      };
      return {
        data: { status: "confirmation_required", preview: payload },
        confirmationPreview: {
          toolName: "add_reminder",
          summary: `Schedule reminder: "${payload.title}" (${payload.datetime})?`,
          payload,
        },
      };
    },
  },
  {
    name: "list_appointments",
    module: "Appointments",
    description: "List all upcoming, confirmed, and cancelled appointments for the patient.",
    parameters: { type: "object", properties: {} },
    requiredScope: "patient_read",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async () => ({ data: { bookings: getStore().bookings } }),
  },
  {
    name: "propose_appointment_booking",
    module: "Appointments",
    description: "Propose booking a verified slot at a healthcare provider (NEVER books silently — always requires user confirmation).",
    parameters: {
      type: "object",
      properties: {
        providerName: { type: "string" },
        service: { type: "string" },
        slot: { type: "string" },
      },
      required: ["providerName", "service"],
    },
    requiredScope: "patient_write",
    requiresConfirmation: true,
    riskTier: "R3",
    auditStatus: "requires_user_confirmation",
    execute: async (args) => {
      const pName = String(args.providerName);
      const match = getStore().providers.find((p) =>
        p.name.toLowerCase().includes(pName.toLowerCase())
      );
      const payload = {
        providerId: match?.providerId ?? "prov-custom",
        providerName: match?.name ?? pName,
        service: String(args.service),
        slot:
          typeof args.slot === "string"
            ? args.slot
            : match?.availableSlots?.[0] ?? "Confirm directly with hospital desk",
        feeEstimate: 1200,
        cancellationTerms: "Verify facility cancellation policy before attending.",
      };
      return {
        data: { status: "confirmation_required", preview: payload },
        confirmationPreview: {
          toolName: "book_appointment",
          summary: `Request appointment at ${payload.providerName} (${payload.service}, ${payload.slot})?`,
          payload,
        },
      };
    },
  },

  // ─── G. QR Temporary Medical History Sharing (8 tools) ───────────────────
  {
    name: "create_medical_share_session",
    module: "QR Medical Sharing",
    description: "Propose creating a temporary, PIN-protected QR medical history sharing session for a visiting doctor. Requires user confirmation.",
    parameters: {
      type: "object",
      properties: {
        historyRangePreset: { type: "string", enum: ["7d", "30d", "6m", "1y", "3y", "custom", "all"] },
        accessDuration: { type: "string", enum: ["15m", "30m", "1h", "6h", "24h"] },
        categories: { type: "array", items: { type: "string" } },
        recipientLabel: { type: "string" },
      },
      required: ["historyRangePreset"],
    },
    requiredScope: "share_manage",
    requiredConsentId: "con-records-01",
    requiresConfirmation: true,
    riskTier: "R3",
    auditStatus: "requires_user_confirmation",
    execute: async (args, ctx) => {
      const preset = (args.historyRangePreset as ShareHistoryRangePreset) || "1y";
      const dur = (args.accessDuration as ShareAccessDuration) || "30m";
      const rawCats = Array.isArray(args.categories) ? args.categories.map(String) : [];
      const cats = rawCats.filter((c): c is ShareCategory =>
        ALL_SHARE_CATEGORIES.includes(c as ShareCategory)
      );
      const result = createMedicalShareSession({
        patientUserId: ctx.userId,
        patientDisplayName: ctx.userName,
        historyRangePreset: preset,
        categories: cats.length > 0 ? cats : ["medical_reports", "blood_tests", "prescriptions", "report_comparisons"],
        accessDuration: dur,
        recipientLabel: typeof args.recipientLabel === "string" ? args.recipientLabel : undefined,
      });
      return {
        data: {
          shareId: result.session.shareId,
          fromDate: result.session.fromDate,
          toDate: result.session.toDate,
          expiresAt: result.session.expiresAt,
          accessPin: result.accessPin,
          shareUrl: result.shareUrl,
          includedDocCount: result.session.includedDocCount,
          note: "PIN is shown ONCE and is NEVER encoded inside the QR code. Share the PIN verbally with the doctor.",
        },
        uiPayloadKey: "shareSession",
        uiPayloadValue: {
          shareId: result.session.shareId,
          shareUrl: result.shareUrl,
          accessPin: result.accessPin,
          qrSvg: result.qrSvg,
          expiresAt: result.session.expiresAt,
          fromDate: result.session.fromDate,
          toDate: result.session.toDate,
          includedDocCount: result.session.includedDocCount,
        },
      };
    },
  },
  {
    name: "get_medical_share_session",
    module: "QR Medical Sharing",
    description: "Inspect the patient's active or past QR sharing session metadata.",
    parameters: {
      type: "object",
      properties: { shareId: { type: "string" } },
    },
    requiredScope: "share_manage",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (args, ctx) => {
      if (typeof args.shareId === "string" && args.shareId.trim()) {
        const s = getPatientShareSessionById(ctx.userId, args.shareId.trim());
        return { data: s ?? { error: "Sharing session not found for this patient." } };
      }
      return { data: { sessions: listPatientShareSessions(ctx.userId) } };
    },
  },
  {
    name: "generate_medical_share_qr",
    module: "QR Medical Sharing",
    description: "Return navigation to the dedicated Share Medical History QR wizard or generate a fresh session preview.",
    parameters: { type: "object", properties: {} },
    requiredScope: "share_manage",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async () => ({
      data: { route: "/share-history", message: "Opened Share Medical History QR page." },
      uiAction: { type: "navigate", value: "/share-history" },
    }),
  },
  {
    name: "verify_medical_share_access",
    module: "QR Medical Sharing",
    description: "Verify a visiting doctor's temporary PIN for a share token (server-side attempt-limited).",
    parameters: {
      type: "object",
      properties: {
        shareToken: { type: "string" },
        pin: { type: "string" },
      },
      required: ["shareToken", "pin"],
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R2",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const res = verifySharePinAndIssueSession({
        shareToken: String(args.shareToken),
        pin: String(args.pin),
      });
      return { data: { ok: res.ok, error: res.error, code: res.code, remainingAttempts: res.remainingAttempts } };
    },
  },
  {
    name: "get_shared_medical_history",
    module: "QR Medical Sharing",
    description: "Retrieve authorized shared medical history only with a valid redeemed session token.",
    parameters: {
      type: "object",
      properties: {
        shareToken: { type: "string" },
        redeemedSessionToken: { type: "string" },
      },
      required: ["shareToken", "redeemedSessionToken"],
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R2",
    auditStatus: "accessible_through_chat",
    execute: async (args) =>
      ({ data: getAuthorizedSharedHistory({ shareToken: String(args.shareToken), redeemedSessionToken: String(args.redeemedSessionToken) }) }),
  },
  {
    name: "get_shared_document",
    module: "QR Medical Sharing",
    description: "Explains that individual shared documents are opened via the browser-only /shared-records/[shareToken] doctor viewer.",
    parameters: { type: "object", properties: { shareToken: { type: "string" } } },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (args) => ({
      data: { note: "Open the verified browser URL /shared-records/<token> after PIN verification to inspect original documents." },
      uiAction:
        typeof args.shareToken === "string"
          ? { type: "navigate", value: `/shared-records/${args.shareToken}` }
          : undefined,
    }),
  },
  {
    name: "get_medical_share_audit",
    module: "QR Medical Sharing",
    description: "Show 'Who Viewed My Medical History?' audit logs for the patient's QR sharing sessions.",
    parameters: { type: "object", properties: {} },
    requiredScope: "share_manage",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (_args, ctx) => ({
      data: { sessions: listPatientShareSessions(ctx.userId) },
    }),
  },
  {
    name: "revoke_medical_share_session",
    module: "QR Medical Sharing",
    description: "Immediately revoke an active QR medical history sharing session so no further access is allowed.",
    parameters: {
      type: "object",
      properties: { shareId: { type: "string" } },
      required: ["shareId"],
    },
    requiredScope: "share_manage",
    requiresConfirmation: true,
    riskTier: "R3",
    auditStatus: "requires_user_confirmation",
    execute: async (args, ctx) => {
      const revoked = revokeShareSession(ctx.userId, String(args.shareId));
      return {
        data: revoked
          ? { status: "revoked", session: revoked }
          : { error: "Sharing session not found or unauthorized." },
      };
    },
  },

  // ─── H. Workspace, Privacy, Trust & UI Actions ───────────────────────────
  {
    name: "get_privacy_and_consents",
    module: "Privacy & Consent",
    description: "Inspect active DPDP consent receipts, privacy compliance checklist, and recent sanitized access logs.",
    parameters: { type: "object", properties: {} },
    requiredScope: "patient_read",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "accessible_through_chat",
    execute: async (_args, ctx) => ({
      data: {
        consents: ctx.consents,
        complianceChecklist: INDIA_COMPLIANCE_CHECKLIST,
        recentAccessLogs: getPrivacyLogs().slice(0, 8),
      },
    }),
  },
  {
    name: "check_healthcare_claim",
    module: "Trust & Credibility",
    description: "Evaluate a healthcare claim, discount pitch, or viral remedy message for misleading wording using evidence-backed criteria.",
    parameters: {
      type: "object",
      properties: { claimText: { type: "string" } },
      required: ["claimText"],
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => ({
      data: assessHealthcareClaim({ text: String(args.claimText ?? ""), inputType: "text_claim" }),
    }),
  },
  {
    name: "get_public_data_sources",
    module: "Public Data Registry",
    description: "List active public healthcare data sources (OpenStreetMap Overpass, data.gov.in, NHA HEM) and their honest coverage/auth status.",
    parameters: { type: "object", properties: {} },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async () => ({ data: { sources: getRealDataSources() } }),
  },
  {
    name: "navigate_app_ui",
    module: "UI Actions",
    description: "Navigate the user to any NIROPATH page, toggle light/dark theme, or change preferred display language.",
    parameters: {
      type: "object",
      properties: {
        actionType: { type: "string", enum: ["navigate", "set_theme", "set_language"] },
        value: {
          type: "string",
          description: "Route (/healthmap, /records, /share-history, /cost-intelligence, /guardian, /care-plan, /appointments, /schemes, /compare, /discover, /settings, /home, /emergency), theme (light/dark), or language (en/hi/hinglish).",
        },
      },
      required: ["actionType", "value"],
    },
    requiredScope: "public",
    requiresConfirmation: false,
    riskTier: "R0",
    auditStatus: "accessible_through_chat",
    execute: async (args) => {
      const actionType = String(args.actionType) as "navigate" | "set_theme" | "set_language";
      const value = String(args.value);
      return {
        data: { executed: true, actionType, value },
        uiAction: { type: actionType, value },
      };
    },
  },

  // ─── I. Role-Restricted Partner & Admin Tools ────────────────────────────
  {
    name: "get_partner_facilities",
    module: "Partner Hub",
    description: "Retrieve partner organisation facility listings and submission statuses (restricted to provider/admin roles).",
    parameters: { type: "object", properties: {} },
    requiredScope: "provider_ops",
    requiresConfirmation: false,
    riskTier: "R1",
    auditStatus: "restricted_by_permissions",
    execute: async () => ({
      data: {
        facilities: getPlatformStore().organisations.slice(0, 10),
        verifiedPrices: getRealDataRegistry().partnerPrices.slice(0, 10),
      },
    }),
  },
  {
    name: "get_admin_platform_overview",
    module: "Admin Control Centre",
    description: "Retrieve platform-wide organisation counts, audit events, and ad campaign review queue (restricted to admin/reviewer roles).",
    parameters: { type: "object", properties: {} },
    requiredScope: "admin_ops",
    requiresConfirmation: false,
    riskTier: "R2",
    auditStatus: "restricted_by_permissions",
    execute: async () => {
      const pStore = getPlatformStore();
      return {
        data: {
          organisationsCount: pStore.organisations.length,
          campaignsCount: pStore.campaigns.length,
          auditLogCount: getStore().auditLog.length,
          recentAudit: getStore().auditLog.slice(0, 8),
        },
      };
    },
  },
];

export function findAgentTool(name: string): AgentToolDefinition | undefined {
  return UNIVERSAL_AGENT_TOOLS.find((t) => t.name === name);
}

export function getCapabilityInventory() {
  return UNIVERSAL_AGENT_TOOLS.map((t) => ({
    name: t.name,
    module: t.module,
    description: t.description,
    requiredScope: t.requiredScope,
    requiredConsentId: t.requiredConsentId ?? null,
    requiresConfirmation: t.requiresConfirmation,
    riskTier: t.riskTier,
    auditStatus: t.auditStatus,
  }));
}

export function toGeminiFunctionTools(tools: AgentToolDefinition[]) {
  return tools.map((t) => ({
    type: "function" as const,
    name: t.name,
    description: t.description,
    parameters: t.parameters,
  }));
}
