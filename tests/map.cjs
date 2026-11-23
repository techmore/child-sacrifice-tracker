const assert = require("node:assert/strict");
const { test } = require("node:test");
const path = require("node:path");
const { chromium } = require("playwright");
const states = require("../docs/data/states.json");
const history = require("../docs/data/us-history.json");
const countyReports = require("../docs/data/counties.json");
const docs = path.resolve(__dirname, "../docs");
const origin = "https://tracker.test";

async function checkMap(viewport, run, { failCounties = false } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
  try {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || (failCounties && url.pathname === "/data/counties.json")) {
        return route.abort();
      }
      const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
      return route.fulfill({ path: path.join(docs, file) });
    });
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

for (const width of [1280, 390]) {
  test(`state totals, Pennsylvania county counts and reload at ${width}px`, async () => {
    await checkMap({ width, height: 850 }, async page => {
      await page.goto(origin);
      await page.locator("#open-us").click();
      await page.locator("#symbols").click();
      assert.equal(await page.locator(".value-symbol").count(), 51);
      assert.equal(await page.locator("#symbols").getAttribute("aria-pressed"), "true");
      const california = page.locator(".state").filter({ visible: true });
      const index = await california.evaluateAll(nodes => nodes.findIndex(node => node.__data__.id === "06"));
      await california.nth(index).click();
      const summary = page.locator("#state-total");
      await page.locator(".county-outlines path").first().waitFor();
      assert.match(await page.locator(".state-focus-label").textContent(), /CA 187,560 · 2025/);
      for (const state of states) {
        await page.selectOption("#state", state.id);
        const recent = history.recent.states[state.abbr].at(-1);
        assert.equal(await summary.locator("strong").innerText(), `${state.name} ${state.abortions.toLocaleString("en-US")}`);
        assert.match(await summary.innerText(), new RegExp(`${recent.abortions.toLocaleString("en-US")} clinician-provided in 2025`));
        const report = countyReports[state.id];
        const years = report?.years ?? report?.occurrence?.years;
        if (years) {
          await page.locator("path.county").first().waitFor();
          assert.equal(await page.locator("#county-table tbody tr").count(), years[Math.max(...Object.keys(years))].length);
        } else {
          await page.locator(".county-outlines path").first().waitFor();
          assert.match(await summary.innerText(), /County boundaries only/);
        }
      }
      await page.goto(origin + "/?state=PA&basis=occurrence&year=2024#county-panel");
      await page.getByRole("button", { name: "Bucks, 2024: 1,014" }).waitFor();
      await page.locator("#state-total").getByText(/36 facilities provided abortion care in 2020/).waitFor();
      await page.locator("#county-coverage-section summary").click();
      assert.equal(await page.locator("#county-coverage thead th").count(), 5);
      assert.match(await page.locator("#county-coverage").innerText(), /Facility counts and the share of counties without a clinic come from Guttmacher's 2020 provider census/);
      assert.equal(await page.locator("#county-table tbody tr").count(), 67);
      assert.match(await page.locator("#county-concentration").innerText(), /Half of the total came from 2 counties/);
      assert.match(await page.locator("#county-concentration-list li").first().innerText(), /Philadelphia\s+12,466 · 38%/);
      await page.getByRole("button", { name: "Bucks", exact: true }).click();
      await page.locator(".municipal-boundary").first().waitFor();
      assert.equal(await page.locator(".county-count-badge.focused text").textContent(), "1,014");
      assert.equal(new URL(page.url()).searchParams.get("county"), "42017");
      await page.reload();
      await page.locator(".municipal-boundary").first().waitFor();
      assert.equal(await page.locator(".county-count-badge.focused text").textContent(), "1,014");
      await page.selectOption("#county-mode", "residence");
      assert.match(await page.locator("#county-detail").innerText(), /Bucks, 2024: 842/);

      await page.goto(origin + "/?state=MN&year=2022#county-panel");
      await page.getByRole("button", { name: "Anoka, 2022: 620" }).waitFor();
      assert.equal(await page.locator("#county-table tbody tr").count(), 87);
      assert.match(await page.getByRole("link", { name: "Source report" }).getAttribute("href"), /2022abrpt-revised\.pdf$/);
      await page.selectOption("#county-year", "2018");
      assert.match(await page.getByRole("link", { name: "Source report" }).getAttribute("href"), /2018abrpt\.pdf$/);

      await page.goto(origin + "/?state=VA&year=2020#county-panel");
      await page.getByRole("button", { name: /^Fairfax County, 2020:/ }).waitFor();
      assert.equal(await page.getByRole("button", { name: /^Fairfax City, 2020:/ }).count(), 1);
      await page.getByRole("button", { name: "Fairfax City", exact: true }).click();
      assert.equal(new URL(page.url()).searchParams.get("county"), "51600");
      await page.goto(origin + "/?state=WI&year=1994#county-panel");
      await page.getByRole("button", { name: "Adams, 1994: 28" }).waitFor();
      assert.equal(await page.locator("#county-table tbody tr").count(), 72);
      assert.match(await page.getByRole("link", { name: "Source report" }).getAttribute("href"), /p45360-98\.pdf$/);
      await page.goto(origin + "/?state=IN&year=1998#county-panel");
      await page.getByRole("button", { name: "Adams, 1998: 14" }).waitFor();
      assert.equal(await page.locator("#county-table tbody tr").count(), 92);
      assert.match(await page.getByRole("link", { name: "Source report" }).getAttribute("href"), /itp_tbl_14\.html$/);
    });
  });
}

test("county data failure leaves the statewide view and U.S. chart usable", async () => {
  await checkMap({ width: 1280, height: 850 }, async page => {
    await page.goto(origin + "/?state=CA");
    await page.locator("#county-panel").getByText(/County data could not load/).waitFor();
    assert.match(await page.locator("#state-total").innerText(), /California 152,400/);
    assert.equal(await page.locator("#us-chart svg").count(), 1);
    await page.selectOption("#state", "42");
    assert.match(await page.locator("#state-total").innerText(), /Pennsylvania/);
  }, { failCounties: true });
});
