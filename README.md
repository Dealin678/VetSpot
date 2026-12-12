# VetSpot

A 3D spot-test study app for veterinary anatomy. It runs in a phone browser and can be installed like an app. Once it is installed, it works offline.

## What's in it (first version)

- **Explore**: rotate the scapula, tap a part, and read its notes.
- **Quiz**: find the part by tapping it, name the highlighted part, compare species, and match muscle attachments.

The scapula is a **placeholder made of simple shapes**. It is not a real bone scan.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page layout |
| `style.css` | Colours and sizes |
| `app.js` | 3D view, tapping, explore and quiz logic |
| `scapula-model.js` | Builds the placeholder scapula |
| `data/thoracic-limb-notes.json` | Your notes, used by explore and the quiz |
| `manifest.json`, `sw.js`, `icons/` | Make it installable and let it work offline |
| `lib/three/` | A copy of Three.js, the free 3D library (MIT licence) |

## Changing the notes

Edit `data/thoracic-limb-notes.json`. Then, in `sw.js`, raise `vetspot-v1` to `vetspot-v2` so phones download the new version.

## Credits

- [Three.js](https://threejs.org) © three.js authors, MIT licence (see `lib/three/LICENSE.txt`).
