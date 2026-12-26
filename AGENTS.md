# KyleVerse

Use R and R packages for new tools and scripts wherever practical.

Run the local validation command (`Rscript scripts/validate.R`) for relevant changes. Keep secrets out of code and logs. Do not publish or send email during local validation.

The site and Writing Studio are hosted on Cloudflare Workers + D1. GitHub Pages is retired. JavaScript is used for the Workers runtime. Run `npm test` as well as the Quarto validation when touching the feature. Follow `cloudflare/DEPLOYMENT.md`; never put drafts, database state, or Access credentials in Git or public assets, and never deploy or alter DNS without Kyle’s approval.
