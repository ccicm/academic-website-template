# Academic Website Template

A free, professional academic website built with Quarto and hosted on GitHub Pages. No coding experience required.

**[→ Full setup guide](https://ccicm.github.io/academic-website-template/template.html)**

**[→ Extras you can add](https://ccicm.github.io/academic-website-template/extras.html)**

**[→ See the live demo](https://ccicm.github.io/academic-website-template)**

---

## What you get

- A clean, responsive personal academic website
- Pages for Home, Research, Publications, Projects, Education & Experience, and Contact
- **Live publications** — syncs automatically from your ORCID profile with journal favicons, APA 7 citations, and RIS downloads
- **Contact form** — powered by Web3Forms, no backend required
- **Progress tracker** — an interactive timeline for a PhD or other long project
- **Four colourways** to choose from, or use your own
- **Extras you can add one at a time** — teaching, a blog, resources, a reading list, home page cards, software and data, citation counts, visitor counts, and search details
- Automatic deployment — push a change, site updates within 2 minutes
- Free hosting via GitHub Pages. The only cost is a custom domain, if you want one
- Optional custom domain (e.g. `yourname.com`)

---

## Quick start

**Step 1 — Get the template**

Click the green **Use this template** button at the top of this page, then **Create a new repository**. Name it whatever you like. Set it to **Public**, unless you have a paid plan or student benefits (free accounts can only publish a site from a public repository). Students can apply for free [GitHub Education benefits](https://education.github.com/pack).

**Step 2 — Enable GitHub Pages**

In your new repo, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.

Then build the site for the first time: go to the **Actions** tab, click **Deploy Quarto site to GitHub Pages** on the left, then **Run workflow → Run workflow**.

Your site will be live at `https://yourgithubusername.github.io/your-repo-name` within a few minutes.

**Step 3 — Edit your content**

Clone or download the repo, edit the `.qmd` files with your own details, then push. The site updates automatically.

> See the [full setup guide](https://ccicm.github.io/academic-website-template/template.html) for step-by-step instructions on connecting your ORCID, setting up the contact form, and configuring a custom domain.

---

## Files to edit

| File | What it controls |
|---|---|
| `index.qmd` | Home page — name, bio, photo, tags, featured cards |
| `pages/research.qmd` | Research focus, PhD papers, progress tracker, supervisors |
| `pages/publications.qmd` | Publications (from ORCID), profile links, peer review |
| `pages/history.qmd` | Education, roles, memberships, skills |
| `pages/projects.qmd` | Optional projects page — remove from `_quarto.yml` if not needed |
| `pages/contact.qmd` | Contact form — replace `YOUR-ACCESS-KEY` with your Web3Forms key |
| `data/timeline.json` | Progress tracker — rows, activities, quarters, milestones |
| `_quarto.yml` | Site title, menu, colourway, and links to your profiles |
| `template.qmd`, `extras.qmd` | The setup guide — delete them, and the Setup guide menu in `_quarto.yml`, when you're finished |
| `_extras/` | Optional pages and sections, off until you use them |
| `styles.css` | Colours and fonts — pick a colourway in `_quarto.yml` instead, or edit the four colours at the top |
| `images/profile.jpg` | Replace with your own photo, then switch it on in `index.qmd` |
| `favicon.svg`, `favicon.png`, `favicon.ico`, `apple-touch-icon.png` | The browser tab icon |

---

## Connecting your ORCID

Open `pages/publications.qmd` and update these two lines:

```js
const ORCID_ID    = 'YOUR-ORCID-ID';     // e.g. '0000-0000-0000-0000'
const SCHOLAR_URL = 'https://scholar.google.com/citations?user=YOURID';
```

Make sure your ORCID profile is set to public. Publications update automatically on every page load — no manual list to maintain.

---

## Setting up the contact form

1. Get a free access key at [web3forms.com](https://web3forms.com)
2. Open `pages/contact.qmd` and replace `YOUR-ACCESS-KEY`:

```html
<input type="hidden" name="access_key" value="YOUR-ACCESS-KEY">
```

---

## Changing colours

The template comes with four colourways. To pick one, open `_quarto.yml` and change `navy` in this line to another name:

```js
var siteColours = 'navy';
```

| Name | Colours |
|---|---|
| `navy` | Navy and amber |
| `teal` | Slate and teal |
| `plum` | Plum and coral |
| `charcoal` | Charcoal and blue |

To use your own colours, leave that line as `navy`, then open `styles.css` and edit these four near the top:

```css
--navy:        #1a2e4a;   /* main colour: headings, buttons, navbar */
--navy-light:  #31435c;   /* a little lighter, for when the mouse is over a button */
--accent:      #c8922a;   /* highlights and lines */
--accent-text: #8c661d;   /* a darker accent, so small text is easy to read */
```

`--accent-text` is used for small writing, so keep it dark enough to read.

---

## Extras

The template starts with the key pages. Everything else is optional and lives in `_extras`. See [Add extras](https://ccicm.github.io/academic-website-template/extras.html) for what each one does, what it needs, and how to turn it on.

---

## Built with

- [Quarto](https://quarto.org)
- [GitHub Actions](https://docs.github.com/en/actions)
- [GitHub Pages](https://pages.github.com)
- [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans)
- [Web3Forms](https://web3forms.com) (contact form)

---

*Template by [Connor Conkey-Morrison](https://connorconkeymorrison.com)*
