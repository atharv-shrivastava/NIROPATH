import { NextResponse } from "next/server";
import { getRealDataRegistry } from "@/lib/real-data/registry";
import { OFFICIAL_EXTERNAL_URLS } from "@/lib/real-data/types";

export async function GET() {
  const reg = getRealDataRegistry();
  return NextResponse.json({
    officialPortalUrl: OFFICIAL_EXTERNAL_URLS.pmjayHemSearch,
    publicApiAvailable: false,
    status: "source_linked_verification_workflow",
    records: reg.pmjayReferences,
    disclaimer:
      "The public PM-JAY HEM search portal does not provide an unrestricted open REST API. NIROPATH never scrapes restricted portals or labels a hospital PM-JAY empanelled without verified evidence.",
  });
}
