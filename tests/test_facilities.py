import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "docs" / "data" / "facilities.json"


class FacilitiesCensusTest(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(DATA.read_text(encoding="utf8"))

    def test_counts_match_the_published_totals(self):
        states = self.data["states"]
        self.assertEqual(len(states), 51)
        self.assertEqual(sum(entry["facilities"] for entry in states.values()), 1603)
        self.assertEqual(sum(entry["clinics"] for entry in states.values()), 807)

    def test_caseload_adds_up_to_the_national_total(self):
        caseload = self.data["national"]["caseload"]
        self.assertEqual(sum(row["facilities"] for row in caseload), 1603)
        self.assertEqual(sum(row["abortions"] for row in caseload), 930160)

    def test_each_entry_has_only_aggregate_fields(self):
        allowed = {
            "facilities", "clinics", "countiesWithoutClinicPct",
            "womenInCountiesWithoutClinicPct", "women15to44", "womenPerFacility",
        }
        for abbr, entry in self.data["states"].items():
            self.assertEqual(set(entry), allowed, abbr)
            self.assertGreaterEqual(entry["facilities"], entry["clinics"])

    def test_no_facility_names_or_addresses_are_present(self):
        text = DATA.read_text(encoding="utf8").lower()
        for field in ("address", "street", "phone", "\"name\""):
            self.assertNotIn(field, text)


if __name__ == "__main__":
    unittest.main()
