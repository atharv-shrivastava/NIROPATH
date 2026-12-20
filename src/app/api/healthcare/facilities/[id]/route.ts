import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const f = getStore().providers.find((p) => p.providerId === id);
  if (!f) return NextResponse.json({ message: "Facility not found." }, { status: 404 });
  return NextResponse.json({ facility: f });
}
