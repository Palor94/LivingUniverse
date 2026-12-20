// Reviewed connections between existing places. IDs survive renames. These
// replace the inferred parent link only where the photographed route is
// more specific. Never infer all-to-all access from shared catalogue folders.
export const approaches=new Map([
  ['e8d50b10-4190-4827-910a-41cd1eedab9a','97085ada-5f68-4042-98c6-4893acc4ee7d'], // Korona corridor via changing room
  ['201af5a3-f696-4a5d-a393-4dcbd9972f42','e8d50b10-4190-4827-910a-41cd1eedab9a'], // Korona pool via corridor
  ['9f758674-0e75-4eb3-969a-450d762e65ed','36024974-0005-4b12-a398-478f30cd9113'], // Duna corridor via changing room
  ['a5d9323f-d606-4ad2-a565-a4d4788b378b','9f758674-0e75-4eb3-969a-450d762e65ed'], // Duna pool via corridor
  ['271b1483-5193-4ccc-9b29-602c6aa05ccc','1ae4ca9e-9d23-4f96-84c9-cbec0e3f3fba'], // Hut interior via clearing
]);
export const paths=[
  ['201af5a3-f696-4a5d-a393-4dcbd9972f42','1cd60862-6094-461e-bb8f-61199146fa19'], // Pool opens onto sauna
  ['a5d9323f-d606-4ad2-a565-a4d4788b378b','36024974-0005-4b12-a398-478f30cd9113'], // Pool opens onto changing room
  ['7b6bdbff-c46a-400d-ad83-1743af0bea6d','fed31bc5-44d8-4f72-8a95-161bbc3bc72e'], // Village trail marked at both ends
];

// Bind photographic corrections to the exact backdrop and destination.
// A later edit, removal or replacement picture takes precedence. For a
// doubtful opening use a direction instead of putting a pin on furniture.
export const reviewedMarks=[
  ['976cc5a1-674f-40f5-beef-06832243ecec','6759972d-cd9d-47be-aa09-447686590488',{dir:'left'},{dir:'left',x:.27,y:.45}], // Old suite pin sat on reception desk.
  ['523aad9e-c656-42a3-9a37-0947bef5dd78','232e70d5-7935-4eaa-bc2b-90a6bd4c18b2',{"x":0.046,"y":0.56},null], // Open door at left
  ['fff0d2ca-03c8-49a1-b063-3c048e70618a','271b1483-5193-4ccc-9b29-602c6aa05ccc',{"x":0.615,"y":0.62},null], // Hut entrance
  ['191ac436-bab5-4ea9-839e-f157901fae08','6cd7e027-3b88-4f8d-a4db-736794894b07',{"dir":"back"},{"dir":"back","x":0.675,"y":0.39}], // Exit behind camera, old pin over urinals
  ['714be904-bf51-460d-901b-ea3a0fa8ca36','00512c0b-4bd1-4c73-a213-b02c275289ea',{"x":0.17,"y":0.59},null], // Path through reeds
  ['bd8b3de2-6be0-4dc9-acaf-8999ddfbb2d9','draft:127867e1-ae14-47b6-b157-39fdd32e88fe',{"x":0.83,"y":0.59},{"dir":"back"}], // Open street entrance
  ['48747726-96c4-45f8-bac1-53ee93e8cc63','be9e556e-37c9-4976-ab7f-d14cabfe7b7c',{"x":0.48,"y":0.49},{"dir":"back"}], // Shopping centre entrance
  ['c8b091a2-45c4-473f-a1f5-1d1c59839375','draft:127867e1-ae14-47b6-b157-39fdd32e88fe',{"x":0.49,"y":0.69},{"dir":"forward","x":0.738,"y":0.641}], // Path instead of lawn
  ['35bdd12d-1e17-4a25-aef5-1a314baa5ee2','aa206bee-b3b8-417b-a162-c014c6aa5031',{"x":0.826,"y":0.47},{"dir":"right","x":0.74,"y":0.33}], // Ward doorway instead of blank wall
  ['6f9ac9d9-919e-4105-b1fb-b05b82ddfb01','draft:fc463f3b-8cbf-45bb-9126-8839120c0764',{"dir":"back"},{"dir":"back","x":0.572,"y":0.791}], // Unseen street exit, old pin on floor
  ['6f9ac9d9-919e-4105-b1fb-b05b82ddfb01','69b30852-a309-491f-bac5-4f03134dfd89',{"dir":"back"},{"x":0.655,"y":0.79}], // Yard not identifiable on corridor floor
  ['738c57c4-52be-4b5d-b98a-823902ae4452','1ae4ca9e-9d23-4f96-84c9-cbec0e3f3fba',{"dir":"back"},null], // Step into clearing
  ['8ed93946-1b1d-4274-a209-5f4edcd247d0','1ae4ca9e-9d23-4f96-84c9-cbec0e3f3fba',{"dir":"back"},null], // Leave hut
  ['8720653e-7daa-47c7-846e-e6d72cf46e85','314c6b11-8d8d-42de-95b0-588b6fcfeb01',{"dir":"right"},null], // Parking area
  ['8720653e-7daa-47c7-846e-e6d72cf46e85','86a51ca8-89ae-49d8-b277-05c5b0e627b7',{"dir":"forward"},{"x":0.518,"y":0.433}], // Individual cubicle is not visible outside
  ['8720653e-7daa-47c7-846e-e6d72cf46e85','e5302aa7-e270-4cfb-a552-72c8e6dfc5e5',{"dir":"forward"},{"x":0.597,"y":0.412}], // Individual cubicle is not visible outside
];
