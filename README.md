# VetSpot

A 3D spot-test study app for veterinary anatomy. It runs in a phone browser and can be installed like an app. Once it is installed, it works offline.

## What's in it (first version)

- **Explore**: pick a species and a bone (the scapula, or the whole forelimb), rotate it, tap a part, and read its notes.
- **Quiz**: find the part by tapping it, name the highlighted part, compare species, and match muscle attachments.

The **horse** scapula and whole forelimb are real 3D models. The other species still use a **placeholder made of simple shapes**.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page layout |
| `style.css` | Colours and sizes |
| `app.js` | 3D view, tapping, explore and quiz logic |
| `scapula-model.js` | Builds the placeholder scapula |
| `forelimb-model.js` | Builds the placeholder whole forelimb |
| `data/thoracic-limb-notes.json` | Your notes, used by explore and the quiz |
| `manifest.json`, `sw.js`, `icons/` | Make it installable and let it work offline |
| `models/horse-scapula.glb` | Real horse scapula, split into one piece per labelled part |
| `models/horse-forelimb.glb` | Real horse left forelimb, one piece per bone |
| `lib/three/` | A copy of Three.js, the free 3D library (MIT licence) |

## Changing the notes

Edit `data/thoracic-limb-notes.json`. Then, in `sw.js`, raise the version number in `CACHE_NAME` (for example `vetspot-v4` to `vetspot-v5`) so phones download the new version.

## Credits

- Horse scapula and forelimb: based on ["Horse Skeleton"](https://sketchfab.com/3d-models/horse-skeleton-eaca504567604e879b8ab2cf2763025e) by Diego Luján García, licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Changes: the left scapula was cut out, re-oriented, smoothed and split into labelled parts; the left forelimb bones were cut out, re-oriented, smoothed and labelled.
- [Three.js](https://threejs.org) © three.js authors, MIT licence (see `lib/three/LICENSE.txt`).
