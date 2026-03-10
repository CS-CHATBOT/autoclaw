const CDP = require("chrome-remote-interface");

(async () => {
  const client = await CDP({ port: 9222 });
  const { Page, Runtime } = client;
  await Page.enable();
  await Runtime.enable();

  // Wait for initial page load
  await new Promise((resolve) => Page.loadEventFired(resolve));

  console.log(
    "Page loaded. URL:",
    await Runtime.evaluate({ expression: "location.href", returnByValue: true }).then(
      (r) => r.result.value,
    ),
  );

  // Step 1: Fill email and password with proper input events
  await Runtime.evaluate({
    expression: `
      (function() {
        const set = (el, val) => {
          const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
          desc.set.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        const email = document.querySelector('input[name="email"]');
        const pass = document.querySelector('input[name="pass"]');
        if (email) set(email, 'awsxx003@gmail.com');
        if (pass) set(pass, '1a2b3C4$5%6^7X');
        return !!email && !!pass;
      })()
    `,
    returnByValue: true,
  }).then((r) => console.log("Filled fields:", r.result.value));

  // Optional: verify fields are filled
  const check = await Runtime.evaluate({
    expression: `{ e: document.querySelector('input[name="email"]')?.value, p: document.querySelector('input[name="pass"]')?.value ? 'filled' : 'empty' }`,
    returnByValue: true,
  });
  console.log("Field values:", check.result.value);

  // Step 2: Submit the form
  await Runtime.evaluate({
    expression: `
      (function() {
        // Try clicking the submit button if it exists
        const btn = document.querySelector('input[type="submit"]') || document.querySelector('button[type="submit"]');
        if (btn) { btn.click(); return 'clicked'; }
        // Fallback to form submission
        if (document.forms[0]) { document.forms[0].submit(); return 'form.submit'; }
        return 'no submit method';
      })()
    `,
    returnByValue: true,
  }).then((r) => console.log("Submit action:", r.result.value));

  // Step 3: Wait for navigation or timeout
  await new Promise((resolve) => setTimeout(resolve, 12000));

  // Step 4: Check final state
  try {
    const final = await Runtime.evaluate({
      expression: `{ url: location.href, title: document.title }`,
      returnByValue: true,
    });
    console.log("After wait:", final.result.value);
  } catch (err) {
    console.error("Page navigated away or connection lost:", err.message);
  }

  client.close();
})().catch((e) => console.error(e.message));
