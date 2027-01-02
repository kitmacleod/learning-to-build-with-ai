# Learning to build with AI

A website listing things built with LLMs and coding agents, and what was used to make them. It is made with [Quarto](https://quarto.org) and published at <https://kitmacleod.github.io/learning-to-build-with-ai/>.

## Add a project

Add one file to `projects/`. The fields are described in [`add.qmd`](add.qmd), which is also the site's "Add a project" page.

## Archive a project

Add `archived: true` to its file in `projects/`. The file stays as a record, but the site leaves the project out. Archiving a repository on GitHub doesn't do this by itself, so do both.

## Choose a stage

Every project has a `stage`. `stages.yml` defines them:

- **Suggestion:** people can't open it online yet. This covers ideas, plans, mock-ups and anything private.
- **Prototype:** it is online, as a site, an app or public code. This is the usual stage.
- **Externally tested:** someone outside the project has used or checked it, and the project says who or how. Stars, visits and automated tests don't count.

If you are unsure between two, pick the earlier one. Change the stage when the project moves on.

## Change the order

Open [Arrange the projects](https://kitmacleod.github.io/learning-to-build-with-ai/arrange.html), move the projects, choose "Save on GitHub" and press "Create". That opens an issue holding the new order, and [`order.yml` in the workflows folder](.github/workflows/order.yml) saves it, publishes the site and closes the issue. It ignores issues from anyone but the repository's owner.

To do it by hand instead, edit `order.yml`. The page follows it from top to bottom, so moving a line moves that card. A project that isn't listed still appears: first if it is open, last if it is private.

## Change the project types

Edit `types.yml`. The filters, cards and "Add a project" page all read from it.

## Lines of code and stars

[`scripts/repo-stats.ts`](scripts/repo-stats.ts) copies each public repository and counts the lines of its own code that aren't blank, tests and comments included, and asks GitHub for the stars. The site is rebuilt every morning to keep these up to date. On your computer the figures are kept for a day in `generated/repo-stats.json`; delete that file to count again.

Left out: imported libraries and other dependencies, including copies kept in folders such as `vendor` and `node_modules` or as `.min.` files, built sites, pages that a project's own scripts write (listed under `GENERATED` in the script), data, settings such as YAML and JSON, and text such as Markdown. Styles and scripts inside an HTML file count as CSS and JavaScript.

The site can't read private projects, so their entry gives the figures in an optional `code` field: lines per language, such as `code: { Python: 120, CSS: 30 }`, or a few words when there is no code to count, such as `code: Written proposal`. Count them the same way, without blank lines, and update them when the project changes. Stars show only once a project has one.

## Pictures

A project shows a small picture when `assets/pictures` holds one named after its file, such as `assets/pictures/storywall.webp`. Use a 360 by 270 pixel screenshot, cropped to one clear part of the app. Keep them to the top few applications.

## See the site on your computer

[Install Quarto](https://quarto.org/docs/get-started/), then run `quarto preview`. Every render first checks the files in `projects/` and says what to fix if one doesn't fit.

## Publishing

Every change to `main` rebuilds and publishes the site. This needs one setting: under Settings, Pages, set the source to "GitHub Actions".

Pull requests that the repository's owner opens from a branch here merge by themselves once the build passes ([`merge.yml`](.github/workflows/merge.yml)). To hold one back, open it as a draft. Pull requests from anyone else, and any that change `.github/`, wait for the owner to merge them.

## Counting visits

The site counts visits with [GoatCounter](https://www.goatcounter.com), which uses no cookies. The figures are at [learning-to-build-with-ai.goatcounter.com](https://learning-to-build-with-ai.goatcounter.com). To stop counting, remove the script and the footer note from `_quarto.yml`.

To leave out your own visits, open the site once in each browser you use with `#toggle-goatcounter` at the end of the address.
