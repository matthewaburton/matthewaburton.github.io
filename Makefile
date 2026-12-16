# mattburton.dev -- Run 'make' or 'make help' to see available commands
#
# Astro builds the site from src/ into dist/. Every command runs through this Makefile,
# locally and in CI.

.DEFAULT_GOAL := help

# Astro's anonymous usage reporting stays off for everything run through make.
export ASTRO_TELEMETRY_DISABLED := 1

# Prettier formats every file it knows, skipping what .gitignore and .prettierignore list.
PRETTIER := npx prettier . --log-level warn

# actionlint lints the GitHub workflows, shellcheck included. It runs from its Docker image,
# pinned by version and digest; only make workflows:check needs Docker.
ACTIONLINT := rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667

# The private deny list: never committed (AGENTS.md explains). Worktrees share the main
# checkout's copy. Set DENYLIST to use another file.
DENYLIST ?= $(dir $(shell git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)).private/deny-terms.txt

# The résumé repository's checkout, for make experience:import. Give it on the command line
# or in the environment; no path to it is ever committed.
RESUME ?=

.PHONY: help \
        setup setup\:npm setup\:hooks doctor deny\:secret \
        dev build preview fixtures\:preview fonts counter images experience\:import \
        entry\:new entry\:publish entry\:renumber drafts\:sync \
        check typecheck lint fmt fmt\:check test tokens\:check contrast\:check \
        deny\:check banned\:check addresses\:check links\:check workflows\:check \
        addresses\:record release \
        versions clean

#------------------------------------------------------------------------------
# Help
#------------------------------------------------------------------------------

help: ## Show available commands
	@awk '\
		/^#-+$$/ { divider = 1; next } \
		/^# [A-Za-z]/ && divider { section = substr($$0, 3); divider = 0; next } \
		{ divider = 0 } \
		/^[a-zA-Z_:\\-]+:.*## / { \
			match($$0, /^([a-zA-Z_-]|\\:)+:/); \
			target = substr($$0, 1, RLENGTH - 1); \
			gsub(/\\:/, ":", target); \
			match($$0, /## /); \
			desc = substr($$0, RSTART + 3); \
			targets[section] = targets[section] sprintf("  \033[36m%-22s\033[0m %s\n", target, desc); \
			order[section] = order[section] ? order[section] : ++count; \
		} \
		END { \
			for (i = 1; i <= count; i++) { \
				for (s in order) { \
					if (order[s] == i) { \
						if (i > 1) printf "\n"; \
						printf "\033[1m%s\033[0m\n", s; \
						printf "%s", targets[s]; \
					} \
				} \
			} \
		}' $(MAKEFILE_LIST)

#------------------------------------------------------------------------------
# Setup
#------------------------------------------------------------------------------

setup: setup\:npm setup\:hooks ## Install the locked dependencies and enable the git hooks

setup\:npm: ## Install the locked dependencies (npm ci)
	npm ci

setup\:hooks: ## Enable the git hooks (the deny list on every commit and push) for every worktree
	git config core.hooksPath scripts/hooks

