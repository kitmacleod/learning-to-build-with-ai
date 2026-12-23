# Learning to build with AI

A website listing things built with LLMs and coding agents, and what was used to make them. It is made with [Quarto](https://quarto.org) and published at <https://kitmacleod.github.io/learning-to-build-with-ai/>.

## Add a project

Add one file to `projects/`. The fields are described in [`add.qmd`](add.qmd), which is also the site's "Add a project" page.

## Change the project types

Edit `types.yml`. The filters, cards and "Add a project" page all read from it.

## See the site on your computer

[Install Quarto](https://quarto.org/docs/get-started/), then run `quarto preview`. Every render first checks the files in `projects/` and says what to fix if one doesn't fit.

## Publishing

Every change to `main` rebuilds and publishes the site. This needs one setting: under Settings, Pages, set the source to "GitHub Actions".
