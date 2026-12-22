import type { DateStr, Ts } from "./time";
import type { Config } from "./config";
import type { LadderTier } from "./ladder";

export type Slot = "breakfast" | "lunch" | "dinner";
export const SLOTS: Slot[] = ["breakfast", "lunch", "dinner"];

export type Mode = "dine_in" | "pickup" | "provider_delivery" | "swiggy_delivery" | "doorstep";
export const MODES: Mode[] = ["dine_in", "pickup", "provider_delivery", "swiggy_delivery", "doorstep"];

export type DietType = "pure_veg" | "veg_dairy" | "eggetarian" | "non_veg" | "vegan" | "jain";

/** Meal and add-on lifecycle. Forecast = within the forecast window but still non-binding. */
export type MealStatus =
  | "planned"
  | "forecast"
  | "locked"
  | "preparing"
  | "dispatched"
  | "delivered"
  | "redeemed"
  | "skipped"
  | "cancelled"
  | "refunded";

export type RedemptionType = "OTP" | "QR" | "NO_SHOW" | "TIMEOUT";
export type AttributionSource = "provider_brought" | "swiggy_acquired";
export type PassStatus = "active" | "expired" | "cancelled" | "terminated_fault";
export type OfferStatus = "not_available" | "waitlist" | "live" | "watch" | "closed_to_new" | "dormant";
export type HoldType = "holiday" | "institution" | "exceptional";

export interface Student {
  id: string;
  name: string;
  phone: string;
  college: string;
  dietType: DietType;
  allergens: string[];
  exclusions: string[];
  /** If true, "may contain" allergens are also blocked. */
  strictAllergens: boolean;
  /** Standing consent: auto-switch to the compatible standard thali if the chosen meal is unavailable. */
  standingConsent: boolean;
  dropPointId: string;
  clusterId: string;
  verified: boolean;
  guestBudget: number;
  goodwillRestoreDates: DateStr[];
}

export interface Provider {
  id: string;
  name: string;
  tagline: string;
  area: string;
  kitchenType: "pure_veg" | "mixed";
  kitchenNote: string;
  cuisine: string;
  /** Sample placeholder. FSSAI verification is unverified [U] in this prototype. */
  fssaiNo: string;
  fssaiStatus: "unverified";
  rating: number;
  ratingCount: number;
  ownDelivery: boolean;
  providerDeliveryFee: number;
  dineIn: boolean;
  pickup: boolean;
  slots: Slot[];
  basePrice: Partial<Record<Slot, number>>;
  capacity: Partial<Record<Slot, number>>;
  guestCapacity: Partial<Record<Slot, number>>;
  tempAttestation: boolean;
  image: string;
  openSince: string;
  subscribersApprox: number;
  features: string[];
}

export interface Variant {
  id: string;
  providerId: string;
  slot: Slot;
  name: string;
  description: string;
  isStandard: boolean;
  premium: number;
  containsMeat: boolean;
  containsEgg: boolean;
  containsDairy: boolean;
  veganOk: boolean;
  jainOk: boolean;
  allergensContains: string[];
  allergensMay: string[];
  ingredients: string[];
  minQty: number;
  image: string;
  available: boolean;
}

export interface Addon {
  id: string;
  providerId: string;
  name: string;
  detail: string;
  price: number;
  tempSensitive: boolean;
  containsEgg: boolean;
  containsDairy: boolean;
  containsMeat: boolean;
  veganOk: boolean;
  jainOk: boolean;
  allergensContains: string[];
  allergensMay: string[];
  image: string;
  available: boolean;
}

export interface MenuDay {
  dish: string;
  variantIds: string[];
}
/** menu[providerId][slot][dow] */
export type MenuTable = Record<string, Partial<Record<Slot, Record<number, MenuDay>>>>;

export interface Cluster {
  id: string;
  name: string;
  area: string;
  dropPoints: { id: string; name: string }[];
}

