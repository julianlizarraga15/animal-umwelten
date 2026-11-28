# Publish the patio

Can a visitor open the current patio over HTTPS without signing in or running a
local server?

Build the main application with the GitHub Pages project path as the Vite base.
Publish only the production output to Pages. Use a GitHub Actions workflow if
the current GitHub credentials permit workflow changes. Otherwise, publish the
build from a dedicated branch.

The public URL must load the patio and its assets. Verify that visitors can
approach the flower, switch UV contrast, and open the web lesson. Run typecheck,
build, and the existing browser suite.
