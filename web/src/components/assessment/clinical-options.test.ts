import { describe, expect, it } from "vitest";
import { toggleExclusiveOption } from "./clinical-options";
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
