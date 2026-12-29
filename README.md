# Workshop

**Things to build and 3D print: plans, parts, a 3D model with build steps and animations, and the files**

![Node 26](https://img.shields.io/badge/Node_26-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white) ![lit-html](https://img.shields.io/badge/lit--html-324FFF?style=flat-square&logo=lit&logoColor=white) ![no build step](https://img.shields.io/badge/no_build_step-555555?style=flat-square) [![Apache 2.0](https://img.shields.io/badge/licence-Apache_2.0-blue?style=flat-square)](LICENSE)

[What it does](#what-it-does) · [Features](#features) · [How it is built](#how-it-is-built) · [Run](#run) · [Security](#security) · [Credits](#credits-and-licence)

<img src="docs/screenshots/box-3d.png" width="697" alt="The example box with a hinged lid in the 3D view, with the parts list beside it">

## What it does

- Keeps what you want to build or print in one list, by kind and status.
- Shows Blender renders and models of a project when the user data folder has a `3d-library` for it.
- Shows each project in 3D: turn it, switch parts off, pull it apart and follow the build steps.
- Plays animations of how a thing works.
- Keeps warnings, plan, shopping list, cut list, documents and files with the design.

Also called *Werkplaats* in Dutch. The screenshots are dark theme and show the made-up example profile.

## Features

| Feature | What you get |
| --- | --- |
| **Projects** | Constructions and 3D prints with a status (idea to done) and a category, filtered with one click. |
| **3D view** | Drag or use the keys to turn, zoom, switch parts off, pull the model apart. |
| **Build steps** | One step at a time, with what is added and how. |
| **Animations** | Moving parts slide and turn, with a caption that says what happens. |
| **Documents** | Existing PDFs shown in the page, to print or download as they are. |
| **Files and pictures** | Every file of a project, kept in its folders, with a picture gallery that opens folder by folder. |
| **Lists** | Parts list, cut list and print list from the model; a shopping list to tick off. CSV export. |
| **Your own projects** | Type one in, with boxes and cylinders that can slide or turn. |
| **Example profile** | A fresh clone opens `jane-doe`: a box with a hinged lid and a drawer crate, with example sizes. |

### The list

<img src="docs/screenshots/workshop.png" width="900" alt="The project list of the example profile with the suite menu on the left">

### A lid that turns, animated

<img src="docs/screenshots/box-lid.png" width="697" alt="The lid of the example box halfway through its animation">

### A drawer that slides, animated

<img src="docs/screenshots/crate-drawer.png" width="697" alt="The drawer of the example crate pulled out in the animation">

### Build steps

<img src="docs/screenshots/build-steps.png" width="697" alt="The third build step of the example box">

## How it is built

![How Workshop works](docs/diagrams/how-it-works.svg)

| Layer | How |
| --- | --- |
| Front end | lit-html; the shared UI library with its 3D model viewer and PDF view; English and Dutch |
| Back end | Node built-ins, mounted in the local Personal suite under `/workshop/` |
| Data | One versioned JSON file per profile and one folder per project, outside the repository |
| Speed | The 3D view is drawn on a canvas by the shared library, with no 3D engine |
| Safety | Every input is checked on the server; only files listed for a project are served |
| Quality | `node --test tests/` |

## Run

Needs **Node 26**, inside the [web apps checkout](https://github.com/or1n/or1ns-web-apps) (it provides `shared/`). Double-click `Start Workshop.cmd`, or start the Personal suite and open `http://localhost:<port>/workshop/`:

```powershell
node personal/tray/server.mjs
```

## Security

Listens on this PC only; writes need the app's own header and a local Origin. Projects and files are saved outside the repository. Nothing the app shows proves that a design is safe.

Report a problem privately through this repository's GitHub security advisories.

## Related

**Personal suite:** [Home Inventory](https://github.com/or1n/or1ns-web-home-inventory) · [Planner](https://github.com/or1n/or1ns-web-planner) · [Tray](https://github.com/or1n/or1ns-web-personal-tray)

[All repositories](https://github.com/or1n/or1ns-web-apps) · [Shared UI library](https://github.com/or1n/or1ns-web-shared)

## Credits and licence

Code and design by or1n, under the [Apache License 2.0](LICENSE) ([NOTICE](NOTICE)). Third-party material is listed in [CREDITS.md](CREDITS.md) and keeps its own terms.

<!-- shared:begin -->
> [!NOTE]
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself.
<!-- shared:end -->
