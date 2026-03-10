const CDP = require("chrome-remote-interface");
const fetch = require("node-fetch");

async function connectToFacebookTab() {
  const res = await fetch("http://localhost:9222/json");
  const targets = await res.json();
  const fb = targets.find((t) => t.type === "page" && /facebook\.com/.test(t.url));
  if (!fb)
    throw new Error(
      "No Facebook tab found. Ensure Chrome is running with --remote-debugging-port=9222 and facebook.com is open.",
    );
  return fb.webSocketDebuggerUrl;
}

async function waitForEmailField(Runtime, maxAttempts = 15, delayMs = 500) {
  for (let i = 0; i < maxAttempts; i++) {
    const has = await Runtime.evaluate({
      expression: '!!document.querySelector("input[name=email]")',
      returnByValue: true,
    });
    if (has.result.value) return true;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return false;
}

async function typeWithDelays(Input, text, minDelay = 60, maxDelay = 110) {
  for (const ch of text) {
    await Input.insertText({ text: ch });
    await new Promise((r) => setTimeout(r, minDelay + Math.random() * (maxDelay - minDelay)));
  }
}

module.exports = async function facebookLogin({ email, password, port = 9222 } = {}) {
  if (!email || !password) throw new Error("email and password are required");

  const wsUrl = await connectToFacebookTab();
  const client = await CDP({ target: wsUrl });
  const { Page, Runtime, Input } = client;
  await Page.enable();
  await Runtime.enable();

  try {
    // Inject anti-detection before anything else
    await Page.addScriptToEvaluateOnNewDocument({
      source: `
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        Object.defineProperty(navigator, 'plugins', { get: () => [1,2,3,4,5] });
        Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
        window.chrome = { runtime: {} };
      `,
    });

    // Ensure on login page
    const currentUrl = (
      await Runtime.evaluate({ expression: "location.href", returnByValue: true })
    ).result.value;
    if (!currentUrl.includes("login.php")) {
      await Page.navigate({ url: "https://www.facebook.com/login.php" });
      await new Promise((r) => setTimeout(r, 6000)); // wait for load
    }

    // Wait for email field
    if (!(await waitForEmailField(Runtime))) {
      throw new Error("Email input not found after waiting");
    }

    // Focus email and type
    await Runtime.evaluate({ expression: 'document.querySelector("input[name=email]").focus()' });
    await new Promise((r) => setTimeout(r, 300));
    await typeWithDelays(Input, email);

    await new Promise((r) => setTimeout(r, 400));

    // Tab to password
    await Input.dispatchKeyEvent({
      type: "keyDown",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9,
    });
    await Input.dispatchKeyEvent({
      type: "keyUp",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9,
    });
    await new Promise((r) => setTimeout(r, 150));
    // Ensure password focus
    await Runtime.evaluate({ expression: 'document.querySelector("input[name=pass]").focus()' });
    await new Promise((r) => setTimeout(r, 200));

    // Type password
    await typeWithDelays(Input, password);

    await new Promise((r) => setTimeout(r, 500));

    // Submit via Enter
    await Input.dispatchKeyEvent({
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    });
    await Input.dispatchKeyEvent({
      type: "keyUp",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    });

    console.log("Facebook login submitted");
  } finally {
    client.close();
  }
};

// If run directly from CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  const opts = { email: null, password: null, port: 9222 };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--email" && args[i + 1]) opts.email = args[i + 1];
    if (args[i] === "--password" && args[i + 1]) opts.password = args[i + 1];
    if (args[i] === "--port" && args[i + 1]) opts.port = parseInt(args[i + 1], 10);
  }
  if (!opts.email || !opts.password) {
    console.error(
      "Usage: node fb-login-stealth-submit.js --email <email> --password <password> [--port 9222]",
    );
    process.exit(1);
  }
  facebookLogin(opts).catch((err) => {
    console.error("Login failed:", err.message);
    process.exit(1);
  });
}
