import { describe, expect, it } from "vitest";
import { CONSENT_PURPOSES, resolveConsentPurposes } from "../src/modules/schools/consent-policy";

const purposes = [...CONSENT_PURPOSES];

function records(guardianIds: string[], granted: boolean, recordedAt: string) {
  return guardianIds.flatMap((guardianId) =>
    purposes.map((purpose) => ({ guardianId, purpose, granted, recordedAt: new Date(recordedAt) })),
  );
}

describe("server consent policy", () => {
  it.each(purposes)("allows %s only when every linked guardian has granted it", (purpose) => {
    const guardianIds = ["guardian-a", "guardian-b"];
    const allGranted = records(guardianIds, true, "2026-12-01T10:00:00Z");
    const oneDenied = [
      ...allGranted.filter((record) => record.guardianId !== "guardian-b" || record.purpose !== purpose),
      { guardianId: "guardian-b", purpose, granted: false, recordedAt: new Date("2026-12-02T10:00:00Z") },
    ];
    const missingFromOne = allGranted.filter(
      (record) => record.guardianId !== "guardian-b" || record.purpose !== purpose,
    );

    expect(resolveConsentPurposes(guardianIds, allGranted)[purpose]).toBe(true);
    expect(resolveConsentPurposes(guardianIds, oneDenied)[purpose]).toBe(false);
    expect(resolveConsentPurposes(guardianIds, missingFromOne)[purpose]).toBe(false);
  });

  it("uses each guardian's latest decision for each purpose", () => {
    const guardianIds = ["guardian-a"];
    const history = [
      ...records(guardianIds, false, "2026-12-01T10:00:00Z"),
      ...records(guardianIds, true, "2026-12-02T10:00:00Z"),
    ];

    expect(resolveConsentPurposes(guardianIds, history)).toEqual({
      learning_progress: true,
      assessment_results: true,
      teacher_feedback: true,
      ai_tutor: true,
    });
  });

  it("denies purpose-specific processing when no guardian relationship exists", () => {
    expect(resolveConsentPurposes([], records(["unlinked"], true, "2026-12-01T10:00:00Z"))).toEqual({
      learning_progress: false,
      assessment_results: false,
      teacher_feedback: false,
      ai_tutor: false,
    });
  });
});
