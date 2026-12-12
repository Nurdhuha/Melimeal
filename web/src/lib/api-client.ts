import type {
  ClinicalAssessmentDTO,
  ConsultMessageDTO,
  MealPlanResponse,
  ProfilePayload,
  ProfileResponse,
  ProgressLogDTO,
  SwapCandidateDTO,
  UserDTO,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "/api/v1";

export class ApiClientError extends Error {
  status: number;
  code: string;
  details: { field?: string; issue?: string }[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: { field?: string; issue?: string }[] = [],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error;
    throw new ApiClientError(
      res.status,
      err?.code || "REQUEST_FAILED",
      err?.message || "Permintaan gagal diproses.",
      err?.details || [],
    );
  }
  return data as T;
}

let pendingGuestPromise: Promise<UserDTO> | null = null;

export const api = {
  ensureGuest: (): Promise<UserDTO> => {
    if (!pendingGuestPromise) {
      pendingGuestPromise = request<UserDTO>("/auth/guest", { method: "POST" }).finally(() => {
        pendingGuestPromise = null;
      });
    }
    return pendingGuestPromise;
  },

  resetGuest: () => request<UserDTO>("/auth/guest/reset", { method: "POST" }),

  updateDisplayName: (full_name: string) =>
    request<UserDTO>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify({ full_name }),
    }),

  me: () => request<UserDTO>("/auth/me"),

  getProfile: () => request<ProfileResponse>("/profile"),

  saveProfile: (payload: ProfilePayload) =>
    request<ProfileResponse>("/profile", { method: "PUT", body: JSON.stringify(payload) }),

  previewAssessment: (payload: ProfilePayload) =>
    request<ClinicalAssessmentDTO>("/nutrition/calculate-preview", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  generateMealPlan: (variation_seed = 0) =>
    request<MealPlanResponse>("/meal-plans/generate", {
      method: "POST",
      body: JSON.stringify({ variation_seed }),
    }),

  getLatestMealPlan: () => request<MealPlanResponse>("/meal-plans/latest"),

  getSwapCandidates: (planId: string, itemId: string) =>
    request<SwapCandidateDTO[]>(
      `/meal-plans/${encodeURIComponent(planId)}/swap-candidates?item_id=${encodeURIComponent(itemId)}`,
    ),

  swapMealItem: (
    planId: string,
    payload: { item_id: string; replacement_food_id: string; servings: number },
  ) =>
    request<MealPlanResponse>(`/meal-plans/${encodeURIComponent(planId)}/swap`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getTrackingLogs: () => request<ProgressLogDTO[]>("/tracking/logs"),

  createTrackingLog: (payload: {
    recorded_date: string;
    weight_kg: number | null;
    fbg_mg_dl: number | null;
    ppbg_mg_dl: number | null;
    hba1c_pct: number | null;
    notes: string;
  }) => request<ProgressLogDTO>("/tracking/logs", { method: "POST", body: JSON.stringify(payload) }),

  deleteTrackingLog: (logId: string) =>
    request<void>(`/tracking/logs/${encodeURIComponent(logId)}`, { method: "DELETE" }),

  getConsultMessages: () => request<ConsultMessageDTO[]>("/consult/messages"),

  askConsult: (question: string) =>
    request<ConsultMessageDTO>("/consult/messages", {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
};