doctor: ## Check Node and npm are at their pins, the dependencies are as locked, the deny list is present and the hooks are on
	@fail=0; \
	ok()  { printf '  \033[32mok\033[0m    %s\n' "$$1"; }; \
	bad() { printf '  \033[31mFAIL\033[0m  %s\n        -> %s\n' "$$1" "$$2"; fail=1; }; \
	pin=$$(cat .nvmrc); \
	v=$$(node --version 2>/dev/null | sed 's/^v//'); \
	if [ -n "$$v" ] && [ "$${v%%.*}" = "$$pin" ]; then ok "Node $$v (.nvmrc pins $$pin)"; \
	else bad "Node $${v:-missing} (.nvmrc pins $$pin)" "install Node $$pin, or run nvm use"; fi; \
	e=$$(node -p 'require("./package.json").engines.node' 2>/dev/null); \
	if [ "$$e" = "$$pin.x" ]; then ok "package.json engines.node matches .nvmrc ($$e)"; \
	else bad "package.json engines.node is $${e:-missing}, but .nvmrc pins $$pin" "make them agree"; fi; \
	e=$$(node -p 'require("./package.json").engines.npm' 2>/dev/null); \
	v=$$(npm --version 2>/dev/null); \
	if [ -n "$$v" ] && [ "$${v%%.*}.x" = "$$e" ]; then ok "npm $$v (package.json pins $$e)"; \
	else bad "npm $${v:-missing} (package.json pins $${e:-nothing})" "install npm $$e"; fi; \
	if npm ls --depth=0 >/dev/null 2>&1; then ok "dependencies match package-lock.json"; \
	else bad "dependencies missing or not as locked" "make setup"; fi; \
	if [ -f "$(DENYLIST)" ]; then ok "deny list at $(DENYLIST)"; \
	else bad "deny list not found at $(DENYLIST)" "create it, one term per line, or set DENYLIST"; fi; \
	if [ "$$(git config core.hooksPath)" = scripts/hooks ]; then ok "git hooks enabled"; \
	else bad "git hooks not enabled" "make setup:hooks"; fi; \
	if [ -n "$$(git config --get drafts.backup)" ]; then ok "drafts.backup is set: drafts may go to the backup"; \
	else printf '  \033[33m--\033[0m    %s\n' "drafts.backup not set (only a checkout with drafts needs it)"; fi; \
	v=$$(uv --version 2>/dev/null | awk '{print $$2}'); \
	if [ -n "$$v" ]; then ok "uv $$v (only make fonts needs it)"; \
	else printf '  \033[33m--\033[0m    %s\n' "uv not installed (only make fonts needs it)"; fi; \
	v=$$(docker --version 2>/dev/null | awk '{print $$3}' | tr -d ,); \
	if [ -n "$$v" ]; then ok "Docker $$v (only make workflows:check needs it)"; \
	else printf '  \033[33m--\033[0m    %s\n' "Docker not installed (only make workflows:check needs it)"; fi; \
	exit $$fail

deny\:secret: ## Copy the private deny list to the DENY_TERMS repository secret, after changing it (needs gh)
	@gh secret set DENY_TERMS < "$(DENYLIST)"
	@echo "deny:secret: CI now checks against the current deny list"

#------------------------------------------------------------------------------
# Site
#------------------------------------------------------------------------------

dev: ## Serve the site at http://localhost:4321 and rebuild on change
	npm run -s dev

build: ## Build the site into dist/
	npm run -s build

preview: ## Serve the built site from dist/ (run make build first)
	npm run -s preview

fixtures\:preview: ## Build the site from the test fixtures (tests/fixtures/entries/) and serve it at http://localhost:4322
	@SITE_FIXTURES=1 npx astro build > /dev/null
	SITE_FIXTURES=1 npx astro preview --port 4322

fonts: ## Regenerate the font subsets in public/fonts/ from pinned upstream files (needs uv and the network)
	scripts/fonts.sh

counter: ## Fetch GoatCounter's count.js into public/goatcounter/ from a pinned release (needs the network)
	scripts/counter.sh

images: ## Render the link-preview card and the icons into public/ from the tokens, fonts and opening (needs Chrome)
	@node scripts/images.ts

experience\:import: ## Copy the résumé export into src/data/, then check every citation against it: make experience:import RESUME=<checkout>
	@DENYLIST="$(DENYLIST)" node scripts/import-experience.ts "$(RESUME)" src/data/experience.json
	@npx astro sync > /dev/null || { \
		echo "experience:import: the new export is copied, and every build fails until the copy above is re-read and its citations updated"; \
		exit 1; }
	@echo "experience:import: every citation matches the export"

#------------------------------------------------------------------------------
# Drafts
#------------------------------------------------------------------------------

