const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    const base = "http://127.0.0.1:3467";
    await p.goto(base);
    await p.waitForLoadState("networkidle");
    await p.screenshot({ path: ".data/login.png" });
    assert.equal(await p.getByText("Sample staff accounts").count(), 0);
    for (const [i, name] of [
      "asha",
      "idrisa",
      "neema",
      "zainab",
      "juma",
    ].entries()) {
      const role = ["Owner", "Manager", "Cashier", "Designer", "Worker"][i];
      for (const login of [name + "@jokaya.co.tz", "075412010" + i]) {
        for (const secret of ["Jokaya" + role + "26", String(1001 + i)]) {
          const res = await p.request.post(base + "/api", {
            data: { action: "login", login, secret },
          });
          const { user, db } = await res.json();
          assert.equal(user?.role, role);
          if (i > 0) assert(!db.Payroll && !db.Staff && !db.Settings);
          if (i === 4) {
            assert(
              !JSON.stringify(db).match(
                /customer|cost|price|phone|wage|deposit/i,
              ),
            );
            assert.equal(db.Orders.length, 2);
            assert.equal(
              (
                await p.request.post(base + "/api", {
                  data: {
                    action: "save",
                    key: "Orders",
                    id: "Ord103",
                    data: { name: "Changed" },
                  },
                })
              ).status(),
              400,
            );
          }
        }
      }
      await p.reload();
      await p.locator("article").waitFor();
      if (i === 0) await p.screenshot({ path: ".data/dash.png" });
      if (i === 4) await p.setViewportSize({ width: 390, height: 844 });
      for (const b of await p
        .locator(i === 4 ? "nav button" : "aside button")
        .all()) {
        await b.click();
        await p.locator("h1").waitFor();
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }

      await p.setViewportSize({ width: 390, height: 844 });
      if (i !== 4) await p.getByText("More", { exact: true }).first().click();
      const options = await p.locator(".choices button").allTextContents();
      assert(options.length > 0);
      if (i === 4) assert(!options.includes("Worker payments"));
      if (i === 0) await p.screenshot({ path: ".data/more.png" });
      await p.locator(".choices button").first().click();
      assert.equal(await p.locator(".sheet").count(), 0);
      await p.locator("nav button").first().click();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.getByLabel("Toggle theme").click();
      await p.getByLabel("Sign out").click();
      await p.locator("[name=login]").waitFor();
      console.log(role, "passed");
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({ path: ".data/mobile.png" });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
