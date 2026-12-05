import { AppError } from "../../shared/errors";

export function ensureTutorEnabled(enabled: boolean) {
  if (!enabled) throw new AppError(404, "FEATURE_DISABLED", "The AI tutor is not available.");
}
