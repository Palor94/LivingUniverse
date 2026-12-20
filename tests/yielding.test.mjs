// Resistance that gives way (owner 2026-11-30): a contrary character's refusals in a physical
// scene do not loop; after a few he gives up the fight against his desire or ends it. Synthetic lines.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {isRefusal,resistanceState,yieldingNote} from '../app/play/yielding.mjs';

test('stop words and "it is a mistake" count as refusals, negated stops do not', () => {
  for(const line of ['Vedd ki a szádból.','*mozdulatlanul* Szállj le.','Elég. Ez nem játék.','Az csak egy hiba volt.','Nem akarom.','Ez nem jó ötlet.','Az csak reflex.','Nem ma este, és nem oda.'])
    assert.equal(isRefusal(line),true,line);
  for(const line of ['Ne hagyd abba.','Ne vedd ki.','Nem akarom, hogy abbahagyd.','Rendben. Folytasd.','Ne siess, van időnk.','Elég volt a beszédből, gyere ide.','Ne állj meg.','Így. Pont így.'])
    assert.equal(isRefusal(line),false,line);
});

test('a repeated objection still needs clarification',()=>{
  assert.match(yieldingNote(resistanceState(['Szállj le.','Szállj le.','Szállj le.'])),/kölcsönös szándékkal/);
  assert.equal(yieldingNote(resistanceState(['Ne állj meg.'])),'');
});

test('Play wires the note into a physical in-person scene with his own desires in the prompt', async () => {
  const source=await readFile(new URL('../app/play-mode.mjs',import.meta.url),'utf8');
  assert.match(source,/const physicalNow=channel==='in_person'&&stage!=='none'&&INTIMATE_WORDS\.test/);
  assert.match(source,/const fullProfile=!useOpenAI&&channel==='in_person'&&!stopping&&\s*\(intimate\|\|physicalNow\|\|!approach&&intimacyStage\(cid\)==='intimate'\)/);
  assert.match(source,/profileText\(speakerProfile,\{explicit:fullProfile/);
  assert.match(source,/\.\.\.\(resistanceNote\?\[resistanceNote\]:\[\]\)/);
});
