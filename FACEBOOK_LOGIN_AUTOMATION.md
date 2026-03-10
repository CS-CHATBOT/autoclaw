# Facebook Login Automation via Chrome DevTools Protocol

This guide documents how to programmatically log into Facebook using Chrome's remote debugging and the Chrome DevTools Protocol (CDP) with Node.js. It covers the approach that succeeded after several iterations.

## Why This Approach?

- **No GUI automation tools** (xdotool, Selenium) required
- Uses Chrome's built-in remote debugging (`--remote-debugging-port`)
- Leverages the `chrome-remote-interface` npm package
- Works with incognito mode to avoid cookie interference

## Prerequisites

- Google Chrome installed
- Node.js (v18+ recommended)
- npm

## Setup

1. Install the CDP client:
   ```bash
   npm install chrome-remote-interface
   ```

## Script: Complete Working Example

Save this as `fb-login.js`:

```javascript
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
```

## Step-by-Step Instructions

1. **Launch Chrome with remote debugging and first-run bypass:**

   ```bash
   google-chrome \
     --incognito \
     --remote-debugging-port=9222 \
     --user-data-dir=/tmp/chrome-debug-$$ \
     --no-first-run \
     --no-default-browser-check \
     --disable-default-apps \
     --disable-translate \
     --disable-features=FirstRun,ChromeWhatsNewUI \
     https://facebook.com
   ```

   - `--incognito`: fresh session
   - `--remote-debugging-port=9222`: expose DevTools
   - `--user-data-dir`: separate profile
   - `--no-first-run` + `--no-default-browser-check` + `--disable-default-apps` + `--disable-translate` + `--disable-features=FirstRun,ChromeWhatsNewUI`: skip first-run prompts and usage stats dialogs
   - Last argument opens Facebook

2. **Wait a few seconds** for Chrome to start and the page to load.

3. **Run the script:**

   ```bash
   node fb-login-fast.js
   ```

   (The fast script navigates directly to `https://www.facebook.com/login.php`, fills credentials, and submits without long sleeps.)

4. **Verify login:**
   - The script will output the URL and attempts.
   - After it finishes, check the Chrome window: you should be on the Facebook home feed.
   - You can also query the page state again with a small Node one-liner:
     ```bash
     node -e "const CDP=require('chrome-remote-interface'); CDP({port:9222}).then(c=>{c.Runtime.enable();c.Runtime.evaluate({expression:'document.body.innerText.includes(\"Log in\")',returnByValue:true}).then(r=>console.log('Has login text?',r.result.value)).finally(()=>c.close());}).catch(e=>console.error(e));"
     ```

## Key Details

- **Filling inputs:** Simply setting `input.value` is not enough; we must dispatch an `input` event. We do this via the descriptor method to trigger React/Angular change detection.
- **Submission:** `document.forms[0].submit()` is reliable. Clicking a submit button can sometimes be intercepted by JS event handlers; form submission bypasses those.
- **Race conditions:** After submission, the page navigates and the DevTools connection can drop. We wait a few seconds before trying to read the final URL.
- **Check login success:** On the home page, text like "Log in" or "Sign up" should not be present. Navigation bar and profile elements should exist.

## Troubleshooting

- **Connection refused**: Ensure Chrome is running with remote debugging on port 9222.
- **No email/password fields found**: The page might have changed its selectors. Update the selectors in the script accordingly.
- **Fields appear empty after fill**: Verify that the `input` event is being dispatched correctly.
- **Login fails (wrong password)**: Double-check the credentials; Facebook may also trigger a checkpoint (2FA, unrecognized device). In such cases, manual verification may be required.

## Notes

- This method respects same-origin policies but works because we execute code directly in the page context via `Runtime.evaluate`.
- For sites with heavy client-side rendering, you may need to wait longer before filling inputs or after submission.
- The `chrome-remote-interface` package can be installed locally to the project; no global install required.

## Files in This Workspace

- `fb-login.js` — the main script
- `fb-login-cri*.js` — earlier experimental variants
- Various helper scripts used during development.
