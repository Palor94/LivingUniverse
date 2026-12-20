// Stable actor bindings. No profile, appearance, schedule or relationship data.
const byId=new Map([
  ['1f3927c7-497f-45ae-8940-eb6bbf6785a7','pakozdi'],
  ['c12f1678-d524-42b0-b165-f8634ae1d618','attila'],
  ['58de666b-a5d3-4a31-8ba1-d2946b522f4f','dani'],
  ['aa0e83d9-5329-4b05-8b40-1418289641d0','dezso'],
  ['a3959a61-2ec4-4ba9-853d-edb2d292496e','marko'],
  ['cfb8e8dc-80d0-4c39-a560-a0bed09255fe','norbi'],
  ['2cd0be95-2a3e-4807-8ff5-06350a793b17','nicolas'],
  ['ff7e2d8b-18b9-4787-baf1-542abffb53ab','peter'],
  ['13f4bcea-1b77-42bf-be82-e284922f1fd5','domi'],
  ['9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23','mark'],
  ['fc62d28f-1506-4d37-9796-b0c90ea5f227','jiwan'],
  ['170264f0-7da7-4d9a-acbd-d3dfc13bdbdf','kornel'],
  ['5e8d7121-c590-4332-bd49-bf814503ba36','zoli'],
  ['d48cb682-e197-436e-b6c7-e0fa8401073d','barni'],
  ['aea9bc09-949a-41e3-848a-4bc2ff8c87cb','abel'],
  ['edbdd2a2-88a5-4519-b37f-13cd08738122','gabor']
]);
export const featuredKey=id=>byId.get(id)??null;
export const featuredIds=Object.freeze([...byId.keys()]);
