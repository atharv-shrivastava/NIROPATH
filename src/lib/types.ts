export type UserRole =
  | "patient"
  | "caregiver"
  | "provider_staff"
  | "provider_admin"
  | "platform_reviewer"
  | "platform_admin";

export type AppLanguage = "en" | "hi" | "hinglish";

export type SourceType =
  | "official"
  | "provider_supplied"
  | "user_uploaded"
  | "model_inferred"
  | "synthetic";

export type AmountType =
  | "billed_amount"
  | "package_rate"
  | "provider_quote"
  | "estimate";

export type VerificationStatus =
  | "verified"
  | "provisional"
  | "unverified"
  | "stale";

export interface ProvenanceMeta {
  sourceName: string;
  sourceType: SourceType;
  retrievedAt: string;
  effectiveDate?: string;
  verificationStatus: VerificationStatus;
  isSynthetic: boolean;
}

export interface ProviderCard {
  providerId: string;
  name: string;
  providerType: "Hospital" | "Clinic" | "Diagnostics" | "Pharmacy" | "Home Collection";
  address: string;
  city: string;
  services: string[];
  specialties: string[];
  distance: number; // km
  availabilityStatus: "slots_available" | "contact_to_confirm" | "not_live";
  availableSlots?: string[];
  verificationStatus: VerificationStatus;
  sourceUpdatedAt: string;
  provenance: ProvenanceMeta;
  priceRange: {
    low: number;
    high: number;
    amountType: AmountType;
    procedure: string;
  };
  schemeEmpanelment: {
    schemes: string[];
    status: "empanelled_verified" | "unverified" | "not_empanelled";
  };
  abdmConnected: boolean;
  abdmStatusDate: string;
  coordinates: { lat: number; lng: number; xPct: number; yPct: number };
  isSponsored?: boolean;
  qualityEvidence?: string;
  emergencyCapable?: boolean;
  contactPhone: string;
}

export interface CostLineItem {
  id: string;
  category:
    | "Consultation"
    | "Diagnostics"
    | "Procedure"
    | "Medication"
    | "Implant/Consumables"
    | "Room"
    | "Follow-up"
    | "Other";
  label: string;
  low: number;
  expected: number;
  high: number;
  amountType: AmountType;
  notes?: string;
}

export interface CostEstimateCard {
  estimateId: string;
  procedure: string;
  facility: string;
  location: string;
  roomCategory: string;
  currency: "INR";
  low: number;
  expected: number;
  high: number;
  amountType: AmountType;
  confidenceLabel: string;
  evidenceStrength: "adequate" | "limited_data" | "insufficient_evidence";
  lineItems: CostLineItem[];
  inclusions: string[];
  exclusions: string[];
  caps: string[];
  assumptions: string[];
  unknowns: string[];
  drivers: { factor: string; impact: string }[];
  sourceRefs: ProvenanceMeta[];
  generatedAt: string;
  indicativeFlag: boolean;
  stale: boolean;
  providerConfirmed: boolean;
}

export type SchemeEligibilityStatus =
  | "likely_match"
  | "more_information_required"
  | "not_matched_by_entered_criteria"
  | "official_confirmation_required";

export interface SchemeStatusCard {
  schemeId: string;
  schemeName: string;
  ruleVersion: string;
  eligibilityStatus: SchemeEligibilityStatus;
  packageCode: string;
  packageName: string;
  officialRate: number;
  effectiveVersionDate: string;
  providerEmpanelmentStatus: "empanelled_verified" | "pending_verification" | "not_empanelled";
  abdmStatus: "connected_verified" | "sandbox_only" | "not_verified";
  abdmStatusDate: string;
  evidenceSource: ProvenanceMeta;
  verifiedAt: string;
  oopPrivateEstimate: number;
  oopSchemeScenario: number;
  assumptions: string[];
  exclusions: string[];
  documentsRequired: string[];
  verificationQuestions: string[];
  userActions: string[];
}

export interface ExtractedField {
  key: string;
  label: string;
  value: string;
  unit?: string;
  referenceRange?: string;
  confidence: number; // 0-1
  sourcePage: number;
  sourceRegion: string;
  correctedBy?: string;
  correctedAt?: string;
}

export interface DocumentJob {
  documentId: string;
  fileName: string;
  type: "report" | "prescription" | "quotation" | "invoice" | "other";
  status: "queued" | "processing" | "ready" | "needs_review" | "failed";
  processingProgress: number;
  pageCount: number;
  uploadedAt: string;
  extractedFields: ExtractedField[];
  fieldConfidence: number;
  redactionStatus: "none" | "pii_masked" | "user_redacted";
  originalFileAvailable: boolean;
  sourceType: SourceType;
  isSynthetic: boolean;
  summary?: {
    patientFriendlySummary: string;
    keyMeasurements: { name: string; value: string; unit: string; referenceRange: string; date: string; lowConfidence?: boolean }[];
    generalExplanation: string;
    referenceSource: string;
    disclaimer: string;
  };
  retentionDisclosure: string;
}

export type ReconciliationClassification =
  | "Matched"
  | "Changed amount/quantity"
  | "Additional item"
  | "Missing expected item"
  | "Arithmetic issue"
  | "Unclear mapping"
  | "Explained difference"
  | "Unresolved";

export interface LineItemRecord {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  tax: number;
  discount: number;
  amount: number;
  confidence?: number;
  sourcePage?: number;
}

