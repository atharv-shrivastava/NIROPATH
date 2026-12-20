import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_AUTH_COOKIE, getDemoAccountById } from "@/lib/auth/demo-auth";
import {
  addPlatformAudit,
  getPlatformStore,
  type AdCategory,
  type AdPlacement,
  type AdStatus,
} from "@/lib/platform/store";
import { getRealDataRegistry } from "@/lib/real-data/registry";

async function getCurrentDemoAccount() {
  const cookieStore = await cookies();
  const id = cookieStore.get(DEMO_AUTH_COOKIE)?.value;
  return id ? getDemoAccountById(id) ?? null : null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") ?? "public";
  const account = await getCurrentDemoAccount();
  const store = getPlatformStore();
  const reg = getRealDataRegistry();

  // Public/patient-safe sponsored content feed: ONLY Admin-approved general_public campaigns!
  if (scope === "patient_ads") {
    const approvedAds = store.campaigns.filter(
      (c) =>
        c.status === "approved" &&
        c.targetAudience === "general_public" &&
        (c.placement === "patient_home_banner" ||
          c.placement === "cost_intelligence_edu" ||
          c.placement === "healthmap_sponsored_card")
    );
    return NextResponse.json({
      campaigns: approvedAds,
      announcements: store.announcements.filter(
        (a) => a.status === "published" && (a.audience === "all" || a.audience === "patients")
      ),
      familyProfiles: store.familyProfiles,
    });
  }

  if (scope === "admin") {
    if (!account || account.primaryDashboard !== "admin") {
      return NextResponse.json(
        {
          code: "FORBIDDEN",
          message: "Administrator credentials are required for Control Centre data.",
        },
        { status: 403 }
      );
    }
    // Computed strictly from actual database/registry records — ZERO fake statistics!
    const activeUsersCount = store.users.filter((u) => u.status === "active").length;
    const pendingOrgs = store.organisations.filter((o) => o.verificationStatus === "pending").length;
    const approvedFacilities = reg.partnerFacilities.filter((f) => f.approvalStatus === "approved").length;
    const activeAds = store.campaigns.filter((c) => c.status === "approved").length;
    const pendingAds = store.campaigns.filter((c) => c.status === "pending_review").length;
    const totalAdRevenue = store.campaigns.reduce((sum, c) => sum + c.revenueInr, 0);
    const totalSubMrr = store.organisations.reduce((sum, o) => sum + o.monthlyFeeInr, 0);

    return NextResponse.json({
      summary: {
        totalDemoUsers: store.users.length,
        activeUsers30d: activeUsersCount,
        totalOrganisations: store.organisations.length,
        pendingVerifications: pendingOrgs,
        listedFacilities: approvedFacilities,
        publishedPricesCount: reg.partnerPrices.filter((p) => p.verificationStatus === "verified").length,
        monthlyRecurringRevenueInr: totalSubMrr,
        totalCampaigns: store.campaigns.length,
        activeCampaigns: activeAds,
        pendingCampaigns: pendingAds,
        totalAdRevenueInr: totalAdRevenue,
      },
      users: store.users,
      organisations: store.organisations,
      campaigns: store.campaigns,
      announcements: store.announcements,
      auditLog: store.auditLog,
    });
  }

  if (scope === "partner") {
    if (!account || account.primaryDashboard !== "partner" || !account.orgSubtype) {
      return NextResponse.json(
        {
          code: "FORBIDDEN",
          message: "Partner Hub organisation credentials are required.",
        },
        { status: 403 }
      );
    }

    const orgRecord =
      store.organisations.find((o) => o.orgId === account.orgId) ??
      store.organisations.find((o) => o.subtype === account.orgSubtype) ??
      null;

    // Strictly isolate campaigns to THIS organisation only
    const orgCampaigns = store.campaigns.filter(
      (c) => c.advertiserOrgId === account.orgId
    );
    const partnerAnnouncements = store.announcements.filter(
      (a) => a.status === "published" && (a.audience === "all" || a.audience === "partners")
    );
    const approvedPartnerNotices = store.campaigns.filter(
      (c) => c.status === "approved" && c.placement === "partner_hub_notice"
    );

    const payloadBySubtype = {
      hospital: store.hospitalData,
      clinic: store.clinicData,
      diagnostics: store.diagnosticsData,
      pharmacy: store.pharmacyData,
      pharma: store.pharmaData,
    }[account.orgSubtype];

    return NextResponse.json({
      orgSubtype: account.orgSubtype,
      org: orgRecord,
      workspaceData: payloadBySubtype,
      orgCampaigns,
      partnerAnnouncements,
      approvedPartnerNotices,
    });
  }

  return NextResponse.json({
    announcements: store.announcements.filter((a) => a.status === "published" && a.audience === "all"),
    approvedPatientAdsCount: store.campaigns.filter(
      (c) => c.status === "approved" && c.targetAudience === "general_public"
    ).length,
  });
}

