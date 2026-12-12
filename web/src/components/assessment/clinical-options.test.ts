import { describe, expect, it } from "vitest";
import { CLINICAL_PRESETS, toggleExclusiveOption } from "./clinical-options";
import { formatInt, formatNumber } from "@/lib/format";

describe("clinical intake exclusive multi-select logic", () => {
  it("clears specific items when exclusive option is clicked", () => {
    const next = toggleExclusiveOption(["Hipertensi", "Kolesterol Tinggi"], "Tidak Ada", "Tidak Ada");
    expect(next).toEqual(["Tidak Ada"]);
  });

  it("removes exclusive option when specific item is selected", () => {
    const next = toggleExclusiveOption(["Tidak Ada"], "Seafood", "Tidak Ada");
    expect(next).toEqual(["Seafood"]);
  });

  it("reverts to exclusive default when last specific item is deselected", () => {
    const next = toggleExclusiveOption(["Seafood"], "Seafood", "Tidak Ada");
    expect(next).toEqual(["Tidak Ada"]);
  });
});

describe("Indonesian numeric formatting", () => {
  it("formats integers and decimals consistently", () => {
    expect(formatInt(1744.2)).toBe("1.744");
    expect(formatNumber(27.64, 1)).toBe("27,6");
    expect(formatNumber(null, 1)).toBe("—");
  });
});

describe("clinical quick presets", () => {
  it("provides valid adult payloads for instant zero-login start", () => {
    expect(CLINICAL_PRESETS.length).toBeGreaterThanOrEqual(3);
    for (const preset of CLINICAL_PRESETS) {
      expect(preset.payload.age).toBeGreaterThanOrEqual(18);
      expect(preset.payload.weight_kg).toBeGreaterThanOrEqual(25);
      expect(preset.payload.height_cm).toBeGreaterThanOrEqual(110);
      expect(preset.payload.medications.length).toBeGreaterThan(0);
      expect(preset.payload.comorbidities.length).toBeGreaterThan(0);
      expect(preset.payload.allergies.length).toBeGreaterThan(0);
    }
  });
});
