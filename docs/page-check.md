# Phase 6.1 · Check the active page

Opening Zeroveyl runs the existing address and local list checks. **Check page**
runs a separate, one-time check in the top frame. **Check again** takes a new
snapshot. Closing the popup discards these details.

## What Chrome allows

- Opening the extension grants temporary access to the current tab through
  `activeTab`. The `scripting` permission lets the button run a bundled function
  in Chrome's isolated world on that tab. There are no permanent host grants,
  automatic content scripts or background worker.
- The popup compares the active tab, window and address with the original tab
  before and after the request. The function receives no address or form data.
  It returns only whether the document is HTML, its loading state, the HTTP or
  HTTPS scheme and the browser's secure-context flag.
- The function skips subframes and reads no page text, forms, input values,
  cookies or storage. It makes no network requests. **Check domain age** remains
  a separate action that shares the registrable domain and IP address with a registry.

## Try it locally

1. Run `npm run build`. Open `chrome://extensions` and enable Developer mode.
   Load the unpacked `dist` folder or reload the existing build.
2. Run `npm run lab` and open `http://127.0.0.1:8080/` in Chrome.
3. Wait for the page to load. Open Zeroveyl, note the URL verdict and find
   **Ready to check**. Click **Check page**. Expect **HTML page · HTTP · Loaded**.
   Chrome can treat loopback as a secure context even though HTTP is unencrypted.
4. Click **Check again**. The URL verdict and recommendation should stay the same.
   Close and reopen the popup to see **Ready to check** again.
5. On a loaded HTTPS web page, expect **HTML page · HTTPS · Loaded** for HTML.
   On `chrome://settings`, expect **Page check unavailable** if Chrome allows
   the popup to open. Stop the local server with Ctrl+C.

## Limits

Chrome can deny access to protected pages. Browser pages, file URLs, the Chrome
Web Store and addresses containing credentials are excluded. An observed navigation,
reload or tab change invalidates the details. Reopen the popup for a fresh check.
After three seconds the popup ignores late results. This timeout cannot cancel a
request already sent to Chrome.

A snapshot can go out of date. Neither HTTPS nor a secure context proves that a
page is genuine. The check does not alter phishing scores or run the fictional
lab rules on a website. Automated tests simulate Chrome APIs. Verify the unpacked
build in Chrome as well.
