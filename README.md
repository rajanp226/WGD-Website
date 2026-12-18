# WGD Consulting website

A single-page site for WGD Consulting Inc., a Toronto systems engineering and integration firm. It is plain HTML, CSS and JavaScript with no build step, so it runs on GitHub Pages as it is.

## Views

1. **Hero:** a live network diagram in the style of a transit line map, with data moving along each line. It zooms and fades as you scroll.
2. **Intro:** a statement that lights up word by word.
3. **Services:** Advisory, Engineering and Integration.
4. **In numbers:** pinned figures that zoom in one at a time.
5. **OT and ICS:** short definitions.
6. **Exploded view:** an isometric drawing of an integrated system that comes apart into seven layers, from field equipment to enterprise architecture.
7. **Markets:** a sideways track of Mass Transit, Rail and LRT, Airports and Smart Cities.
8. **Case study:** the LRT cybersecurity risk assessment, with a ring for the five areas of risk.
9. **Events:** a timeline of shows, conferences and job fairs since 2021.
10. **World:** a 3D globe with flights from Toronto to InnoTrans and APTA.
11. **Capabilities:** moving bands and grouped skills.
12. **About, Careers and Contact.**

Every scroll effect is turned off when the visitor asks for reduced motion. There is a light and dark theme.

## Files

- `index.html`, `styles.css`, `main.js`: the page, its styles and the scroll effects.
- `hero.js`, `explode.js`, `globe.js`: the three canvas views. `land.js` holds land outlines for the globe.
- `fonts/`: Montserrat, under the SIL Open Font License (`fonts/OFL.txt`).
- `img/earth-*.jpg`: NASA Blue Marble imagery, public domain.

## Publishing

Settings > Pages > Deploy from a branch > `main` / root. GitHub Pages on a private repository needs a paid GitHub plan; on a free plan the repository has to be public.

To serve it at wgdconsulting.com, add the domain under Settings > Pages and point the domain's DNS at GitHub Pages. That replaces the current site, so plan the switch first.
