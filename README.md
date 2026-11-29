<div align="center">
  <img src="docs/assets/logo.png" width="86" alt="ReXo Comment Exporter &amp; Giveaway logo" />
  <h1>ReXo Comment Exporter &amp; Giveaway</h1>
  <p><strong>From Instagram comments to a clear, configurable giveaway.</strong></p>
  <p>Excel &amp; JSON exports · Eligibility filters · Capped chances · Persian &amp; English</p>
  <p>
    <a href="README.md"><img src="docs/assets/buttons/language-en-active.svg" alt="🇬🇧 English" width="145" height="40" /></a>
    <a href="README.fa.md"><img src="docs/assets/buttons/language-fa.svg" alt="🇮🇷 فارسی" width="145" height="40" /></a>
  </p>
  <p>
    <img alt="Version 1.0.0" src="https://img.shields.io/badge/version-1.0.0-7054d8" />
    <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest_V3-4285f4" />
    <img alt="Custom free-use license" src="https://img.shields.io/badge/license-Custom_Free_Use-7054d8" />
    <img alt="Vanilla JavaScript" src="https://img.shields.io/badge/JavaScript-no_runtime_dependencies-f0c44e" />
  </p>
  <p>
    <a href="https://github.com/alirexo/instagram-comment-exporter-giveaway/releases/tag/v1.0.0">Download release</a> ·
    <a href="#installation">Install locally</a> ·
    <a href="https://github.com/alirexo/instagram-comment-exporter-giveaway/issues">Report an issue</a>
  </p>
</div>

![English interface — rankings and collection settings](docs/assets/overview-en.png)

*Actual interface with the bundled synthetic dataset. These screenshots are not a live Instagram export.*

## What it does

ReXo Comment Exporter & Giveaway is a desktop Chrome/Edge extension for managing a comment-based giveaway in your own browser. Add a post or Reel, review participant totals, export the dataset, apply eligibility rules and select unique winners.

| Feature | Details |
| --- | --- |
| Post workspace | Separate preview cards and datasets for each post |
| Collection | Direct pagination or page scrolling, with optional replies |
| Rankings | Search accounts and sort by comments, mentions or hashtags |
| Eligibility | Optional minimum comments, @mentions and #hashtags, combined with AND |
| Chances | One chance per account, or comment-based chances with a per-account cap |
| Winners | Unique winners per draw, saved rules and optional exclusion of previous winners |
| Files | Actual XLSX workbooks and full JSON backups; compatible import |
| Languages | Persian RTL and English LTR, including contextual help |
| Cleanup | Remove a post; its active collection pauses before its records are deleted |

## Installation

1. Download and extract the ZIP from **Releases**, or download the repository using **Code → Download ZIP**.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode** and click **Load unpacked**.
4. If you downloaded or cloned the repository, open the extracted project and select its **`extension/` folder** (for example, `Instagram-comment-exporter-giveaway
/extension`). **Do not select the parent project folder.** The selected folder must directly contain `manifest.json`.
5. Pin the RX icon from the browser’s Extensions menu.

**Standalone Release ZIP:** if the extracted ZIP already has `manifest.json` directly inside it, select that extracted folder instead; there is no additional `extension/` subfolder in the standalone package.

To update: export a JSON backup, replace the files, click Reload for the extension, then refresh existing Instagram tabs. Reloading the extension starts a new temporary workspace.

## Quick start

1. For live collection, sign in to **instagram.com in the same Chrome profile**. No password, sign-in code or cookie values need to be entered in the extension.
2. Paste a post/Reel URL, choose **Add post**, then select its card. Adding a URL loads its preview; it does not start comment collection.
3. Choose collection method, interval and reply scope; select **Start / Continue** once. The background worker opens the post, waits for loading and starts collection while the panel stays available. Keep the Instagram tab open; detailed status and errors appear in settings.
4. Choose the winner count, optional entry requirements and equal or capped comment-based chances. The Instagram comment count is optional and is only a comparison. Incomplete or unverified data prompts a Yes/No confirmation before drawing; accepted partial draws are clearly labelled in results and exports. Active collection pauses first.
5. Export a **JSON backup** before closing/restarting the browser or reloading the extension.

A private post must already be accessible to the signed-in account. Imported datasets can be reviewed and used for giveaways without signing in to Instagram.

## Giveaway rules, explained

Enabled conditions are evaluated across each account’s comments and must all be satisfied. For example:

```text
Minimum comments: 100
Minimum mentions: 20
Minimum hashtags: 3
Winners: 5
More comments = more chances: enabled
Chance cap per account: 100
```

An account with 20,000 comments still receives only **100 chances** under this cap. Turn weighting off to give every eligible account **one chance**. Each account can win only once within a draw.

An identical mention or hashtag repeated in one comment counts once within that comment; it can count again in another comment. The extension does not verify follows, account authenticity, or the existence of mentioned accounts.

<details>
<summary><strong>Preview the giveaway settings</strong></summary>

