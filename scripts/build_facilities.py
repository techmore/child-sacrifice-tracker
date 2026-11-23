#!/usr/bin/env python3
"""Build the 2020 provider census summary from Guttmacher's published tables.

Facility and clinic counts come from Tables A1 and 4 of Jones, Kirstein and
Philbin (2022). Women of reproductive age are derived from the state abortion
count and rate already in the tracker, then divided by the facility count.
No facility names or addresses are recorded.
"""
import csv
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "guttmacher-apc-2020.tsv"
STATES = ROOT / "docs" / "data" / "states.json"
OUTPUT = ROOT / "docs" / "data" / "facilities.json"

SOURCE = "guttmacher-apc-2020"
YEAR = 2020
NATIONAL = {
    "facilities": 1603,
    "clinics": 807,
    "countiesWithoutClinicPct": 89,
    "womenInCountiesWithoutClinicPct": 38,
    "caseload": [
        {"label": "1–29", "facilities": 636, "abortions": 5610},
        {"label": "30–399", "facilities": 432, "abortions": 67220},
        {"label": "400–999", "facilities": 241, "abortions": 163600},
        {"label": "1,000–4,999", "facilities": 275, "abortions": 555650},
        {"label": "5,000 or more", "facilities": 19, "abortions": 138080},
    ],
}


def main():
    states = {row["abbr"]: row for row in json.loads(STATES.read_text(encoding="utf8"))}
    rows = list(csv.DictReader(RAW.open(encoding="utf8"), delimiter="\t"))
    if len(rows) != 51:
        raise ValueError(f"Expected 51 jurisdictions, got {len(rows)}")

    entries, women = {}, 0
    for row in rows:
        abbr = row["abbr"]
        state = states.get(abbr)
        if state is None:
            raise ValueError(f"Unknown jurisdiction {abbr}")
        facilities = int(row["facilities"])
        clinics = int(row["clinics"])
        if clinics > facilities:
            raise ValueError(f"{abbr}: {clinics} clinics exceed {facilities} facilities")
        women15to44 = round(state["abortions"] / state["rate"] * 1000)
        women += women15to44
        entries[abbr] = {
            "facilities": facilities,
            "clinics": clinics,
            "countiesWithoutClinicPct": int(row["counties_without_clinic_pct"]),
            "womenInCountiesWithoutClinicPct": int(row["women_in_counties_without_clinic_pct"]),
            "women15to44": women15to44,
            "womenPerFacility": round(women15to44 / facilities),
        }

    if sum(e["facilities"] for e in entries.values()) != NATIONAL["facilities"]:
        raise ValueError("Facility counts do not sum to the published total")
    if sum(e["clinics"] for e in entries.values()) != NATIONAL["clinics"]:
        raise ValueError("Clinic counts do not sum to the published total")

    payload = {
        "source": SOURCE,
        "year": YEAR,
        "national": {**NATIONAL, "women15to44": women, "womenPerFacility": round(women / NATIONAL["facilities"])},
        "states": entries,
    }
    OUTPUT.write_text(json.dumps(payload, indent=1, sort_keys=True) + "\n", encoding="utf8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)} with {len(entries)} jurisdictions")


if __name__ == "__main__":
    main()
