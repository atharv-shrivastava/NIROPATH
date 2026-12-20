import { NextResponse } from "next/server";
import { OFFICIAL_EXTERNAL_URLS } from "@/lib/real-data/types";

export async function GET() {
  return NextResponse.json({
    schedules: [
      {
        scheduleId: "ref-cghs-2025",
        name: "CGHS Approved Rates for Treatment & Investigative Procedures",
        publisher: "DGHS / MoHFW (Government of India)",
        officialUrl: OFFICIAL_EXTERNAL_URLS.cghsApprovedRates,
        importedRows: 0,
        status: "reference_link_only",
        limitationNote:
          "Government reference schedule only — NOT automatically the current market price at private hospitals. No fabricated rates are seeded.",
      },
      {
        scheduleId: "ref-pmjay-hbp",
        name: "PM-JAY Hospital Engagement Module & Package Reference",
        publisher: "National Health Authority (India)",
        officialUrl: OFFICIAL_EXTERNAL_URLS.pmjayHemSearch,
        importedRows: 0,
        status: "reference_link_only",
        limitationNote:
          "Official government scheme packages require authorised import or hospital desk confirmation.",
      },
    ],
    message:
      "When no provider-submitted price or imported official tariff exists, NIROPATH displays 'Price not published by provider.'",
  });
}