export interface ClusterOffer {
  id: string;
  clusterId: string;
  providerId: string;
  slot: Slot;
  status: OfferStatus;
  preRegistered: number;
  /** Optional per-offer override of the activation threshold. */
  thresholdOverride?: number;
  note?: string;
}

export interface Lot {
  id: string;
  size: number;
  unitPrice: number;
  paid: number;
  validityDays: number;
  ladder: LadderTier[];
  purchasedAt: Ts;
  /** Which checkout group paid for this lot. */
  groupId: string;
}

export interface Pass {
  id: string;
  studentId: string;
  providerId: string;
  slot: Slot;
  startDate: DateStr;
  endDate: DateStr;
  status: PassStatus;
  lots: Lot[];
  defaultMode: Mode;
  defaultVariantId: string;
  weeklyPattern: number[];
  source: AttributionSource;
  offerId?: string;
  deliveryFeeLocked: number;
  providerDeliveryFeeLocked: number;
  /** Credits redeemed before the dataset window (history summary). */
  priorRedeemed: number;
  recurringAddonIds: string[];
  faultCount: number;
  /** Fee accrued under the first-plan acquisition fee cap. */
  firstPlanFeeAccrued: number;
  isFirstPlan: boolean;
  purchasedAt: Ts;
  closedAt?: Ts;
  closeSummary?: CloseSummary;
  graceUsed: boolean;
  /** Validity extension days from holds and fault (never negative). */
  extensionDays: number;
}

export interface CloseSummary {
  kind: "expiry" | "student_cancel" | "cooling_off" | "fault_termination" | "institution_break";
  paid: number;
  consumed: number;
  restoredFaults: number;
  consumptionCharge: number;
  refund: number;
  trueUp: number;
  at: Ts;
}

export interface Meal {
  id: string;
  passId: string;
  studentId: string;
  providerId: string;
  slot: Slot;
  date: DateStr;
  variantId: string;
  mode: Mode;
  status: MealStatus;
  premiumPaid: number;
  cutoffAt: Ts;
  lotId?: string;
  redemption?: { type: RedemptionType; at: Ts };
  remedy?: "restored" | "refunded";
  sharedTo?: string;
  movedTo?: string;
  note?: string;
  /** How the meal got to its status, for audit. */
  skippedBy?: "student" | "hold" | "reschedule" | "substitution";
  holdId?: string;
  otp?: string;
}

export interface AddonInstance {
  id: string;
  mealId: string;
  addonId: string;
  providerId: string;
  qty: number;
  price: number;
  status: MealStatus;
  cancelledBy?: "skip" | "hold" | "fault" | "unavailable" | "reschedule" | "student";
  recurring: boolean;
}

export interface Hold {
  id: string;
  passId: string;
  type: HoldType;
  from: DateStr;
  to: DateStr;
  reason: string;
  autoSkippedMealIds: string[];
  extensionDays: number;
  status: "active" | "completed";
  createdAt: Ts;
}

export interface SubstitutionRequest {
  id: string;
  mealId: string;
  studentId: string;
  originalVariantId: string;
  reason: string;
  alternatives: string[];
  materialConsentNeeded: boolean;
  status: "pending" | "accepted" | "declined" | "auto_skipped" | "auto_cancelled" | "auto_switched";
  createdAt: Ts;
  resolvedAt?: Ts;
  chosenVariantId?: string;
}

export interface GuestOrder {
  id: string;
  studentId: string;
  providerId: string;
  slot: Slot;
  date: DateStr;
  variantId: string;
  mode: Mode;
  price: number;
  fee: number;
  status: MealStatus;
  linkedSkippedMealId?: string;
  cutoffAt: Ts;
  createdAt: Ts;
}

export interface ShareTransfer {
  id: string;
  mealId: string;
  fromStudentId: string;
  toStudentId: string;
  status: "requested" | "accepted" | "completed" | "declined" | "expired";
  createdAt: Ts;
  dietAcknowledged: boolean;
}

