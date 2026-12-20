import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createApp} from '../app/server.mjs';

import {installFolderSync} from '../app/folder-sync.mjs';
import {catalogueDb} from './helpers/catalogue-db.mjs';

test('character folders reuse existing contents, reject unsafe ownership/paths and roll back failed creation',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-character-folders-')),root=path.join(temp,'media'),dataDir=path.join(temp,'data');
  await fs.mkdir(root);
  const app=await createApp({root,dataDir,privateAccess:null});
  const {createCharacterWithFolder}=installFolderSync({...catalogueDb(app.db,root,dataDir),moving:new Set(),isScanning:()=>false});
  try{
    const create=(name,id=randomUUID())=>createCharacterWithFolder(id,name);
    for(const name of ['CON','../Escape','A/B','A:B','Trailing.','app','tests','.hidden'])await assert.rejects(create(name),{status:400},name);
    assert.equal(app.db.prepare('SELECT COUNT(*) n FROM characters').get().n,0);
    await fs.mkdir(path.join(root,'Existing'));await fs.writeFile(path.join(root,'Existing','original.txt'),'keep original');const id=randomUUID(),reused=await create('Existing',id);assert.equal(reused.folder_created,false);
    assert.equal((await create('Existing',id)).folder_created,false);
    await assert.rejects(create('existing'),{status:409});await assert.rejects(create('Another',id),{status:409});
    const record=app.db.prepare('SELECT * FROM characters WHERE id=?').get(id);assert.equal(record.biography,'Nem: férfi.');
    assert.equal(await fs.readFile(path.join(root,'Existing','original.txt'),'utf8'),'keep original');assert.equal(app.db.prepare('SELECT COUNT(*) n FROM depictions').get().n,0);
    await fs.mkdir(path.join(root,'CaseFolder'));const casing=await create('casefolder');assert.equal(casing.folder,'CaseFolder');assert.equal(casing.folder_created,false);
    await fs.writeFile(path.join(root,'Occupied'),'keep file');await assert.rejects(create('Occupied'),{status:409});assert.equal(await fs.readFile(path.join(root,'Occupied'),'utf8'),'keep file');
    app.db.prepare('INSERT INTO sorted_folders VALUES(?,?)').run('Owned',id);await assert.rejects(create('Owned'),{status:409});await assert.rejects(fs.stat(path.join(root,'Owned')),{code:'ENOENT'});
    app.db.prepare('INSERT INTO locations VALUES(?,?,?,NULL,?,?)').run(randomUUID(),'Place','place','Location folder','now');await assert.rejects(create('Location folder'),{status:409});
    const outside=path.join(temp,'outside');await fs.mkdir(outside);await fs.writeFile(path.join(outside,'keep.txt'),'untouched');try{await fs.symlink(outside,path.join(root,'Linked'),'junction');await assert.rejects(create('Linked'),{status:403});}catch(e){if(!['EPERM','EACCES'].includes(e.code))throw e;}assert.equal(await fs.readFile(path.join(outside,'keep.txt'),'utf8'),'untouched');
    app.db.exec("CREATE TRIGGER reject_folder_creation BEFORE INSERT ON sorted_folders WHEN NEW.folder IN ('Rollback new','Rollback existing') BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
    await assert.rejects(create('Rollback new'),{status:409});await assert.rejects(fs.stat(path.join(root,'Rollback new')),{code:'ENOENT'});assert.equal(app.db.prepare("SELECT COUNT(*) n FROM characters WHERE name='Rollback new'").get().n,0);
    await fs.mkdir(path.join(root,'Rollback existing'));await fs.writeFile(path.join(root,'Rollback existing','keep.txt'),'preserve');await assert.rejects(create('Rollback existing'),{status:409});assert.equal(await fs.readFile(path.join(root,'Rollback existing','keep.txt'),'utf8'),'preserve');assert.equal(app.db.prepare("SELECT COUNT(*) n FROM characters WHERE name='Rollback existing'").get().n,0);
    const offline=path.join(temp,'offline');assert.equal(path.dirname(root),temp);assert.equal(path.dirname(offline),temp);await fs.rename(root,offline);await assert.rejects(create('Unavailable'),{status:409});assert.equal(app.db.prepare("SELECT COUNT(*) n FROM characters WHERE name='Unavailable'").get().n,0);await fs.rename(offline,root);
    assert.equal(app.db.prepare('SELECT COUNT(*) n FROM characters').get().n,2);assert.equal(app.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  }finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true});}
});
