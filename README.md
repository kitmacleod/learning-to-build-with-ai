# Learning to build with AI

A website listing things built with LLMs and coding agents, and what was used to make them. It is made with [Quarto](https://quarto.org) and published at <https://kitmacleod.github.io/learning-to-build-with-ai/>.

## Add a project

Add one file to `projects/`. The fields are described in [`add.qmd`](add.qmd), which is also the site's "Add a project" page.

## Archive a project

Add `archived: true` to its file in `projects/`. The file stays as a record, but the site leaves the project out. Archiving a repository on GitHub doesn't do this by itself, so do both.

## Change the project types

Edit `types.yml`. The filters, cards and "Add a project" page all read from it.

## See the site on your computer

[Install Quarto](https://quarto.org/docs/get-started/), then run `quarto preview`. Every render first checks the files in `projects/` and says what to fix if one doesn't fit.

## Publishing

Every change to `main` rebuilds and publishes the site. This needs one setting: under Settings, Pages, set the source to "GitHub Actions".

Pull requests that the repository's owner opens from a branch here merge by themselves once the build passes ([`merge.yml`](.github/workflows/merge.yml)). To hold one back, open it as a draft. Pull requests from anyone else, and any that change `.github/`, wait for the owner to merge them.

## Counting visits

The site counts visits with [GoatCounter](https://www.goatcounter.com), which uses no cookies. The figures are at [learning-to-build-with-ai.goatcounter.com](https://learning-to-build-with-ai.goatcounter.com). To stop counting, remove the script and the footer note from `_quarto.yml`.

To leave out your own visits, open the site once in each browser you use with `#toggle-goatcounter` at the end of the address.