export interface CheckoutGroup {
  id: string;
  studentId: string;
  passIds: string[];
  lines: { passId: string; providerId: string; slot: Slot; amount: number }[];
  total: number;
  paidAt: Ts;
  paymentRef: string;
  status: "paid" | "partially_refunded";
}

export type LedgerType =
  | "PURCHASE"
  | "PLAN"
  | "SKIP"
  | "UNSKIP"
  | "LOCK"
  | "REDEEM"
  | "RESTORE"
  | "HOLD_SKIP"
  | "EXPIRE"
  | "TRUEUP"
  | "REFUND";

export interface LedgerEntry {
  id: string;
  key: string;
  ts: Ts;
  passId: string;
  mealId?: string;
  type: LedgerType;
  qty: number;
  amount: number;
  note?: string;
}

export interface SettlementLine {
  id: string;
  key: string;
  providerId: string;
  passId?: string;
  mealId?: string;
  guestOrderId?: string;
  kind: "meal" | "addon" | "guest" | "true_up" | "provider_delivery_fee";
  gross: number;
  fee: number;
  net: number;
  createdAt: Ts;
  eligibleOn: DateStr;
}

export interface FeeCharge {
  id: string;
  key: string;
  mealId: string;
  passId: string;
  kind: "swiggy_delivery" | "provider_delivery" | "doorstep";
  amount: number;
  status: "charged" | "refunded";
}

export interface RefundEntry {
  id: string;
  key: string;
  studentId: string;
  passId?: string;
  mealId?: string;
  kind:
    | "unused_credit"
    | "cooling_off"
    | "fault_termination"
    | "addon"
    | "premium"
    | "delivery_fee"
    | "guest"
    | "payment_failed_line";
  amount: number;
  at: Ts;
  note?: string;
}

export interface BackupCoupon {
  id: string;
  key: string;
  studentId: string;
  mealId: string;
  value: number;
  fundedBy: "provider" | "swiggy";
  status: "issued" | "used";
}

export interface HistoryDay {
  providerId: string;
  date: DateStr;
  meals: number;
  gross: number;
  fee: number;
  net: number;
}

export interface EventLog {
  id: string;
  ts: Ts;
  type: string;
  text: string;
  mealId?: string;
  studentId?: string;
  providerId?: string;
}

export interface McpCallLog {
  id: string;
  ts: Ts;
  server: "food" | "instamart";
  tool: string;
  mode: "live" | "mock";
  ok: boolean;
  note?: string;
}

export interface AppState {
  version: number;
  clock: Ts;
  seq: number;
  config: Config;
  students: Record<string, Student>;
  providers: Record<string, Provider>;
  variants: Record<string, Variant>;
  addonCatalog: Record<string, Addon>;
  menu: MenuTable;
  clusters: Record<string, Cluster>;
  offers: Record<string, ClusterOffer>;
  passes: Record<string, Pass>;
  meals: Record<string, Meal>;
  addons: Record<string, AddonInstance>;
  holds: Record<string, Hold>;
  substitutions: Record<string, SubstitutionRequest>;
  guestOrders: Record<string, GuestOrder>;
  shares: Record<string, ShareTransfer>;
  groups: Record<string, CheckoutGroup>;
  ledger: LedgerEntry[];
  settlements: SettlementLine[];
  feeCharges: FeeCharge[];
  refunds: RefundEntry[];
  coupons: BackupCoupon[];
  history: HistoryDay[];
  events: EventLog[];
  mcpCalls: McpCallLog[];
  /** Idempotency keys -> stored command result summary. */
  idem: Record<string, unknown>;
  /** The student currently using the phone UI. */
  activeStudentId: string;
  activeProviderId: string;
}

export type CommandError = { code: string; message: string; details?: Record<string, unknown> };
export type CommandResult<T = unknown> =
  | { ok: true; data: T; replayed?: boolean }
  | { ok: false; error: CommandError };
