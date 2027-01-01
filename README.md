# NOESIS

NOESIS is a suite of browser-based tools for graphing, circuit simulation, coding, note-taking, focus, physics and anatomy, tied together by **AXON**, a voice and text assistant. It is built with plain HTML, CSS and JavaScript, with no framework, package manager or build step.

## What's inside

| Tool | Open | What it does |
| --- | --- | --- |
| **Studio** | [`Main_page.html`](./Main_page.html) | Hub linking to Graph, Simulate, Compile, Notes, Pomo and Physics. |
| **AXON** | [`NOESIS_AXON.html`](./apps/NOESIS_AXON.html) | Assistant that controls the suite, opens apps and websites, and runs a local AI model. |
| **Graph** | [`NOESIS_graph.html`](./apps/NOESIS_graph.html) | 2D and 3D mathematical visualizer. |
| **Simulate** | [`NOESIS_simulate.html`](./apps/NOESIS_simulate.html) | Circuit-building and simulation workspace. |
| **Compile** | [`NOESIS_compile.html`](./apps/NOESIS_compile.html) | Code editor and runner with live preview. |
| **Notes** | [`NOESIS_note.html`](./apps/NOESIS_note.html) | Rich-text notes, connectable mini notes, drawing and export. |
| **Pomo** | [`NOESIS_pomodoro.html`](./apps/NOESIS_pomodoro.html) | Focus timer and task list with custom fonts and images. |
| **Physics** | [`NOESIS_physics.html`](./apps/NOESIS_physics.html) | 3D modern-physics lab with data tables, plots and CSV export. |
| **Biology** | [`NOESIS_biology.html`](./apps/NOESIS_biology.html) | 3D human anatomy and physiology explorer. |

Graph, Simulate, Compile, Notes and Pomo also have `*_landing.html` entry pages. AXON and Biology are not linked from the Studio hub, so open them directly.

## Quick start

```bash
git clone https://github.com/ejendlasiddhartha-sys/Noesis.git
cd Noesis
python -m http.server 8000
```

Open <http://localhost:8000/Main_page.html> for the suite, or <http://localhost:8000/apps/NOESIS_AXON.html> for the assistant. On some systems the command is `python3`.

Serve the folder instead of double-clicking the files: the pages need a shared origin to talk to each other, and the anatomy model and contacts file are loaded over HTTP.

## NOESIS AXON

Type a command, click the core to speak, or turn on the **Hey Noesis** wake word.

### Things to try

- `open noesis graph`
- `plot sin(x)`
- `start a 25 minute pomodoro`
- `switch to neon theme`
- `set volume to 40`
- `what do you see` (with the camera on)
- `open spotify`

### Features

- **Suite control.** AXON sends commands to open NOESIS tools. Graph, Simulate, Compile, Notes, Pomo and Physics also show a draggable mini orb for reaching it.
- **Local AI.** Llama 3.2 1B runs in the browser through [WebLLM](https://github.com/mlc-ai/web-llm). It needs WebGPU, and the model is downloaded and cached on first use.
- **Camera.** Object detection with TensorFlow.js and COCO-SSD.
- **WhatsApp.** Opens a chat prefilled with your message, using contacts saved locally.
- **Access checklist.** You choose which actions may run without asking. Access can be changed or revoked at any time.

### Windows and macOS

AXON detects the operating system and adjusts the apps and actions it offers. Launching apps works only from `localhost`, `127.0.0.1` or `file:`, and the target app must be installed.

**Windows.** Opens apps such as OneNote, Spotify, Mail, Outlook Calendar, Maps, Settings, To Do, Photos and Camera.

- Volume and appearance commands open the matching Settings page rather than changing the value.
- A browser cannot lock Windows or type into OneNote, so use `Win+L` and add note text yourself.
- Add your own shortcuts by command, then run `show shortcuts` to list them:

  ```text
  save shortcut docs to https://docs.google.com
  ```

**macOS.** Opens apps such as Notes, Music, Mail, Calendar, Messages, FaceTime, Maps, Settings, Reminders and Photos. Some actions use Apple Shortcuts, which you need to create with these names: `Set Volume`, `Toggle Dark Mode`, `Lock Screen`, `Create Note`, `Play YouTube`.

### WhatsApp contacts

Add contacts in the app, or create `apps/local-contacts.json` next to AXON before the first launch:

```json
{
  "alex": "15551234567"
}
```

Use full international numbers, and **never commit this file**. [`local-contacts.example.json`](./apps/local-contacts.example.json) is the empty template.

## Compile language support

| Languages | Where they run |
| --- | --- |
| Python (Pyodide), JavaScript, TypeScript, SQL | In your browser |
| HTML, CSS, Markdown, JSON | Preview or validation in your browser |
| C, C++, Java, Go, Rust, Ruby, PHP | Remotely, through [wandbox.org](https://wandbox.org) |

Remote compilation asks for consent first. Do not submit passwords, keys or private code.

## Privacy and network use

There is no NOESIS server. Notes, files, preferences, contacts and permissions are kept in your browser's `localStorage` or IndexedDB, so clearing site data removes them.

Some features do reach outside your device:

- Libraries, fonts and AI models are downloaded from CDNs and model hosts, so an internet connection is needed for first use.
- Voice input uses the browser's speech recognition, which may send audio to the browser vendor's servers.
- Remote compilation sends your source code to a third party.
- Web searches, websites and WhatsApp messages open in their own services.

## Anatomy model

Biology uses the Écorché model in [`assets/anatomy/ecorche.glb`](./assets/anatomy/ecorche.glb) and [`assets/anatomy/ecorche.structures.json`](./assets/anatomy/ecorche.structures.json). Only the male model is included; the female model is marked as pending.

This is an educational tool, not a medical device. Do not use it for diagnosis or treatment.

## License

The code is released under the [MIT License](./LICENSE), © 2026 Rainberry.

The anatomy model is **not** covered by MIT. It is licensed under **CC BY-SA 4.0** and derived from BodyParts3D and Z-Anatomy. See [`ECORCHE_ATTRIBUTION.md`](./ECORCHE_ATTRIBUTION.md) for the required credits.
