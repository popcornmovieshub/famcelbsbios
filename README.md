# Famefolio

A static celebrity biography directory with search, category filters, a daily spotlight and individual profile pages. Text comes from Wikipedia; each profile links to its source and photo credit. Photos retain their individual licenses.

## Open locally

Install Node.js 22 or newer, then run:

    npm start

Open http://localhost:8080. The included pages work without an API key.

## Free hosting and automation

1. Create a public GitHub repository and upload the contents of this folder, including the .github folder, to its main branch.
2. In repository Settings → Pages → Build and deployment, select GitHub Actions.
3. In Actions, open Refresh and publish and run the workflow. The deployment supplies the public URL.

The workflow refreshes the Wikipedia excerpts and photos daily at 03:17 UTC and publishes the generated pages to GitHub Pages. It also looks for up to six people among frequently viewed Wikipedia articles using Wikidata occupations. If discovery is unavailable, it uses the curated directory. Scheduled runs may be delayed by GitHub. No paid API key is needed. GitHub Free supports Pages for public repositories.

## Edit the directory

Edit people.json to add or remove names. Use the exact English Wikipedia article title and one of Film, Music, Sports, Pioneers or Adult. Set the role as a short display label. Run npm run refresh to regenerate the pages and images, or push the change to GitHub and let the workflow do it. The Adult category contains biographies about the adult entertainment industry.

The generator preserves the existing site if fewer than eight articles can be fetched. It uses Wikipedia excerpts rather than generating new claims. Text is available under Wikipedia's applicable licenses; see the linked article history and license information. Follow each image's linked file page for its attribution and license.
