import fs from 'node:fs';

const path = 'src/games/trc-danfo/game/characters/mixamoManifest.ts';
let s = fs.readFileSync(path, 'utf8');
if (!s.includes("from '../assets/publicAssetUrl'")) {
  s = s.replace(
    'export type CharacterRoleSlot =',
    "import { publicModelUrl } from '../assets/publicAssetUrl';\n\nexport type CharacterRoleSlot =",
  );
}
s = s.replace(/'\/assets\/([^']+)\.fbx'/g, (_m, p) => `publicModelUrl('${p}', 'fbx')`);
fs.writeFileSync(path, s);
console.log('rewrote', (s.match(/publicModelUrl\(/g) || []).length, 'urls');
