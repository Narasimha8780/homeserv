# Sub-service artwork

55 individual 192 × 192 PNG assets. Filenames match the stable service IDs in
`src/data/serviceSubcategories.ts`; no contact details, labels, prices or timing
claims are embedded in the artwork. Subcategory backgrounds follow their root category's
colour family. Beauty & Personal Care uses lavender for its root and all ten sub-services.
The UI supplies accessible text labels and
rounded corners. Original main category and launcher icons are retained.

| Parent category | Service examples |
| --- | ---: |
| AC & Appliance Repair | 11 |
| Beauty & Personal Care | 10 |
| Men's Salon | 5 |
| Pest Control | 2 |
| Insta Help | 2 |
| Events | 2 |
| Photography | 2 |
| Each of the other 7 main categories | 3 |

The appliance section follows the reference's Large appliances / Other appliances
groups. Beauty uses Facials and Saree Draping / Pre-pleating, with Saree Draping,
Mehendi Services and Bridal Makeup & Hairstyling nested here rather than on the
home screen. Existing category IDs and professional references are preserved.

Customers can select a service tile to filter professionals by their saved subcategory
choices. Root pages aggregate providers across that category. Older specialist category
registrations still match the corresponding service; root-only profiles must add their
subcategories before appearing in a specific-service filter.

Run `node tests/subcategory-icons.test.mjs` to verify all assets, uniqueness,
dimensions, category counts, aliases and the parent/child grouping.
