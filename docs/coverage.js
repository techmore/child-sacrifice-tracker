function renderCountyCoverage(states, counties, facilities) {
  const container = document.getElementById("county-coverage");
  const summary = document.createElement("p");
  summary.className = "note coverage-summary";

  const scroll = document.createElement("div");
  scroll.className = "table-scroll";
  scroll.setAttribute("role", "region");
  scroll.setAttribute("aria-label", "Scroll county data coverage by state");
  scroll.tabIndex = 0;

  const table = document.createElement("table");
  table.setAttribute("aria-label", "County data coverage for the 50 states and District of Columbia");
  const heading = table.createTHead().insertRow();
  for (const title of ["State or district", "Patient residence", "Procedure location", "Facilities, 2020", "No clinic in county, 2020"]) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = title;
    heading.append(cell);
  }
  scroll.append(table);

  let residenceCount = 0;
  let occurrenceCount = 0;
  const body = table.createTBody();
  for (const state of [...states].sort((a, b) => a.name.localeCompare(b.name))) {
    const row = body.insertRow();
    const name = document.createElement("th");
    name.scope = "row";
    const link = document.createElement("a");
    link.href = `?state=${encodeURIComponent(state.abbr)}#map-section`;
    link.textContent = state.name;
    name.append(link);
    row.append(name);

    const data = counties[state.id];
    if (addCoverage(row.insertCell(), data)) residenceCount++;
    if (addCoverage(row.insertCell(), data?.occurrence)) occurrenceCount++;
    const entry = facilities?.states?.[state.abbr];
    addFacilities(row.insertCell(), entry);
    addWithoutClinic(row.insertCell(), entry);
  }

  const summaryText = `County reports in this tracker cover ${residenceCount} jurisdictions by patient residence and ${occurrenceCount} by procedure location. Some published tables omit counties or suppress counts. Facility counts and the share of counties without a clinic come from Guttmacher's 2020 provider census`;
  summary.textContent = facilities ? summaryText : `County reports in this tracker cover ${residenceCount} jurisdictions by patient residence and ${occurrenceCount} by procedure location. Some published tables omit counties or suppress counts.`;
  if (facilities) {
    const link = document.createElement("a");
    link.href = "#guttmacher-apc-2020";
    link.textContent = "Source";
    summary.append(" · ", link, ".");
  }
  container.replaceChildren(summary, scroll);

  function addFacilities(cell, entry) {
    if (!entry) {
      cell.className = "coverage-missing";
      cell.textContent = "No census entry";
      return;
    }
    const total = document.createElement("span");
    total.className = "coverage-years";
    total.textContent = `${entry.facilities} ${entry.facilities === 1 ? "facility" : "facilities"}`;
    const clinics = document.createElement("span");
    clinics.className = "coverage-scope";
    clinics.textContent = `${entry.clinics} ${entry.clinics === 1 ? "clinic" : "clinics"}, ${entry.women15to44.toLocaleString("en-US")} women aged 15–44 (about ${entry.womenPerFacility.toLocaleString("en-US")} per facility)`;
    cell.append(total, clinics);
  }

  function addWithoutClinic(cell, entry) {
    if (!entry) {
      cell.className = "coverage-missing";
      cell.textContent = "No census entry";
      return;
    }
    const countiesShare = document.createElement("span");
    countiesShare.className = "coverage-years";
    countiesShare.textContent = `${entry.countiesWithoutClinicPct}% of counties`;
    const womenShare = document.createElement("span");
    womenShare.className = "coverage-scope";
    womenShare.textContent = `${entry.womenInCountiesWithoutClinicPct}% of women aged 15–44`;
    cell.append(countiesShare, womenShare);
  }

  function addCoverage(cell, series) {
    const years = Object.keys(series?.years ?? {}).map(Number).sort((a, b) => a - b);
    if (!years.length) {
      cell.className = "coverage-missing";
      cell.textContent = "No series in the tracker";
      return false;
    }
    const groups = [];
    for (const year of years) {
      const last = groups.at(-1);
      if (last && year === last[1] + 1) last[1] = year;
      else groups.push([year, year]);
    }
    const range = document.createElement("span");
    range.className = "coverage-years";
    range.textContent = groups.map(([first, last]) => first === last ? first : `${first}–${last}`).join(", ");
    const scope = document.createElement("span");
    scope.className = "coverage-scope";
    scope.textContent = series.scope;
    const source = series.sourceByYear?.[years[0]] ?? series.source;
    if (source) {
      const link = document.createElement("a");
      link.href = `#${source}`;
      link.append(range);
      cell.append(link, scope);
    } else {
      cell.append(range, scope);
    }
    return true;
  }
}