export interface ReconciliationLineMatch {
  matchId: string;
  quoteItem?: LineItemRecord;
  invoiceItem?: LineItemRecord;
  classification: ReconciliationClassification;
  varianceAmount: number;
  note: string;
  providerExplanation?: {
    actor: string;
    timestamp: string;
    explanation: string;
    attachmentName?: string;
  };
}

export interface ClarificationRequest {
  clarificationId: string;
  reportId: string;
  createdAt: string;
  createdBy: string;
  status: "draft" | "sent" | "provider_replied" | "resolved" | "escalated";
  recipientProvider: string;
  itemIds: string[];
  messageText: string;
  receiptId?: string;
}

export interface ReconciliationReport {
  reportId: string;
  quoteId: string;
  quoteVersion: string;
  quoteDate: string;
  providerName: string;
  episodeTitle: string;
  invoiceId: string;
  invoiceFileName: string;
  invoiceDate: string;
  quotedTotal: number;
  invoiceTotal: number;
  variance: number;
  variancePercentage: number;
  matchedAmount: number;
  additionsAmount: number;
  removedAmount: number;
  changedQuantitiesAmount: number;
  unresolvedAmount: number;
  lineMatches: ReconciliationLineMatch[];
  unmatchedItems: LineItemRecord[];
  classifications: Record<ReconciliationClassification, number>;
  reviewState: "in_review" | "clarification_sent" | "provider_responded" | "resolved" | "escalated";
  clarifications: ClarificationRequest[];
  timeline: { timestamp: string; actor: string; event: string }[];
  isSynthetic: boolean;
}

export type ActionRiskLevel =
  | "read_only"
  | "internal_write"
  | "external_consequential"
  | "high_risk_disallowed";

export interface AssistantAction {
  actionId: string;
  toolName: string;
  status: "in_progress" | "awaiting_confirmation" | "success" | "partial_success" | "failed" | "blocked";
  riskLevel: ActionRiskLevel;
  permissionState: "granted" | "needs_confirmation" | "denied" | "delegation_required";
  confirmationRequired: boolean;
  resultRef?: string;
  errorCode?: string;
  summary: string;
  target?: string;
  dataDisclosure?: string;
  irreversibleEffects?: string;
  payload?: unknown;
}

export interface ConsentReceipt {
  consentId: string;
  purpose: string;
  dataCategories: string[];
  recipient: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt?: string;
  version: string;
}

export interface CarePlanMilestone {
  id: string;
  title: string;
  type: "Consultation" | "Tests" | "Referral" | "Procedure" | "Follow-up";
  targetDate: string;
  status: "completed" | "scheduled" | "pending" | "overdue";
  prerequisiteIds?: string[];
  owner: string;
}

export interface ExpenseLedgerEntry {
  id: string;
  title: string;
  bucket: "planned" | "quoted" | "actual";
  amount: number;
  date: string;
  source: string;
  status: string;
}

export interface CarePlan {
  planId: string;
  treatmentService: string;
  status: "active" | "draft" | "completed";
  targetDates: string;
  totalIndicativeBudget: number;
  sourceEstimateId?: string;
  owner: string;
  milestones: CarePlanMilestone[];
  expenses: ExpenseLedgerEntry[];
  reminders: {
    id: string;
    title: string;
    datetime: string;
    channel: "in-app" | "email" | "sms";
    timezone: string;
    permissionGranted: boolean;
  }[];
  delegates: {
    name: string;
    relationship: string;
    scope: string[];
    active: boolean;
  }[];
  history: { timestamp: string; actor: string; change: string }[];
}

export interface BookingRecord {
  bookingReference: string;
  providerId: string;
  providerName: string;
  service: string;
  slot: string;
  feeEstimate: number;
  cancellationTerms: string;
  status: "confirmed" | "cancelled";
  createdAt: string;
  bookedBy: string;
  forPatient: string;
}

export type SpokenResponseMode =
  | "always"
  | "voice_only"
  | "text_only"
  | "same_as_input"
  | "preferred_language";

export interface SessionState {
  sessionId: string;
  userId: string;
  userName: string;
  role: UserRole;
  actingOnBehalfOf?: {
    patientId: string;
    patientName: string;
    permittedTasks: string[];
  };
  sessionExpiresAt: string;
  language: AppLanguage;
  spokenResponseMode: SpokenResponseMode;
  codeSwitchingEnabled: boolean;
  sharedDeviceMode: boolean;
  reducedMotionOverride: boolean;
  highContrast: boolean;
  orbit2DMode: boolean;
  onboardingCompleted: boolean;
  consents: ConsentReceipt[];
}

export interface ApiErrorContract {
  code: string;
  message: string;
  retriable: boolean;
  traceId: string;
}

export type AnalyticsEventName =
  | "orbit_node_opened"
  | "assistant_message_submitted"
  | "voice_input_started"
  | "voice_input_completed"
  | "voice_input_failed"
  | "language_switched"
  | "ai_tool_started"
  | "ai_tool_completed"
  | "ai_tool_failed"
  | "estimate_viewed"
  | "source_details_opened"
  | "provider_compared"
  | "scheme_status_viewed"
  | "document_uploaded"
  | "extraction_corrected"
  | "reconciliation_created"
  | "clarification_sent"
  | "consent_granted"
  | "consent_revoked"
  | "emergency_mode_opened";

export interface AnalyticsEvent {
  eventId: string;
  name: AnalyticsEventName;
  timestamp: string;
  route: string;
  role: UserRole;
  meta: Record<string, string | number | boolean>;
}
