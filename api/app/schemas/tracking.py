"""Longitudinal tracking schemas."""

from datetime import date, datetime

from pydantic import BaseModel, Field, model_validator


class ProgressLogCreate(BaseModel):
    recorded_date: date
    weight_kg: float | None = Field(default=None, ge=25.0, le=350.0)
    fbg_mg_dl: float | None = Field(default=None, ge=30.0, le=900.0)
    ppbg_mg_dl: float | None = Field(default=None, ge=30.0, le=1000.0)
    hba1c_pct: float | None = Field(default=None, ge=3.5, le=20.0)
    notes: str = Field(default="", max_length=500)

    @model_validator(mode="after")
    def require_at_least_one_metric(self):
        if all(
            v is None
            for v in (self.weight_kg, self.fbg_mg_dl, self.ppbg_mg_dl, self.hba1c_pct)
        ):
            raise ValueError("Isi minimal satu metrik (berat badan, GDP, GD2PP, atau HbA1c).")
        return self


class ProgressLogResponse(BaseModel):
    id: str
    recorded_date: date
    weight_kg: float | None
    fbg_mg_dl: float | None
    ppbg_mg_dl: float | None
    hba1c_pct: float | None
    notes: str
    created_at: datetime
