import { test } from 'node:test';
import assert from 'node:assert/strict';
import { livingWorld } from './helpers/living-world.mjs';

// Owner 2026-11-30: during sex both want, the heart (chemistry) goes up even when the model's
// own reading is negative; a stop ends the sex first, so that turn keeps the model's reading.
test('the heart goes up during sex and keeps his reading on a stop', async t => {
  const w = await livingWorld(t);
  await w.call('/api/play/settings', { adult: true });
  w.control.reply = { ...w.control.reply, spark: -1, beat: 'talk', scene_label: 'Egymásra néznek' };
  const chat = await w.start('in_person');
  assert.equal(chat.lines.at(-1).spark, -1, 'outside sex his own reading counts');
  w.app.db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,'$.scene_label',?) WHERE id=?")
    .run('Erőteljes kutyapóz az ágyon', chat.id);
  let talk;
  for (const text of ['Igen.', 'Ne hagyd abba.']) {
    talk = await w.turn(chat, text);
    assert.equal(talk.lines.at(-1).sex_active, true);
    assert.equal(talk.lines.at(-1).spark, 1, 'during sex the heart goes up');
  }
  assert.equal(talk.chemistry, 1, '-1 before the sex, then +1 twice');
  assert.equal(talk.lines.filter(l => l.spark === -1).length, 1);
  const stopped = await w.turn(chat, 'Álljunk meg.');
  assert.equal(stopped.lines.at(-1).sex_active, false);
  assert.equal(stopped.lines.at(-1).spark, -1, 'a stop keeps his own reading');
});
