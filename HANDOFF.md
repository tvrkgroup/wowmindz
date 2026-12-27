## Current objective

Publish the LexaMent product directory at www.wowmindz.com/lexament alongside CampusLexa, Roadform and Donna Desk.

## Completed work

The homepage Products link reaches a section featuring the full product lineup. Services, About, the footer and the sitemap link to the new page. The five division links lead to industry examples. Education includes four tools, with another 20 workspaces grouped by task below.

## Durable product/UI/architecture decisions

This repository serves the company website. The product applications stay on lms.wowmindz.com. LexaMent uses the Services visibility setting. Keep the existing Donna Desk download route and homepage anchor intact.

## Durable product/UI/architecture decisions

The website runs on an independently deployed source with a newer Next.js version and the SEO checker. Compare production files before promotion. Preserve CampusLexa under EdLexa and the editable product-specific enquiry forms. No automatic submission, pricing or merchant claims. The school and college page at /campuslexa has its own setup guidance and illustration.

## Relevant files/components

The shared catalog is content/lexament.ts. The responsive product overview is components/LexaProduct.tsx. The full directory is app/lexament/page.tsx. Metadata and link coverage are in tests/seo.test.mjs.

## Checks/tests already run

The production build, automated tests and local Chrome checks on the homepage, Services and LexaMent at six widths passed. All 30 product destinations returned HTTP 200 after retries. This does not cover signed-in workflows.

## Exact recommended next step

Verify main against the public deployment and check /lexament and /sitemap.xml after each release.
