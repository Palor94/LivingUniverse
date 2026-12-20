import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

// Exercise the shared storage operations directly against a disposable catalogue.
export function catalogueDb(db,root,dataDir){
  return {
    db,root,dataDir,
    one:(sql,...values)=>db.prepare(sql).get(...values),
    all:(sql,...values)=>db.prepare(sql).all(...values),
    run:(sql,...values)=>db.prepare(sql).run(...values),
    fail:(message,status=400)=>Object.assign(new Error(message),{status}),
    fingerprint:async file=>createHash('sha256').update(await readFile(file)).digest('hex'),
    transaction(fn){
      db.exec('BEGIN IMMEDIATE');
      try{const result=fn();db.exec('COMMIT');return result;}
      catch(error){db.exec('ROLLBACK');throw error;}
    }
  };
}
