# JUST

JUST is a collection of standalone browser-based tools and interactive experiences. The pages are plain HTML, CSS, and JavaScript; there is no shared application framework, package manifest, or build step.

## Applications

| Page | Description |
| --- | --- |
| [`main_page.html`](./main_page.html) | Landing hub for the Graph, Simulate, Compile, Pomo, and Notes experiences. |
| [`JUST_graph.html`](./JUST_graph.html) | 2D and 3D mathematical graphing and visualization. |
| [`JUST_simulate.html`](./JUST_simulate.html) | Interactive circuit-building and simulation workspace. |
| [`JUST_compile.html`](./JUST_compile.html) | Browser-based code editor and compiler playground. |
| [`JUST_pomodoro.html`](./JUST_pomodoro.html) | Focus timer and task manager. |
| [`JUST_note.html`](./JUST_note.html) | Notes, editing, and sketching workspace. |
| [`JUST_physics.html`](./JUST_physics.html) | Interactive 3D modern-physics laboratory. |
| [`Noesis_Biology.html`](./Noesis_Biology.html) | Interactive anatomy viewer with procedural systems and the Écorché GLB model. |

The `*_landing.html` pages are promotional/interactive entry pages for the corresponding workspaces. Physics and Biology are currently standalone pages rather than cards in the main hub.

## Run locally

Serve the project directory over HTTP (rather than opening the pages with `file://`). For example, from the project root in PowerShell:

```powershell
python -m http.server 8000
```

Then open:

- <http://localhost:8000/main_page.html>
- <http://localhost:8000/Noesis_Biology.html>
- <http://localhost:8000/JUST_physics.html>

Python is used here only as a convenient static file server. No `pip`, `npm`, or build command is required. Stop the server with `Ctrl+C`.

## External resources and storage

- Several pages load libraries and fonts from CDNs; an internet connection is required for those resources.
- The Biology viewer uses Three.js r128, GLTFLoader, and Anime.js 3.2.2 from CDNs. Keep [`ecorche.glb`](./ecorche.glb), [`ecorche.structures.json`](./ecorche.structures.json), and [`ECORCHE_ATTRIBUTION.md`](./ECORCHE_ATTRIBUTION.md) alongside `Noesis_Biology.html`; the viewer requests these files by their root-relative names.
- The Compile page can use remote code-execution services, and lazily loads Pyodide for supported Python workflows.
- Some tools store preferences or user-created content in browser `localStorage` or IndexedDB. This project has no application server or centralized data store.

## Anatomy model status

The included Écorché collection is a male anatomy model. The current files do not include a female model or a validated skin layer; the UI marks these assets as pending rather than substituting another anatomy. The model attribution file describes the source datasets and applicable terms. Review that file and include all required notices/license texts before redistributing the model.

## Before publishing

- This checkout has no root-level project `LICENSE`; do not assume that the complete application is MIT-licensed or otherwise open-source. Choose and add a project license only if its authors have approved one.
- [`ECORCHE_ATTRIBUTION.md`](./ECORCHE_ATTRIBUTION.md) refers to upstream paths such as `model/`, `tools/`, and `LICENSES/` that are not present in this checkout. Reconcile those references and ensure the required model license materials accompany any public distribution.
- Several pages reference `favicon.svg`, but that file is not currently present.
- The main hub contains lowercase Pomodoro/Notes `data-target` names that differ in case from the files on disk. Case-sensitive static hosts may not resolve those routes correctly.
- There is no automated test suite or build pipeline in the current folder.
