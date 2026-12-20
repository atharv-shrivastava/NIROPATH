"use client";

import React from "react";
import { UniversalAssistant } from "@/components/assistant/UniversalAssistant";

export default function AssistantPage() {
  return (
    <div className="fixed inset-0 z-40 flex h-[100dvh] w-screen flex-col">
      <UniversalAssistant variant="page" />
    </div>
  );
}
