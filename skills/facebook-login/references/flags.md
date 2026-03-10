# Chrome Flags for Automation

This document explains the Chrome command-line flags used by the facebook-login skill to avoid detection and suppress first-run UI.

## Flags

| Flag                                            | Purpose                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `--incognito`                                   | Starts a fresh session without cached cookies or profile data.                             |
| `--remote-debugging-port=9222`                  | Enables DevTools Protocol on the specified port for automation.                            |
| `--user-data-dir=/tmp/chrome-debug-$$`          | Uses a temporary, isolated profile directory to avoid conflicts with your personal Chrome. |
| `--no-first-run`                                | Skips the first-run welcome and configuration dialogs that appear on a fresh install.      |
| `--no-default-browser-check`                    | Prevents the “Set as default browser?” prompt.                                             |
| `--disable-default-apps`                        | Does not install or launch default apps (e.g., Web Store, Google Docs quickstart).         |
| `--disable-translate`                           | Avoids translation prompts when a non-English page is detected.                            |
| `--disable-features=FirstRun,ChromeWhatsNewUI`  | Disables the first-run UI and “What’s New” popups.                                         |
| `--disable-blink-features=AutomationControlled` | Removes the `navigator.webdriver` flag and other automation indicators from Blink.         |
| `--disable-infobars`                            | Hides infobars (e.g., “Chrome is being controlled by automated test software”).            |
| `--disable-extensions`                          | Ensures no extensions interfere with automation.                                           |

## Why These Flags?

Facebook employs anti-bot detection that looks for:

- Unusual browser fingerprints (`navigator.webdriver`, missing plugins/languages)
- First-run dialogs that indicate a fresh install
- Abnormal timing or user interaction patterns

By disabling first-run UI and spoofing navigator properties, we make the automated browser appear more like a regular user session, reducing the chance of being blocked.

## Additional Evasion Techniques

Beyond flags, the skill uses:

- **Script injection** before page load to override `navigator` properties.
- **Human-like typing** with randomized delays (60–150ms between keystrokes).
- **Keyboard-only** input via `Input.insertText` and `dispatchKeyEvent` to mimic real user behavior.
- **Variable delays** between actions (focus, type, submit) to avoid machine-like timing.

## Customizing Flags

If you encounter detection, consider:

- Using a non-incognito persistent profile with real browsing history.
- Adding additional Chrome switches (e.g., `--disable-dev-shm-usage`, `--no-sandbox` in constrained environments).
- Increasing typing delay ranges for more human variation.

Save these flags in a helper script or alias for reuse.
