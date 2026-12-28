// The example projects: made-up sizes, safe to show. A box with a hinged lid (a 3D print design) and a crate with a sliding drawer
// (a construction), each with a model, build steps, a plan, a buy list and an animation of how it works.
const L = (en, nl) => ({ en, nl });
const BLUE = "#2f5fa8", ORANGE = "#e8761e", PALE = "#d9d4c7", WOOD = "#d9b57f", METAL = "#a9aeb6", FRAME = "#8d7b72";

// a small printed box with a lid that turns on a pin at the back
function lidBox() {
  const W = 120, D = 80, H = 45, T = 3;
  const printed = { material: "PLA", made: "print" };
  const wall = (id, name, box) => ({ id, name, color: BLUE, box, ...printed });
  const parts = [
    wall("base", L("Base", "Bodem"), [0, 0, 0, W, D, T]),
    wall("front", L("Front wall", "Voorwand"), [0, 0, T, W, T, H]),
    wall("rear", L("Back wall", "Achterwand"), [0, D - T, T, W, D, H]),
    wall("west", L("Side wall", "Zijwand"), [0, T, T, T, D - T, H]),
    wall("east", L("Side wall", "Zijwand"), [W - T, T, T, W, D - T, H]),
    { id: "lid", name: L("Lid", "Deksel"), group: "lid", color: ORANGE, box: [0, 0, H, W, D, H + 4], ...printed },
    { id: "grip", name: L("Grip", "Greep"), group: "lid", color: ORANGE, box: [W / 2 - 12, -6, H, W / 2 + 12, 0, H + 4], ...printed },
    { id: "pin", name: L("Hinge pin", "Scharnierpen"), color: PALE, cyl: { axis: "x", c: [D + 2, H + 2], r: 2, from: -4, to: W + 4 }, ...printed },
  ];
  const steps = [
    { title: L("Print the box", "Print de bak"), add: ["base", "front", "rear", "west", "east"] },
    { title: L("Set the lid on top", "Leg het deksel erop"), add: ["lid", "grip"], from: "z" },
    { title: L("Push the hinge pin through", "Duw de scharnierpen erdoor"), add: ["pin"], from: "x" },
  ];
  const scenes = [{
    title: L("How it works", "Zo werkt het"), duration: 6,
    tracks: [{ parts: ["lid"], type: "turn", axis: "x", pivot: [0, D + 2, H + 2], keys: [[0.5, 0], [2.5, -100], [3.5, -100], [5.5, 0]] }],
    captions: [[0, L("Lift the grip: the lid turns back on the pin.", "Til de greep op: het deksel draait om de pen naar achteren.")]],
  }];
  return { parts, steps, scenes, groups: { lid: L("Lid and grip", "Deksel en greep") } };
}

// a box without a front, with a drawer that slides out
function crate() {
  const W = 400, D = 300, H = 180, T = 18;
  const wood = { material: "Plywood", made: "saw" };
  const side = (id, x) => ({ id, name: L("Side", "Zijkant"), color: WOOD, box: [x, 0, 0, x + T, D, H], ...wood });
  const parts = [
    { id: "bottom", name: L("Bottom", "Bodem"), color: WOOD, box: [T, 0, 0, W - T, D, T], ...wood },
    side("left", 0), side("right", W - T),
    { id: "back", name: L("Back", "Achterkant"), color: WOOD, box: [T, D - T, T, W - T, D, H], ...wood },
    { id: "top", name: L("Top", "Bovenkant"), color: WOOD, box: [0, 0, H, W, D, H + T], ...wood },
    { id: "floor", name: L("Drawer floor", "Ladebodem"), group: "drawer", color: "#efe3c8", box: [T + 2, 0, T + 2, W - T - 2, D - T - 4, T + 14], ...wood },
    { id: "front", name: L("Drawer front", "Ladefront"), group: "drawer", color: "#c98f4a", box: [T + 2, -T, T + 2, W - T - 2, 0, H - 4], ...wood },
    { id: "knob", name: L("Knob", "Knop"), group: "drawer", color: METAL, cyl: { axis: "y", c: [W / 2, H / 2], r: 12, from: -T - 16, to: -T }, made: "bought" },
  ];
  const steps = [
    { title: L("Screw the sides to the bottom", "Schroef de zijkanten op de bodem"), add: ["bottom", "left", "right"], from: "z" },
    { title: L("Fit the back", "Plaats de achterkant"), add: ["back"], from: "y" },
    { title: L("Close the top", "Sluit de bovenkant"), add: ["top"], from: "z" },
    { title: L("Slide the drawer in", "Schuif de lade erin"), add: ["floor", "front", "knob"], from: "-y" },
  ];
  const scenes = [{
    title: L("How it works", "Zo werkt het"), duration: 6,
    tracks: [{ parts: ["drawer"], type: "slide", keys: [[0.5, [0, 0, 0]], [2.5, [0, -220, 0]], [3.5, [0, -220, 0]], [5.5, [0, 0, 0]]] }],
    captions: [[0, L("Pull the knob: the drawer slides out on its floor.", "Trek aan de knop: de lade schuift op zijn bodem naar buiten.")]],
  }];
  return { parts, steps, scenes, groups: { drawer: L("Drawer", "Lade") } };
}

const line = (en, nl, qty = 1, unit = "") => ({ name: L(en, nl), qty, unit });
const plan = (...steps) => steps.map(([en, nl]) => ({ text: L(en, nl) }));

export function demoProjects() {
  return [
    {
      id: "lid-box", kind: "print", category: "storage", state: "planned",
      name: L("Box with a hinged lid", "Doos met scharnierdeksel"),
      summary: L("A small printed box whose lid turns on one pin. Example project with example sizes.", "Een klein geprint doosje met een deksel dat om één pen draait. Voorbeeldproject met voorbeeldmaten."),
      statusNote: L("Example: nothing printed.", "Voorbeeld: niets geprint."),
      warnings: [L("Example sizes. Not printed or tested.", "Voorbeeldmaten. Niet geprint of getest.")],
      plan: plan(["Check the pin fit with a test piece", "Test de passing van de pen met een proefstukje"], ["Print the box and the lid", "Print de bak en het deksel"], ["Fit the pin", "Plaats de pen"]),
      bom: [line("PLA filament", "PLA-filament", 80, "g")],
      model: lidBox(),
    },
    {
      id: "drawer-crate", kind: "construction", category: "storage", state: "idea",
      name: L("Crate with a drawer", "Kist met lade"),
      summary: L("A plywood box with one sliding drawer. Example project.", "Een multiplex kist met één schuiflade. Voorbeeldproject."),
      statusNote: L("Example: only an idea.", "Voorbeeld: alleen een idee."),
      warnings: [L("Example sizes. Measure before cutting.", "Voorbeeldmaten. Meet na vóór het zagen.")],
      plan: plan(["Cut the panels", "Zaag de panelen"], ["Sand the edges", "Schuur de randen"], ["Screw together", "Schroef in elkaar"]),
      bom: [line("Plywood 18 mm", "Multiplex 18 mm", 1, "sheet"), line("Screws 4 x 40", "Schroeven 4 x 40", 20), line("Knob", "Knop")],
      model: crate(),
    },
  ];
}
