# [Wildlife in Sri Lanka](https://aaquib666.github.io/wildlife-sanctuary/)

A field guide to Sri Lanka's leopards, elephants, endemic species and national parks, and the people working to protect them. Originally built for a first-year Web Design module, now fully redesigned and rebuilt.

## Pages

| Page | What's there |
| --- | --- |
| `index.html` | Hero, mission and animated stats, **interactive SVG map** of featured parks, key projects, vision, objectives, explore grid |
| `introduction.html` | Horton Plains, Hikkaduwa and Minneriya as editorial chapters with sticky in-page nav, lightbox galleries and click-to-load maps |
| `animals_in_srilanka.html` | Four endemic species features + a **filterable, searchable field guide** of 16 flip cards |
| `sl_leopard.html` | The Sri Lankan leopard: tabbed park profiles (Yala / Wilpattu / Kumana), threats with accordions |
| `yala.html`, `wilpattu.html` | Shared park template: key facts, history timeline, visiting calendar, gallery, resident animals |
| `department.html` | About the Department of Wildlife Conservation, four pillars, auto-playing accessible carousel, location |
| `contact.html` | Validated contact form and FAQ |
| `signup.html` | Sign in / create account (client-side demo) |
| `newsletter_subscriptions.html` | Admin dashboard: subscribers, messages, members, CSV export |
| `404.html` | Custom not-found page for GitHub Pages |

## Structure

```
css/style.css      one design system for every page (tokens, components, utilities)
js/main.js         shared interactions; each feature is opt-in via a data-attribute
js/auth.js         sign-in, sign-up and dashboard
assets/img/        optimised photos: name.jpg (≤1800px) + name-sm.jpg (≤760px) for srcset
assets/logo.svg    vector logo
```

No frameworks, no build step and no runtime dependencies besides Google Fonts (Fraunces + Instrument Sans).


## About accounts and data

This is a static site with no back end, so newsletter sign-ups, contact messages and member accounts are stored in the visitor's own browser (`localStorage`). Passwords are salted and hashed with SHA-256 using the Web Crypto API and never stored as plain text. The admin account keeps the original email; its password is checked against a hash, so it no longer appears in the source code. For a real deployment, these features need a server.


## Credits

Photographs belong to their respective creators and are used for educational purposes. For official information, visit the [Department of Wildlife Conservation](https://www.dwc.gov.lk/).