![Giveaway settings with synthetic data](docs/assets/giveaway-en.png)

</details>

<details>
<summary><strong>Preview the winner cards</strong></summary>

![Winner cards from a synthetic draw](docs/assets/winners-en.png)

</details>

## Privacy and retention

- Comment datasets, selected post previews and giveaway calculations are processed locally. There is no developer-operated dataset backend or analytics SDK.
- Live collection contacts Instagram; available avatars/thumbnails can load from Instagram/Meta image hosts.
- Working data is kept in local IndexedDB and cleared when a new browser/extension session initializes. This is session cleanup, not RAM-only storage or forensic secure erasure.
- Downloaded Excel/JSON files remain until you delete them. The UI language is retained as a local preference.
- JSON restores comment data, available post previews and draw history. Excel imports restore comments, not draw history.
- The fixed developer footer contains voluntary GitHub, LinkedIn and website links. Links open only on user click and carry no dataset payload.

Read the [privacy policy](docs/site/PRIVACY.md) and [English user guide](extension/README-EN.html).

## Limits and validation

Instagram may change its web interface or restrict a signed-in account’s requests. Hidden, deleted or inaccessible comments cannot be guaranteed. Collection stops on access restrictions, rate limits or challenges; it does not bypass them. A completed page loop is not proof of universal access to every comment.

Local UI, database operations, synthetic pagination, imports/exports and giveaway logic have been checked, including a 30,000-row workbook. Live collection and live previews have **not yet been validated on a real Instagram account in the supplied release**. Test an authorized post before relying on live collection or sharing a public release.

Selection uses the browser’s cryptographically secure generator and sampling without replacement. This is a local selection tool, not an independently audited giveaway or fraud-verification service. Organizers are responsible for their rules, data permissions and applicable platform terms.

## Imported-file review

After importing, use **Review imported data** directly under the import notice. Compare the displayed comment/account counts and optionally enter the Instagram comment count, then choose **I reviewed this data — save review**. The adjacent **Set up and run giveaway** button takes you straight to the giveaway settings. A saved review records your comparison; it does not certify inaccessible Instagram data. Incomplete or unverified data still requires confirmation before drawing.

## Development

Runtime: vanilla JavaScript, Manifest V3, IndexedDB and packaged fonts. No build step or runtime package installation is required to load the extension.

```bash
# Optional: run the repository’s focused core tests (Node.js 20+).
npm test

# Optional: rebuild the distributable ZIP (Python 3).
python3 scripts/package.py
```

To bundle your own appropriately licensed IRANSans webfonts, use `scripts/install-iransans.py` with `--regular`, `--bold` and `--license`, then rebuild the ZIP. Font binaries are not downloaded by this script.

See [CONTRIBUTING.md](CONTRIBUTING.md). Code comments are in English; Persian interface strings remain in the translation dictionaries. IRANSans is not bundled. Persian prefers a legally installed IRANSans font, otherwise packaged Vazirmatn. See the [font integration note](extension/fonts/IRANSans/README-FA.md).

## Optional promotional banner

The panel tries to load a static image from `https://aliatabak.ir/ads/rexo-giveaway.png`. It only shows the banner after a valid image loads, with no empty space on a missing/invalid image or ten-second timeout. Users can close it three seconds after display; dismissal lasts for the current browser/extension session. No comment data or results are attached to the image request, but the image host receives ordinary network request information. There is no click destination or remote executable code.

To change the creative, replace that PNG on your server. A landscape image around **1200 × 240 px** works well. To change its address in a custom build, edit `AD_IMAGE_URL` in `extension/ad.js`. Do not remove the advertisement label or change the privacy disclosures without reviewing the resulting behavior.

## Developer

<p align="center"><strong>Ali Atabak — علی اتابک</strong></p>
<p align="center">
  <a href="https://github.com/alirexo"><img src="docs/assets/buttons/github.svg" alt="GitHub — Ali Atabak" width="140" height="40" /></a>
  <a href="https://www.linkedin.com/in/ali-atabak-513886238/"><img src="docs/assets/buttons/linkedin.svg" alt="LinkedIn — Ali Atabak" width="150" height="40" /></a>
  <a href="https://aliatabak.ir/"><img src="docs/assets/buttons/website.svg" alt="Website — Ali Atabak" width="145" height="40" /></a>
</p>

If this project helps your workflow, consider starring it. Useful bug reports are welcome; code contributions need prior written permission.

## License

Original project code: [Custom free-use source-available license](LICENSE), a custom proprietary license. Installation and personal/business use are free; redistribution, rebranding and reuse of the original code require written permission, subject to the exceptions in LICENSE. This is source-available software, not open-source software. Third-party components retain their own terms; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Vazirmatn: [SIL Open Font License](extension/fonts/OFL.txt). Independent software; not affiliated with, endorsed by, or sponsored by Instagram or Meta.

<details>
<summary>Review an imported file without hunting for settings</summary>

![Review an imported file without hunting for settings](docs/assets/import-review-en.png)

</details>
