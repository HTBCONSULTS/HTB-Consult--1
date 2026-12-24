# HTB Academy catalogue standard

How courses are organised, so the catalogue stays consistent as it grows. It follows common practice
across established learning platforms: a small controlled set of categories, flat tags for detail,
and the same facts on every course card.

## 1. Categories (controlled, six, one level)

Every course belongs to exactly one of these. Administrators cannot create others; the course form
only offers this list and the server rejects anything else.

1. Business Analysis & Digital Transformation
2. Cybersecurity & Information Security
3. Agile, Product & Project Management
4. Artificial Intelligence & Emerging Technologies
5. Leadership & Professional Development
6. Process Improvement & Change Management

Adding, renaming, merging or retiring a category is a deliberate change: write a database migration
that moves the existing courses, update `src/lib/pathways.ts` (keep the old name as an alias so old links
keep working), and update this file. Keep the list short. If a seventh category seems needed, first check
whether a tag would do. If subcategories are ever needed, stay at two levels.

## 2. Tags (flexible, flat)

Tags describe skills and topics inside a category (for example `BPMN`, `Scrum`, `Prompt engineering`).
Use existing tags before inventing new ones, and keep them short and singular. They are searchable but
are not used for navigation.

## 3. Facts every course must carry

| Field | Rule |
| --- | --- |
| Title | Plain and specific. Begin with a number only for ordered series (for example the Cybersecurity Bootcamp days). |
| Reference | Generated automatically (`HTB-XXXXXXXX`). Never reused. |
| Category | One of the six. |
| Level | Beginner, Intermediate or Advanced. |
| Format | Live or self-paced. |
| Duration | Text such as `6 weeks`. |
| Delivery method | Short phrase, for example `Live online, evenings`. |
| Prices | UK price in pounds and, where it applies, a separately set Nigerian price in naira. |
| Short description | One or two sentences, shown on the card. |
| Status | Draft, Published, Unpublished or Archived. Only Published courses appear publicly. |

## 4. Catalogue page

- Browse by category first, then narrow by level, format and price. Filter options with no courses in
  the current view are hidden, and each shows how many courses it would return.
- Sort by number, title, newest or price.
- Each card shows category, level, format, duration, price and reference, so learners can compare
  without opening every course.

## 5. Ownership

Someone should own the catalogue: checking new courses against section 3, keeping tags tidy, and
archiving courses that are out of date. Review the category list at least once a year.
