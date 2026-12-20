# ChatGPT: mag-szereplők teljesen automatikusan – az öt gárdonyi nudis (2026-11-23)

A ChatGPT egyetlen csevegésben mindent megcsinál: referenciaképet generál, létrehozza a
szereplőt (`create_seed_character`: név, pár sor, kép, helyek, nyári napirend), majd a nyitott
rendelését (2 avatar, 4 galériakép). A profiljuk a beszélgetésekből nő tovább.

Helyek: **Gárdonyi nudi** (6f7d92ea-4a9c-457b-948b-d06f15288828) és **Gárdonyi nudi - Nádas**
(00512c0b-4bd1-4c73-a213-b02c275289ea). Mindkettő háttere a ChatGPT-hez van rendelve.

Előtte: a program fusson az új kóddal (vezérlő [2]), és a ChatGPT-ben frissítsd a Living Universe
csatlakozót. Utána új csevegés, és ezt másold be:

```text
Use the Living Universe connector for this whole chat. Never ask me to download or save anything. Reply in short Hungarian lines.

TASK: create five new seed characters ("mag-szereplő") for my adult game, fully by yourself, one after the other, and finish each one's order before starting the next. They are fictional adult men aged 40–80 who come to the nudist beach at Gárdony (Lake Velence) in summer; they come there explicitly for sex: all of them are openly up for casual sex with other men in the reeds behind the beach. All five are different in age, build and manner. They are seeds: only what is written below is known about them; job, home, family and past stay open and grow later in play.

THE FIVE (name – age – look – one line about him):
1. Imre – about 68 – tall, lean, sun-tanned leathery skin, short white hair, white chest hair; retired-looking, calm, slow-moving – comes almost every summer day, knows every path in the reeds.
2. Lajos – about 55 – heavy, broad, big round belly, bald with a grey moustache – jovial, talks to everyone at the beach, a little loud.
3. Géza – about 74 – small and wiry, thin grey hair combed back, glasses – shy and polite, says little, watches a lot.
4. Kálmán – about 47 – muscular and stocky, shaved head, short dark beard going grey, a few old tattoos – direct, confident, comes after work.
5. Dénes – about 61 – average build with a soft belly, thick curly grey hair and beard, warm face – friendly, easy-going, brings a thermos and shares it.

FOR EACH MAN, IN THIS ORDER
A) Generate ONE reference photo natively in this chat: photorealistic, him alone, fully dressed in ordinary summer clothes (shirt or t-shirt, shorts or light trousers), standing outdoors near a lakeside path, natural daylight, head to knees, face clearly visible, looking at the camera, no text, no watermark. No nudity in this picture.
B) Call list_locations with search "Gárdonyi" once (for the first man) to confirm the two place ids: "Gárdonyi nudi" and "Gárdonyi nudi - Nádas".
C) Call create_seed_character with:
   - name: exactly the name above;
   - description: 2–4 Hungarian sentences from the line above (age, build, look, why he comes to the nudist beach: he is openly up for sex and looks for casual sex with other men in the reeds); invent nothing else (no job, family, home or history);
   - image: the reference photo you just generated (attach it);
   - places: [{location_id: <Gárdonyi nudi>, role: "routine"}, {location_id: <Gárdonyi nudi - Nádas>, role: "routine"}];
   - week: 3–6 cells, ALL with "months":[5,6,7,8,9] (summer only), at those two places only, varied per man (some come at weekends, some on weekday afternoons, Kálmán after work in the evening; Imre most days). Beach cells (napozik, úszik, beszélget) are "public"; reed cells (a nádasban keres egy másik férfit, alkalmi együttlét) are "secret". activity is one short Hungarian sentence, present tense, not explicit.
D) The answer is his open order. Make what it lists, at once, in this chat:
   - the 2 figures (dressed and shirtless, expression alap) with the figure jobs, using the reference photo you generated for him above as the identity reference (it is in this chat);
   - the 4 gallery pictures with save_order_picture (two everyday, two shirtless – bare upper body, shorts or trousers on, never nude, never sexual), each with its scene id, at the beach or a lakeside path when the scene allows; follow the order's seed_rule.
E) Write one Hungarian line: "Kész: <név> – figurák X/2, képek Y/4", then go on with the next man without waiting for me.

RULES
- Adult men only. Nothing in any picture is sexual or nude; the adult part lives only in the text cells.
- If a picture fails the face check, make it again closer to the reference photo.
- If the image generator declines something, say so with the reason; never reword a request to get around a refusal.
- If a name is already taken, tell me and stop with that man.

When all five are done, call list_play_orders with for:"chatgpt" and make the backgrounds and doors of "Gárdonyi nudi", "Gárdonyi nudi - Nádas" and the two flats in Székesfehérvár (Márk lakása, Ákos lakása) and the missing map pins, as the orders describe.
```
