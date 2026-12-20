import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function GET() {
  return NextResponse.json({
    schemes: getStore().schemes,
    disclaimer: "Reference guidance only — official eligibility always requires government/hospital desk verification.",
  });
}
