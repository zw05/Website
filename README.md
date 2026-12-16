# Wilson Zhu — The Burger Shack

A local, responsive software engineering portfolio with original illustrated burger ingredients and a subtle underwater atmosphere. Built with HTML, CSS, and JavaScript; no dependencies or installation needed.

## Start

Requires Node.js 22.14 or newer for built-in SQLite. From this directory:

```sh
npm start
```

Open http://localhost:4173. Stop the server with Ctrl+C. Set `PORT` to use a different port. Use the server rather than opening index.html directly so the editable JSON can load.

## Update your content

Visitors can recommend a restaurant at http://localhost:4173/#recommend. Run `npm run orders` in the project directory to read the newest tickets first. Times are UTC. The server stores tickets in `recommendations.sqlite` beside server.mjs. Keep this file private and back it up before replacing the project directory. A public deployment needs the Node server and persistent writable storage. Static hosting alone cannot receive orders.

Edit `content/site-content.json` and refresh the browser.

- `bio`: the main About paragraph.
- `githubUrl`, `linkedinUrl`: override the profile links in `index.html`.
- `email`, `resumeUrl`: optional contact links. A local resume can use `assets/resume.pdf`.
- `burgers`: keep ranks 1, 2, and 3. Fill `name`, `restaurant`, `city`, `tastingNote`, `image`, and `googleMapsUrl`. Images can be local paths such as `assets/burger-photo.jpg` or HTTPS links. Null values display the intentional placeholders. Maps links only appear for recognized Google Maps URLs.
- `projects` lists the featured work in display order. Each entry needs a title and description. For private projects such as Optical Practice EHR, set `privateSource` to `true` and omit `sourceUrl`. Everything in this JSON file is public.

Example structure only; substitute your real project details:

```json
{
  "title": "Your project title",
  "description": "The problem this project solves.",
  "contribution": "What you personally built.",
  "outcome": "What you learned or a verified result.",
  "stack": ["Your technology"],
  "image": "assets/your-screenshot.png",
  "imageAlt": "Describe the screenshot",
  "sourceUrl": null,
  "demoUrl": null
}
```

The `name`, `focus`, `theme`, and `headline` fields retained from the brief are reference metadata; edit their visible wording in `index.html`. The editable personal content renders as text rather than HTML.

## Interaction and accessibility

Burger ingredients serve as labeled section links. Their active state follows the visible section. Desktop uses a right rail; phones use a compact bottom navigation. The hero cheeseburger assembles one ingredient at a time on page load, including when reduced motion is enabled. Every section stays accessible without JavaScript, with the default placeholder content.

Fonts and artwork are stored locally. Display: Lilita One; body: DM Sans (Google Fonts, SIL Open Font License; license files in assets). Burger ingredient artwork was generated specifically for this project. No SpongeBob character artwork is used.

## Checks

```sh
npm test
```

Tests cover burger rankings, Google Maps links, public assets, server boundaries, and recommendation storage. The server listens on localhost for development.
