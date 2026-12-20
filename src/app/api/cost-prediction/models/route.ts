import { NextResponse } from "next/server";
import { listCostModels } from "@/lib/intelligence/cost-ml";

export async function GET() {
  return NextResponse.json({ models: listCostModels() });
}
