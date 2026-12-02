# Publishing a Windows release

Use the **Publish Windows release** workflow in GitHub Actions. It builds on a Windows runner and publishes the installer
using the repository's built-in GitHub Actions token.

## One-time setup

In **Settings → Secrets and variables → Actions**, add the existing desktop OAuth build secrets
`CONTROLLO_GOOGLE_CLIENT_ID` and `CONTROLLO_GOOGLE_CLIENT_SECRET` to preserve Google sign-in in the installer.
If the release includes Microsoft sign-in, also add the `CONTROLLO_MS_CLIENT_ID` secret and, when needed,
the `CONTROLLO_MS_TENANT` variable. See [OAuth setup](OAUTH-SETUP.md) for the corresponding settings.

## Each release

1. Update the version in `package.json` and `package-lock.json`, update the README, and push the release commit.
2. Create a GitHub **draft release** against the full commit SHA. When a matching draft already exists, use that draft.
   For example, from the release commit:

   ```bash
   gh release create v1.4.1 --draft --target "$(git rev-parse HEAD)" --title "CONTROLLO. 1.4.1" --notes-file release-notes.md
   ```

3. In **Actions → Publish Windows release**, choose **Run workflow** from the default branch and enter the tag, such as
   `v1.4.1`. The workflow checks the version, builds the installer, verifies its SHA-256 against GitHub's uploaded asset,
   and publishes the draft. The release page should list `CONTROLLO-Setup-<version>.exe`.
4. Confirm the installer works on Windows. The source checks and archive verification in Actions cover the packaged
   files. Installation and the in-app prompt still need a Windows smoke test.

If the publish job fails after the build, download **windows-installer** from the Actions run. You can upload the
installer through the release editor and publish the draft after checking the attachment. The workflow preserves any
existing attachment and publishes only when its checksum matches the installer built by that run.
