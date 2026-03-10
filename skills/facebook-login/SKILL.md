---
name: facebook-login
description: >
  Facebook login automation using Chrome DevTools Protocol (CDP) with stealth techniques. Handles first-run bypass, anti-bot evasion, and human-like typing. Use when Codex needs to programmatically log into Facebook for subsequent scraping or interaction tasks.
---

# Facebook Login Skill

This skill provides a reliable way to log into Facebook via Chrome automation. It encapsulates:

- Chrome launch flags to bypass first-run dialogs and reduce automation detection
- Anti-detection script injection (spoofs `navigator.webdriver`, `plugins`, `languages`)
- Human-like keyboard input with variable delays
- Form submission via keyboard navigation

## When to Use

- You need a logged-in Facebook session for further automation (scraping, posting, etc.)
- You are working in an environment where manual login is not feasible
- You want a repeatable, scripted login flow

## Prerequisites

- Google Chrome installed
- Node.js with `chrome-remote-interface` package (`npm install chrome-remote-interface`)
- Valid Facebook credentials (email/phone and password)
- Chrome must be launched with appropriate flags (see **Chrome Flags** reference)

## Chrome Flags Reference

See [references/flags.md](references/flags.md) for a complete list of recommended Chrome command-line flags and their explanations.

## Quick Start

1. Launch Chrome with CDP on port 9222. The skill expects a Chrome instance already running; you can use the provided script or launch manually:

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
  --disable-blink-features=AutomationControlled \
  --disable-infobars \
  --disable-extensions \
  https://facebook.com
```

2. Run the login script:

```bash
node scripts/fb-login-stealth-submit.js --email "YOUR_EMAIL" --password "YOUR_PASSWORD"
```

The script navigates to `https://www.facebook.com/login.php` (if not already there), fills the form, and submits.

3. Verify login success:

```bash
node scripts/check-login-status.js
```

It outputs JSON with `status: "LOGGED_IN"` or `"LOGIN_FAILED"`.

## Scripts

- `scripts/fb-login-stealth-submit.js` — Main login routine (uses keyboard-only, anti-detection)
- `scripts/check-login-status.js` — Diagnose current page state and determine login status

### Parameters

**fb-login-stealth-submit.js**

- `--email` (required): Facebook email or phone
- `--password` (required): Facebook password
- `--port` (optional): CDP port (default: 9222)

Example:

```bash
node scripts/fb-login-stealth-submit.js --email "user@example.com" --password "secret"
```

**check-login-status.js**

- `--port` (optional): CDP port (default: 9222)

Output:

```json
{
  "url": "https://www.facebook.com/",
  "hasLogin": false,
  "hasNav": true,
  "hasFeed": true,
  "status": "LOGGED_IN"
}
```

## How It Works

1. Connects to the Chrome DevTools Protocol on the specified port.
2. Injects an anti-detection script into the page to spoof automation indicators.
3. Navigates directly to `/login.php`.
4. Waits for the email and password fields to appear (polling up to ~7.5s).
5. Focuses the email field and types character-by-character with randomized delays (60–150ms between keystrokes) to simulate human typing.
6. Tabs to the password field and types similarly.
7. Presses Enter to submit (or Tab+Space if Enter does not trigger submission).
8. Exits; login success/failure can be checked separately.

## Detection Evasion

The skill employs several techniques to avoid triggering Facebook’s anti-bot defenses:

- Chrome flags to suppress first-run prompts and usage statistics dialogs that often appear on fresh installs.
- Disabling `AutomationControlled` blink feature.
- Spoofing navigator properties: `webdriver` (set to `undefined`), `plugins` (non-empty array), `languages` (['en-US', 'en']).
- Setting `window.chrome = { runtime: {} }` to mimic a real Chrome environment.
- Using `Input.insertText` rather than directly setting `value`, which generates proper input events.
- Adding random delays between keystrokes to avoid machine-like timing.

## Troubleshooting

- **Login fails with “ couldn't be processed”**: Facebook may have blocked the request. Try using a non-incognito profile with existing browsing history or perform manual verification. Consider using a persistent `openclaw` browser profile instead of incognito.
- **No email field found**: Ensure you are on the login page (`/login.php`). The script navigates automatically, but if your network redirects, manually navigate first.
- **Connection refused**: Chrome not running with remote debugging on port 9222. Launch Chrome with the provided flags.
- **Fields appear empty after fill**: Verify that the CDP `Input` domain is working; some older Chrome versions may not fully support `insertText`. Updating Chrome should resolve this.

## Security Notes

- Credentials are passed via command-line arguments, which may be visible in process listings. Consider using environment variables or a secrets manager in production.
- The Chrome profile used (`/tmp/chrome-debug-$$`) is ephemeral; it will be deleted when the system cleans `/tmp`.
- Do not commit passwords or hardcode them in scripts. Use secure parameter injection.

## Extending

If you need additional steps after login (e.g., navigating to a specific page, scraping data), create a separate script that:

1. Waits for login to complete (`check-login-status.js` returns `LOGGED_IN`).
2. Performs further actions using CDP or OpenClaw’s `browser` tool.

## References

- [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/)
- `chrome-remote-interface` npm package
