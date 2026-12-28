# Submission checks

Checked on December 28, 2026, against the live sites and commit `main` of
https://github.com/ArdiaNova/pangandaran-hub.

## Media and licences (19.6)

Every photo on the four sites is from Wikimedia Commons under a Creative Commons
Attribution-ShareAlike licence. Each is credited by title, author and licence in the site's
`data/credits.json` and on its policies page. A test in each site checks that no bundled image
lacks a credit.

| Site | Image | Title | Author | Licence |
| --- | --- | --- | --- | --- |
| Pangandaran Hub | `img/pangandaran.jpg` | Pantai Pangandaran.jpg | Hahnsaja | CC BY-SA 4.0 |
| Teras Laut | `img/pangandaran-coast.jpg` | Pantai Pangandaran.jpg | Hahnsaja | CC BY-SA 4.0 |
| Samudra Tours | `img/hero.jpg` | Pantai Pangandaran.jpg | Hahnsaja | CC BY-SA 4.0 |
| Samudra Tours | `img/pantai-timur.jpg` | Pangandaran beach.jpg | Kondephy | CC BY-SA 3.0 |
| Samudra Tours | `img/pantai-barat.jpg` | Sunset over Pangandaran West Beach 2026.jpg | AkudimanaQQQQ | CC BY-SA 4.0 |
| Samudra Tours | `img/cagar-alam.jpg` | Bentang pepohonan hutan di Cagar Alam Pananjung… | Ibenk Kusyanto | CC BY-SA 4.0 |
| Samudra Tours | `img/green-canyon.jpg` | Cukang Taneuh (Green Canyon Indonesia) 01.jpg | Ocyid X | CC BY-SA 4.0 |
| Samudra Tours | `img/citumang.jpg` | Indonesie 2013-05-25 Citumang.JPG | M.M. Minderhoud (Michiel1972) | CC BY-SA 3.0 |
| Samudra Tours | `img/batu-karas.jpg` | Sunrise Batu karas Pangandaran.jpg | Ridwanad | CC BY-SA 4.0 |
| Pesisir Karya | `img/pangandaran-stream.jpg` | Indonesie 2013-05-25 Citumang.JPG | M.M. Minderhoud (Michiel1972) | CC BY-SA 3.0 |

The favicons are original SVGs. No fonts, icons or scripts are loaded from other services. The
code is Apache-2.0. The submission screenshots show the hub's header photo, so the Devpost
description repeats its credit.

## Marks and names (19.6)

- Pangandaran Hub, Teras Laut Guesthouse, Samudra Pangandaran Tours, Pesisir Karya UMKM
  Collective and every producer name are invented, and each page labels them "(fictional)" or
  "Demo Producer".
- Place names (Pangandaran, Pantai Barat, Pantai Timur, Cagar Alam, Green Canyon, Citumang,
  Batu Karas) are real public places, used only as places.
- A web search for each business name found no Pangandaran business using it. The nearest
  match, "Pesisir Karya Segara", is a fishermen's group in Bali, which is unrelated. This was a
  quick search, not a trademark clearance.
- No third-party logos appear. The video script says not to open Model settings on camera,
  because it names an AI provider.

## Claims (19.6)

- Every price, availability record, condition, stock count, commission and reservation is
  described as simulated, on the pages and in the description.
- The description states that no business owners have been interviewed and that the commercial
  terms are assumptions. Task 16, real-world validation, has not been done.
- The numbers in the description match the live site: traveler total Rp 1.520.000, fee
  Rp 25.000, commissions of 5%, 7% and 3%, and hub earnings of Rp 102.850.
- "About 200 tests": 60 (hub) + 15 (Teras Laut) + 81 (Samudra) + 33 (Pesisir) + 7 (Partner
  Kit) = 196 unit and property tests, plus the browser checks.

## Public links (19.7)

Tested without cookies or a login:

- 11 external links in the description, the README, the manual steps and the hub's pages:
  all 2xx.
- 23 on-site links on the home and policies pages of the four sites: all 2xx.
- The four sites and the GitHub repository open anonymously.

## Conformance (17.4)

`node conformance/check_site.mjs <site>` on each of the four live sites: **PASS**, with no FAIL
or WARN. The check skipped its one real model request because no key was given.
