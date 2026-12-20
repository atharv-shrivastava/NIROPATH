import { NextResponse } from "next/server";
import { getRealDataRegistry } from "@/lib/real-data/registry";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const f = getRealDataRegistry().partnerFacilities.find((p) => p.facilityId === id);
  if (!f) {
    return NextResponse.json(
      {
        message:
          "Facility detail not found in local verified registry. OSM facilities are returned dynamically via /api/location/nearby.",
      },
      { status: 404 }
    );
  }
  return NextResponse.json({ facility: f });
}
