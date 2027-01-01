# NOESIS Studio

A set of browser-based tools for learning, building and focusing: graphing, circuit simulation, coding, notes, a focus timer, 3D physics and anatomy labs, and a voice assistant.

Everything is plain HTML, CSS and JavaScript. There is no build step and nothing to install.

## Quick start

```bash
git clone https://github.com/ejendlasiddhartha-sys/Noesis.git
cd Noesis
python3 -m http.server 8000
```

Then open <http://localhost:8000/Main_page.html>.

Python only serves the files, so any static server works. Opening pages directly with `file://` can break model and file loading.

## What's inside

| Tool | File | What it does |
| --- | --- | --- |
| Hub | [`Main_page.html`](./Main_page.html) | Starting point for the studio |
| Graph | [`NOESIS_graph.html`](./NOESIS_graph.html) | 2D and 3D math visualization |
| Simulate | [`NOESIS_simulate.html`](./NOESIS_simulate.html) | Circuit building and simulation |
| Compile | [`NOESIS_compile.html`](./NOESIS_compile.html) | Multi-language code editor and runner |
| Notes | [`NOESIS_note.html`](./NOESIS_note.html) | Writing and sketching |
| Pomo | [`NOESIS_pomodoro.html`](./NOESIS_pomodoro.html) | Focus timer and tasks |
| Physics | [`NOESIS_physics.html`](./NOESIS_physics.html) | 3D modern physics lab |
| Biology | [`NOESIS_biology.html`](./NOESIS_biology.html) | 3D human anatomy viewer |
| AXON | [`NOESIS_AXON.html`](./NOESIS_AXON.html) | Voice and text assistant |

Graph, Simulate, Compile, Notes and Pomo also have `*_landing.html` intro pages. Biology and AXON are opened by their own URLs.

## AXON

AXON takes typed or spoken commands and can drive the other tools. [`noesis-bridge.js`](./noesis-bridge.js) connects them over a `BroadcastChannel`, so keep the tabs in the same browser and on the same origin.

- **Local AI (optional):** click to load Llama 3.2 1B, which runs in the browser through WebLLM. It needs WebGPU and downloads the model on first use.
- **macOS actions:** opening apps, running Apple Shortcuts and preparing WhatsApp messages work only from `localhost` or `file://`, and are controlled by a permissions checklist.
- **Voice privacy:** speech recognition is provided by the browser and may send audio to the browser vendor's servers.
- **Contacts:** you can add them in the app, or in a `local-contacts.json` file of `"name": "phone number"` pairs. Never commit that file.

## Network and data

- Libraries, fonts and models load from CDNs and external hosts, so you need an internet connection.
- Compile runs some languages in the browser and sends others to remote services (Wandbox or Judge0). Don't run code containing secrets. A Judge0 API key can be entered in the app.
- Preferences and your work are kept in browser storage. Clearing site data may delete them, so export anything important.

## Anatomy model

The Biology viewer uses `ecorche.glb` and `ecorche.structures.json`; keep both beside the HTML file. The model is derived from BodyParts3D and Z-Anatomy and released under CC BY-SA 4.0. See [`ECORCHE_ATTRIBUTION.md`](./ECORCHE_ATTRIBUTION.md) for credits and required notices.

## License

Code is released under the [MIT License](./LICENSE). The anatomy model has its own license, described above.
