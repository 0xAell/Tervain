import * as T from 'three';
import { box, material } from './models.js';

export const hammerTool = 4;

const bladeParts = new Set(['M_Tervain_bronze_aged', 'M_Tervain_steel_blade']);
const toolAssets = ['field-hatchet', 'field-pickaxe', 'field-sickle'];

export class GatherTool {
  constructor(hero, models) {
    this.sword = [];
    this.models = [];
    this.current = -1;
    const hand = hero.getObjectByName('HandR') ?? hero.getObjectByName('Hand.R');
    if (!hand) return;
    hero.traverse(mesh => {
      if (mesh.isSkinnedMesh && bladeParts.has(mesh.material.name)) this.sword.push(mesh);
    });

    const grip = new T.Group();
    // The Vale kit authors its tools with the grip at the origin and the shaft along +Y.
    grip.position.set(0, .055, -.012);
    grip.rotation.x = .46;
    grip.scale.setScalar(.82);
    hand.add(grip);
    this.models = toolAssets.map((slot, index) => {
      const tool = models.templates.get(slot)?.scene.clone(true);
      if (!tool) return null;
      tool.traverse(mesh => {
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        // The recipes use stone heads and a copper sickle. Retain the authored grips.
        if (mesh.material.name === 'Vale_Steel')
          mesh.material = material(index < 2 ? 'Stone' : 'Copper');
        else if (index < 2 && mesh.material.name === 'Vale_IronDark') mesh.material = material('Schist');
      });
      tool.visible = false;
      grip.add(tool);
      return tool;
    });
    const hammer = new T.Group();
    box(hammer, 'Wood', 0, .20, 0, .045, .40, .045);
    box(hammer, 'IronDark', 0, .39, 0, .17, .078, .071);
    hammer.visible = false;
    grip.add(hammer);
    this.models.push(hammer);
  }

  show(tool) {
    if (tool === this.current) return;
    this.current = tool;
    for (const part of this.sword) part.visible = tool < 0;
    this.models.forEach((model, index) => { if (model) model.visible = tool === index + 1; });
  }
}
