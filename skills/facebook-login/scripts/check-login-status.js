const CDP = require("chrome-remote-interface");
const fetch = require("node-fetch");

async function getFacebookTarget() {
  const res = await fetch("http://localhost:9222/json");
  const targets = await res.json();
  const fb = targets.find((t) => t.type === "page" && /facebook\.com/.test(t.url));
  if (!fb) throw new Error("No Facebook tab found");
  return fb.webSocketDebuggerUrl;
}

async function checkLoginStatus() {
  const wsUrl = await getFacebookTarget();
  const client = await CDP({ target: wsUrl });
  const { Runtime } = client;
  await Runtime.enable();

  try {
    // Allow a moment for any navigation to settle
    await new Promise((r) => setTimeout(r, 2000));

    const state = await Runtime.evaluate({
      expression: `
        (function() {
          const url = location.href;
          const title = document.title;
          const hasEmail = !!document.querySelector('input[name="email"]');
          const hasNav = !!document.querySelector('[role="navigation"], nav');
          const hasFeed = !!document.querySelector('[data-pagelet^="Feed"], #stream_pagelet, [role="feed"]');
          const bodyText = document.body.innerText.toLowerCase();
          const errorIndicators = bodyText.includes("couldn't be processed") || bodyText.includes('incorrect') || bodyText.includes('error');
          return { url, title, hasEmail, hasNav, hasFeed, errorIndicators };
        })()
      `,
      returnByValue: true,
    });
    return state.result.value;
  } finally {
    client.close();
  }
}

// CLI
if (require.main === module) {
  const port = process.argv.includes("--port")
    ? parseInt(process.argv[process.argv.indexOf("--port") + 1], 10)
    : 9222;
  checkLoginStatus()
    .then((s) => {
      let status = "UNKNOWN";
      if (s.hasFeed || (s.hasNav && !s.hasEmail)) status = "LOGGED_IN";
      else if (s.hasEmail || s.errorIndicators) status = "LOGIN_FAILED";
      console.log(JSON.stringify({ ...s, status }, null, 2));
    })
    .catch((err) => {
      console.error("Check failed:", err.message);
      process.exit(1);
    });
} else {
  module.exports = { checkLoginStatus };
}
