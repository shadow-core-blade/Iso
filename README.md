# iSO Adventure

A browser-based isometric voxel adventure game.

## Run

Open `index.html` in a modern browser, or publish the repository with GitHub Pages.

## Main files

- `index.html` — the complete game page and all in-game screen/UI markup.
- `style.css` — the consolidated styles for the HUD, settings, loading screen, and overlays.
- `game.js` — the consolidated game runtime, settings, terrain functions, and player-model loader.

## Runtime support files

The terrain and lighting Web Workers remain in `js/` because browsers execute workers in their own module context. `js/terrain.js` is retained as a shared dependency for those workers. The player model and its texture assets remain in `public/minecraft_player/`.

Three.js and its GLTF loader are loaded through the import map in `index.html`.

The consolidation is intended to preserve the existing gameplay and UI; it does not redesign the game.
