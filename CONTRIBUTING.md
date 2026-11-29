# Feedback and contributions

Bug reports, feature suggestions and translation feedback are welcome. Use
synthetic examples and include the extension/browser version and error message.
Never post passwords, cookies, tokens or real participant datasets publicly.

Original code is under the custom ReXo Free Use Source-Available License in
LICENSE, not an open-source license. Before preparing or submitting a code
patch, obtain written permission from the maintainer and agree on contribution
licensing. This note does not remove platform rights separately granted under
GitHub's Terms of Service.

For an authorized contribution, preserve notices, keep code comments in English,
update both translations, run `npm test`, and describe relevant validation.
Collection changes must remain scoped to the chosen post; do not add account
rotation, challenge bypasses or hidden analytics.

## Packaging for the maintainer

`python3 scripts/package.py` builds a ZIP with manifest.json at the root.
`python3 scripts/sync-translations.py` updates the packaged dictionary from
extension/translations.json. Screenshots must reflect actual behavior and label
synthetic data accurately. These maintainer tools do not grant redistribution
rights beyond the LICENSE or a separate written permission.
