# Extension security and privacy review

## Data flow

| Activity | Access and retention |
| --- | --- |
| Automatic warnings | Off by default. Optional persistent HTTP and HTTPS access runs a top-frame script and local worker checks. See [details](automatic-warnings.md). |
| Open popup | activeTab grants temporary access. The address is analyzed locally. The extension does not maintain a browsing history. |
| Check page | scripting runs the inspector in the main frame on demand. It checks form metadata, password field counts, one-time-code hints and limited sign-in text. Only categories and counts return from the page. It does not need entered values. |
| Import list | The extension keeps hashes and metadata in IndexedDB. Hashes can still reveal membership of known URLs. Use Remove list to clear the stored snapshot. Original files remain on disk. |
| Follow cache | The selected file handle stays in the options page session. Stop following before removing the list. A separate command-line updater may contact its provider outside Chrome. |
| Check domain age | Clicking sends the registrable domain to the selected RDAP service. The service sees your IP and may receive browser metadata. The request omits credentials and referrer, rejects redirects and requests no caching. No address path, query or field values are included. |
| PhishTank link | Opening the provider link in options is an external navigation subject to that site's privacy practices. |

## Build checks

Run `npm run build`, then `npm run audit:extension`. The build rejects extra
files, links and unexpected directories under dist. If it stops, inspect
the reported entry. Preserve any personal files outside the package before
rebuilding. The audit compares ten shipped files with local artifacts,
checks the manifest structure and checks for the options connection policy.
It cannot authenticate the source tree or prove browser behavior.

The extension policy allows packaged scripts and styles. Connections are
limited to the bundled HTTPS RDAP domain path prefixes. This limits possible
destinations but cannot enforce a click or validate the request body. Options
further blocks connections. CSP does not govern normal external navigation.
When updating registry data, review the services and regenerate the manifest
extension_pages string with policy() in scripts/extensionPolicy.js.

## Chrome verification

Load dist in a test profile. Check chrome://extensions for errors. Inspect the
popup Network panel on example.com. Open it again and check the page without
clicking the age button. Expect no external request from the popup. Clear
the panel and click Check domain age once if willing to share example.com
and your IP. Check the target registry and domain path. Registry downtime,
CORS or rate limits can prevent a result. Investigate any CSP error.
Check that options opens and a local list can be managed. Keep network
captures private. Review npm audit separately for known dependency advisories.
