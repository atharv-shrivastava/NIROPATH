import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function GET() {
  const store = getStore();
  return NextResponse.json({ schemes: store.schemes });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    hasAyushmanCard?: boolean;
    hasRationCard?: boolean;
    hasCghsCard?: boolean;
  };
  const store = getStore();

  store.schemes = store.schemes.map((s) => {
    if (s.schemeId === "scheme-pmjay") {
      return {
        ...s,
        eligibilityStatus: body.hasAyushmanCard
          ? "official_confirmation_required"
          : "more_information_required",
      };
    }
    if (s.schemeId === "scheme-mjpjay") {
      return {
        ...s,
        eligibilityStatus: body.hasRationCard
          ? "likely_match"
          : "more_information_required",
      };
    }
    if (s.schemeId === "scheme-cghs") {
      return {
        ...s,
        eligibilityStatus: body.hasCghsCard
          ? "official_confirmation_required"
          : "not_matched_by_entered_criteria",
      };
    }
    return s;
  });

  return NextResponse.json({ schemes: store.schemes });
}