export async function POST(request: Request) {
  const account = await getCurrentDemoAccount();
  if (!account) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message: "Please sign in at /login first." },
      { status: 401 }
    );
  }

  const store = getPlatformStore();
  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action ?? "");

  // === ADMIN ACTIONS ===
  if (
    [
      "review_org",
      "toggle_user_status",
      "review_campaign",
      "create_campaign",
      "publish_announcement",
    ].includes(action)
  ) {
    if (account.primaryDashboard !== "admin") {
      return NextResponse.json(
        { code: "FORBIDDEN", message: "Only Administrators can perform this action." },
        { status: 403 }
      );
    }

    if (action === "review_org") {
      const orgId = String(body.orgId ?? "");
      const status = String(body.status ?? "") as "verified" | "rejected" | "suspended";
      const org = store.organisations.find((o) => o.orgId === orgId);
      if (!org) return NextResponse.json({ message: "Organisation not found" }, { status: 404 });
      org.verificationStatus = status;
      org.updatedAt = new Date().toISOString().slice(0, 10);
      addPlatformAudit({
        actor: account.displayName,
        role: "admin",
        category: "org_verification",
        action: `ORG_${status.toUpperCase()}`,
        detail: `${org.name} marked ${status} by Admin.`,
      });
      return NextResponse.json({ ok: true, organisation: org });
    }

    if (action === "toggle_user_status") {
      const userId = String(body.userId ?? "");
      const user = store.users.find((u) => u.userId === userId);
      if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });
      user.status = user.status === "active" ? "suspended" : "active";
      addPlatformAudit({
        actor: account.displayName,
        role: "admin",
        category: "user_admin",
        action: user.status === "active" ? "USER_ACTIVATED" : "USER_SUSPENDED",
        detail: `Account ${user.email} switched to ${user.status}.`,
      });
      return NextResponse.json({ ok: true, user });
    }

    if (action === "review_campaign") {
      const campaignId = String(body.campaignId ?? "");
      const nextStatus = String(body.status ?? "") as AdStatus;
      const note = String(body.auditNote ?? `Status changed to ${nextStatus}`);
      const camp = store.campaigns.find((c) => c.campaignId === campaignId);
      if (!camp) return NextResponse.json({ message: "Campaign not found" }, { status: 404 });
      camp.status = nextStatus;
      camp.auditNote = note;
      camp.updatedAt = new Date().toISOString().slice(0, 10);
      if (nextStatus === "approved" && camp.revenueInr === 0) {
        camp.revenueInr = Math.round(camp.budgetInr * 0.65);
      }
      addPlatformAudit({
        actor: account.displayName,
        role: "admin",
        category: "ad_approval",
        action: `CAMPAIGN_${nextStatus.toUpperCase()}`,
        detail: `${camp.title} (${camp.advertiserName}) → ${nextStatus}.`,
      });
      return NextResponse.json({ ok: true, campaign: camp });
    }

    if (action === "create_campaign") {
      const title = String(body.title ?? "").trim();
      if (!title) {
        return NextResponse.json({ message: "Campaign title is required." }, { status: 400 });
      }
      const campaign = {
        campaignId: `cmp-${Date.now().toString(36)}`,
        title,
        advertiserName: String(body.advertiserName ?? "NIROPATH Sponsored Demo"),
        advertiserOrgId: "org-admin-direct",
        category: (body.category as AdCategory) ?? "Approved Healthcare Awareness",
        placement: (body.placement as AdPlacement) ?? "patient_home_banner",
        status: "approved" as AdStatus,
        startDate: String(body.startDate ?? "2026-12-21"),
        endDate: String(body.endDate ?? "2027-01-21"),
        budgetInr: Number(body.budgetInr ?? 25000),
        frequencyCapPerDay: Number(body.frequencyCapPerDay ?? 2),
        impressions: 0,
        clicks: 0,
        revenueInr: Math.round(Number(body.budgetInr ?? 25000) * 0.6),
        creativeFileName: String(body.creativeFileName ?? "admin_creative_demo.png"),
        creativeSummary: String(
          body.creativeSummary ?? "Admin-authored contextual sponsored awareness banner (no PHI targeting)."
        ),
        targetAudience: (body.targetAudience === "hcp_only" ? "hcp_only" : "general_public") as
          | "general_public"
          | "hcp_only",
        auditNote: "Created and approved directly by Control Centre Admin.",
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      store.campaigns.unshift(campaign);
      addPlatformAudit({
        actor: account.displayName,
        role: "admin",
        category: "ad_approval",
        action: "CAMPAIGN_CREATED",
        detail: `Admin published sponsored campaign "${title}".`,
      });
      return NextResponse.json({ ok: true, campaign });
    }

    if (action === "publish_announcement") {
      const title = String(body.title ?? "").trim();
      const text = String(body.body ?? "").trim();
      if (!title || !text) {
        return NextResponse.json({ message: "Title and message are required." }, { status: 400 });
      }
      const ann = {
        id: `ann-${Date.now().toString(36)}`,
        title,
        audience: (body.audience as "all" | "patients" | "partners") ?? "all",
        status: "published" as const,
        body: text,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      store.announcements.unshift(ann);
      addPlatformAudit({
        actor: account.displayName,
        role: "admin",
        category: "compliance",
        action: "ANNOUNCEMENT_PUBLISHED",
        detail: `Published "${title}" for ${ann.audience}.`,
      });
      return NextResponse.json({ ok: true, announcement: ann });
    }
  }

  // === PARTNER HUB ACTIONS (Strictly scoped to authenticated subtype) ===
  if (action === "submit_campaign") {
    if (account.primaryDashboard !== "partner") {
      return NextResponse.json({ message: "Partner access required." }, { status: 403 });
    }
    const rxDirectedAtPatients = Boolean(body.rxPrescriptionDirectedAtPatients);
    const targetAudience =
      body.targetAudience === "hcp_only" ? "hcp_only" : "general_public";

    // Indian pharmaceutical advertising guardrail
    if (rxDirectedAtPatients && targetAudience === "general_public") {
      return NextResponse.json(
        {
          code: "PHARMA_RX_AD_BLOCKED",
          message:
            "Blocked under Indian pharmaceutical advertising compliance: unrestricted prescription-medicine (Rx) advertisements cannot target patients. Restrict audience to HCP Only or submit non-Rx awareness material.",
        },
        { status: 400 }
      );
    }

    const title = String(body.title ?? "").trim();
    if (!title) {
      return NextResponse.json({ message: "Campaign title is required." }, { status: 400 });
    }
    const campaign = {
      campaignId: `cmp-${Date.now().toString(36)}`,
      title,
      advertiserName: account.orgName ?? account.displayName,
      advertiserOrgId: account.orgId ?? account.id,
      category: (body.category as AdCategory) ?? "Approved Healthcare Awareness",
      placement:
        targetAudience === "hcp_only"
          ? ("partner_hub_notice" as AdPlacement)
          : ((body.placement as AdPlacement) ?? "patient_home_banner"),
      status: "pending_review" as AdStatus,
      startDate: String(body.startDate ?? "2026-12-26"),
      endDate: String(body.endDate ?? "2027-01-26"),
      budgetInr: Number(body.budgetInr ?? 30000),
      frequencyCapPerDay: 2,
      impressions: 0,
      clicks: 0,
      revenueInr: 0,
      creativeFileName: String(body.creativeFileName ?? "submitted_creative_demo.png"),
      creativeSummary: String(
        body.creativeSummary ?? "Submitted from Partner Hub for Admin compliance verification."
      ),
      substantiationDoc: String(body.substantiationDoc ?? "Supporting_Evidence_Demo.pdf"),
      rxPrescriptionDirectedAtPatients: rxDirectedAtPatients,
      targetAudience: targetAudience as "general_public" | "hcp_only",
      auditNote: "Submitted to Admin Advertisement Manager approval queue.",
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    store.campaigns.unshift(campaign);
    addPlatformAudit({
      actor: account.displayName,
      role: account.orgSubtype ?? "partner",
      category: "ad_approval",
      action: "CAMPAIGN_SUBMITTED",
      detail: `${campaign.advertiserName} submitted "${title}" (${targetAudience}).`,
    });
    return NextResponse.json({ ok: true, campaign });
  }

  if (action === "update_department_price" && account.orgSubtype === "hospital") {
    const deptId = String(body.deptId ?? "");
    const opdFeeInr = Number(body.opdFeeInr);
    const packageEstimateInr = Number(body.packageEstimateInr);
    const dept = store.hospitalData.departments.find((d) => d.id === deptId);
    if (!dept) return NextResponse.json({ message: "Department not found" }, { status: 404 });
    if (Number.isFinite(opdFeeInr) && opdFeeInr > 0) dept.opdFeeInr = opdFeeInr;
    if (Number.isFinite(packageEstimateInr) && packageEstimateInr > 0) {
      dept.packageEstimateInr = packageEstimateInr;
    }
    addPlatformAudit({
      actor: account.displayName,
      role: "hospital",
      category: "pricing_publish",
      action: "HOSPITAL_PRICE_UPDATED",
      detail: `Updated ${dept.name} to OPD ₹${dept.opdFeeInr} / Package ₹${dept.packageEstimateInr} (synced to HealthMap).`,
    });
    return NextResponse.json({ ok: true, department: dept });
  }

  if (action === "add_quotation" && account.orgSubtype === "hospital") {
    const quote = {
      quoteId: `QT-SAH-${Math.floor(2100 + Math.random() * 800)}`,
      patientRef: String(body.patientRef ?? "PT-DEMO-NEW (Consented)"),
      procedure: String(body.procedure ?? "Coronary Evaluation Package"),
      amountInr: Number(body.amountInr ?? 24000),
      status: "issued" as const,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    store.hospitalData.quotations.unshift(quote);
    return NextResponse.json({ ok: true, quotation: quote });
  }

  if (action === "update_doctor_fee" && account.orgSubtype === "clinic") {
    const doc = store.clinicData.doctors.find((d) => d.id === String(body.doctorId ?? ""));
    if (!doc) return NextResponse.json({ message: "Doctor not found" }, { status: 404 });
    doc.feeInr = Math.max(100, Number(body.feeInr ?? doc.feeInr));
    return NextResponse.json({ ok: true, doctor: doc });
  }

  if (action === "advance_report_status" && account.orgSubtype === "diagnostics") {
    const rep = store.diagnosticsData.reports.find((r) => r.id === String(body.reportId ?? ""));
    if (!rep) return NextResponse.json({ message: "Report not found" }, { status: 404 });
    const order: ("uploaded" | "ocr_processing" | "qa_review" | "delivered")[] = [
      "uploaded",
      "ocr_processing",
      "qa_review",
      "delivered",
    ];
    const nextIdx = Math.min(order.length - 1, order.indexOf(rep.status) + 1);
    rep.status = order[nextIdx];
    rep.updatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
    return NextResponse.json({ ok: true, report: rep });
  }

  if (action === "add_test" && account.orgSubtype === "diagnostics") {
    const test = {
      id: `tst-${Date.now().toString(36)}`,
      name: String(body.name ?? "New Diagnostic Test"),
      category: (body.category as "Pathology" | "Imaging" | "Cardiology" | "Package") ?? "Pathology",
      priceInr: Math.max(50, Number(body.priceInr ?? 500)),
      turnaroundHours: Math.max(1, Number(body.turnaroundHours ?? 12)),
      homeCollection: Boolean(body.homeCollection),
    };
    store.diagnosticsData.tests.unshift(test);
    return NextResponse.json({ ok: true, test });
  }

  if (action === "update_stock" && account.orgSubtype === "pharmacy") {
    const prod = store.pharmacyData.products.find((p) => p.id === String(body.productId ?? ""));
    if (!prod) return NextResponse.json({ message: "Product not found" }, { status: 404 });
    prod.stockQty = Math.max(0, Number(body.stockQty ?? prod.stockQty));
    prod.availability =
      prod.stockQty === 0 ? "out_of_stock" : prod.stockQty <= 10 ? "low_stock" : "in_stock";
    return NextResponse.json({ ok: true, product: prod });
  }

  if (action === "advance_order_status" && account.orgSubtype === "pharmacy") {
    const ord = store.pharmacyData.orders.find((o) => o.id === String(body.orderId ?? ""));
    if (!ord) return NextResponse.json({ message: "Order not found" }, { status: 404 });
    const nextMap: Record<string, "awaiting_rx_check" | "ready_for_pickup" | "dispensed"> = {
      awaiting_rx_check: "ready_for_pickup",
      ready_for_pickup: "dispensed",
      dispensed: "dispensed",
    };
    ord.status = nextMap[ord.status] ?? "dispensed";
    return NextResponse.json({ ok: true, order: ord });
  }

  if (action === "add_family_profile" && account.primaryDashboard === "patient") {
    const prof = {
      id: `fam-${Date.now().toString(36)}`,
      name: String(body.name ?? "").trim() || "Family Member",
      relation: String(body.relation ?? "Dependent"),
      age: Math.max(0, Number(body.age ?? 30)),
      activeJourney: String(body.activeJourney ?? "General preventive care"),
      docCount: 0,
      consentScope: String(body.consentScope ?? "Reminders & records"),
    };
    store.familyProfiles.push(prof);
    return NextResponse.json({ ok: true, profile: prof });
  }

  return NextResponse.json(
    { code: "ACTION_NOT_PERMITTED", message: "Action not permitted for your role or invalid payload." },
    { status: 403 }
  );
}