entry\:new: ## Start a draft, on the drafts branch: make entry:new KIND=note|project|lab TITLE="..."
	@node scripts/entry-new.ts "$$KIND" "$$TITLE"

entry\:publish: ## Copy finished drafts onto main without their marker, for the next release: make entry:publish ENTRIES="<name> ..."
	@node scripts/entry-publish.ts "$$ENTRIES"

entry\:renumber: ## Renumber drafts, and every reference to them, on the drafts branch: make entry:renumber MOVES="15=16 16=15"
	@node scripts/entry-renumber.ts "$$MOVES"

drafts\:sync: ## Merge main into the drafts branch after a release, resolving each newly published entry
	@node scripts/drafts-sync.ts

#------------------------------------------------------------------------------
# Check
#------------------------------------------------------------------------------

check: typecheck lint fmt\:check test tokens\:check contrast\:check deny\:check banned\:check addresses\:check links\:check ## Run every check (builds the site)

typecheck: ## Type-check the site (astro check, strict; warnings fail)
	npm run -s typecheck

lint: ## Lint the TypeScript, scripts and components with ESLint
	@npx eslint .

fmt: ## Format every file with Prettier
	@$(PRETTIER) --write

fmt\:check: ## Fail if a file isn't formatted with Prettier (make fmt fixes it)
	@$(PRETTIER) --check && echo "fmt:check: every file is formatted"

test: ## Run the unit tests in tests/ (node --test), which build and check the fixture site
	@node --test --test-reporter=dot "tests/**/*.test.ts"

tokens\:check: ## Check colors come only from the tokens, every token is used, and docs/design.md matches them
	@node scripts/check-tokens.ts

contrast\:check: ## Check every declared color pair meets its minimum in both themes, and docs/design.md's ratios
	@node scripts/check-contrast.ts

deny\:check: build ## Check no term from the private deny list is in any file, path or the built site
	@DENYLIST="$(DENYLIST)" node scripts/check-deny.ts --tree
	@DENYLIST="$(DENYLIST)" node scripts/check-deny.ts --dist

banned\:check: build ## Check the built site's text holds no phrase from scripts/banned-phrases.txt
	@node scripts/check-banned.ts --dist

addresses\:check: build ## Check every address in src/data/published.json still resolves in the built site
	@node scripts/check-addresses.ts

links\:check: build ## Check every link and reference in the built site resolves, and nothing loads from another site
	@node scripts/check-links.ts

workflows\:check: ## Lint the GitHub workflows with actionlint (needs Docker, so make check leaves it out)
	@docker run --rm -v "$(CURDIR):/repo" -w /repo $(ACTIONLINT) -color
	@echo "workflows:check: the workflows pass actionlint"

#------------------------------------------------------------------------------
# Release
#------------------------------------------------------------------------------

addresses\:record: build ## Add every page address and entry number in the built site to src/data/published.json (from v1.0.0)
	@node scripts/record-addresses.ts
	@npx prettier --write --log-level warn src/data/published.json

release: ## Tag a release, never pushing: make release VERSION=x.y.z NOTES=notes.md (checks everything first)
	@DENYLIST="$(DENYLIST)" node scripts/release.ts "$(VERSION)" "$(NOTES)"

#------------------------------------------------------------------------------
# Utilities
#------------------------------------------------------------------------------

versions: ## Show the site's version, and Node, npm, uv, Astro and TypeScript versions
	@echo "Site: $$(cat VERSION)"
	@echo "Node: $$(node --version 2>/dev/null || echo 'not installed')"
	@echo "npm: $$(npm --version 2>/dev/null || echo 'not installed')"
	@echo "uv: $$(uv --version 2>/dev/null | awk '{print $$2}' | grep . || echo 'not installed')"
	@npm ls --depth=0 astro @astrojs/check typescript 2>/dev/null | tail -n +2

clean: ## Remove the built site (dist/), Astro's generated types (.astro/), and build/ (the entry list, the fixture site and downloaded font sources)
	rm -rf dist .astro build
