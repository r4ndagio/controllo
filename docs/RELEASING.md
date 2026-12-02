# Publishing a Windows release

Use the **Publish Windows release** workflow in GitHub Actions. It creates the draft release when needed, builds on a
Windows runner and publishes the installer using the repository's built-in GitHub Actions token.

## One-time setup

In **Settings → Secrets and variables → Actions**, add the existing desktop OAuth build secrets
`CONTROLLO_GOOGLE_CLIENT_ID` and `CONTROLLO_GOOGLE_CLIENT_SECRET` to preserve Google sign-in in the installer.
If the release includes Microsoft sign-in, also add the `CONTROLLO_MS_CLIENT_ID` secret and, when needed,
the `CONTROLLO_MS_TENANT` variable. See [OAuth setup](OAUTH-SETUP.md) for the corresponding settings.

## Each release

1. Update the version in `package.json` and `package-lock.json`, update the README, and add the release notes in
   `docs/release-notes/v<version>.md`, for example `docs/release-notes/v1.6.0.md`. Push the release commit to the
   default branch.
2. In **Actions → Publish Windows release**, choose **Run workflow** from the default branch and enter the tag, such as
   `v1.6.0`. You can also start it from the command line:

   ```bash
   gh workflow run windows-release.yml --ref main -f tag=v1.6.0
   ```

   When no draft exists for the tag, the workflow creates one titled `CONTROLLO. <version>` from the notes file,
   pinned to the commit the run started on. It stops if `package.json` has a different version, if the notes file is
   missing, or if the tag is already published. When a draft already exists, the workflow uses it as it is, so you can
   still create one by hand against the full commit SHA:

   ```bash
   gh release create v1.6.0 --draft --target "$(git rev-parse HEAD)" --title "CONTROLLO. 1.6.0" --notes-file docs/release-notes/v1.6.0.md
   ```

   The workflow checks the version, builds the installer, verifies its SHA-256 against GitHub's uploaded asset, and
   publishes the draft. The release page should list `CONTROLLO-Setup-<version>.exe`.
3. Confirm the installer works on Windows. The source checks and archive verification in Actions cover the packaged
   files. Installation and the in-app prompt still need a Windows smoke test.

If the publish job fails after the build, download **windows-installer** from the Actions run. You can upload the
installer through the release editor and publish the draft after checking the attachment. The workflow preserves any
existing attachment and publishes only when its checksum matches the installer built by that run.
