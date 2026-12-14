# Releases on main

Treat every authorized push to `main` as one release, even when it includes several commits. Local work and feature branches can use `Unreleased` until the push. This policy does not authorize a push by itself.

1. Check the remote branch and existing tags. Increment the patch version for fixes, maintenance or small UI changes. Increment the minor version for new features and reset the patch to zero.
2. Run `npm version X.Y.Z --no-git-tag-version` to update both package files. Move all pending notes into the newest `## X.Y.Z — YYYY-MM-DD` section of `CHANGELOG.md`. Use the UTC date and plain bullet lines. Leave no pending changes under `Unreleased`.
3. Run `npm test` and `npm run test:production`. Check that the built header and first installed changelog entry match the new version.
4. Commit, create an annotated `vX.Y.Z` tag on the release commit, and push only main and that tag together with `git push --atomic origin main refs/tags/vX.Y.Z`.
5. Publish a GitHub release using `gh release create vX.Y.Z --verify-tag --title "vX.Y.Z — YYYY-MM-DD" --notes-file <notes>` with exactly that changelog section’s bullets. Verify the remote branch, tag, and published notes. If publication fails after push, finish the same release without incrementing again.
