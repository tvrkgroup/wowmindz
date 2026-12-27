# Handoff

## current objective

Publish the CampusLexa school and college ERP offering on WowMindz within EdLexa by LexaMent.

## completed work

- The public product page at `/campuslexa` covers school and college workflows, handwritten and digital submissions, grading, campus services and setup. The campus illustration and dashboard with example records come from CampusLexa.
- The homepage, Services page, footer and sitemap link to the product when Services is enabled. The enquiry link opens the normal contact form with an editable CampusLexa message. It sends nothing automatically.

## durable product/UI/architecture decisions

- Use the existing site shell, typography and product navigation. Keep the school and college ERP under EdLexa. The public page links to the live application at `https://lms.wowmindz.com/edlexa/campuslexa` and the access guide at `https://lms.wowmindz.com/help#campus-access`.
- The public page describes fee recording and receipts. It does not advertise a payment gateway or prices.
- The website deploys independently of GitHub. Its previously published source includes the SEO checker and a newer Next.js version. Retain those features and any newer production changes when making deployments. Compare current production files before promoting changes.

## relevant files/components

- Product detail and styling in `app/campuslexa/`, product artwork in `public/campuslexa/`, homepage feature in `components/CampusProduct.tsx`.
- Discovery in `app/page.tsx`, `app/services/page.tsx`, `components/Nav.tsx`, `components/Footer.tsx` and `app/sitemap.ts`. Product enquiry in `components/InquiryForm.tsx`.

## checks/tests already run

Production builds and the automated tests passed against GitHub main and the separate live-site baseline. Local browser checks passed at 320, 390, 760, 980 and 1440 pixels including the disclosure controls, homepage and Services links, and the product-specific and ordinary enquiry forms.

## exact recommended next step

Verify the page, homepage feature, Services link and sitemap on the canonical domain after every promotion. Confirm that the live application and access guide still resolve when changing the public links.
