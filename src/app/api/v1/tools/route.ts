import { envelopeOk } from "@/lib/backend/envelope";
import { GOVERNED_TOOL_REGISTRY } from "@/lib/backend/tool-registry";

export async function GET() {
  return envelopeOk({
    total_tools: GOVERNED_TOOL_REGISTRY.length,
    tools: GOVERNED_TOOL_REGISTRY,
    policy_note: "All AI actions invoke the same governed domain services used by the UI.",
  });
}
