import {installShoreWeekend} from './play/shore-weekend.mjs';
import {privateExchanges} from './play/private-exchanges.mjs';
import {encounterPlan,checkSequence,STEP_LIMIT_USD,departureReaction} from './play/encounter-plans.mjs';
import {physicalNetwork} from './physical-network.mjs';
import {roomTargets,proposedRoom,pendingRoom,acceptedRoom,arrivalMemo,arrivalHint,roomHint,roomCard} from './play/room-move.mjs';
import {privateLifeCast} from './private-life.mjs';
import {installRoomLife,socialRoom} from './play/room-life.mjs';
import {planPresence} from './play/intimate-presence.mjs';
import {voiceVariety,palorAddress,addressDraft,dialogueProfile,currentExamples} from './play/voice-variety.mjs';
import {createSceneSurroundings} from './play/scene-surroundings.mjs';
import {encounterMemory,verifiedPairRecall} from './play/encounter-memory.mjs';
import {encounterPortrait} from './play/private-wishes.mjs';
import {adultCastMember} from './play/desire.mjs';
import {controlView,setControl,steppedOut} from './play/scene-control.mjs';
import {installIntentVisits,visitPhase,visitVenue} from './play/intent-visits.mjs';
import {venueKind} from './play/venue-life.mjs';
import {routineWeek} from './play/routine-week.mjs';
import {applyGuestPeriods} from './play/guest-routine.mjs';
import {groupMemoOf,groupIsIntimate,groupKissInvitation,groupWitnesses,listeningGroup,witnessedSummary,groupReplyStream,groupTravelAnswers} from './play/group-conversation.mjs';
import {district} from './district-paths.mjs';
import {placeLife,dropInAllowed,detourConflict} from './play/place-life.mjs';
import {initiative,flirtingStyle,placeBehavior,INVITATION_RATES,FLIRTING_RULE} from './play/lifelike.mjs';
import {appearanceSummary} from './profile-prompt.mjs';
import {dialogueWindow,momentLines} from './play/dialogue-context.mjs';
import {leisurePlace,projectPlace} from './play/featured-places.mjs';
import {projectMoments,projectHint,putAside} from './play/featured-stories.mjs';
import {personalDecisions,personalReturn,returnHint,choosePersonalLead} from './play/personal-returns.mjs';
import {BODY_CONTINUITY_HU} from './body-continuity.mjs';
import {cleanRoomCalibration} from './room-calibration.mjs';
import {routineMovement,movementOpening} from './play/routine-movement.mjs';
import {scheduledSprite} from './play/scheduled-sprite.mjs';
import {featuredActor,observedRoutine,homeScene,homeContext,sleepPlacement} from './play/home-scenes.mjs';
import {asleepAt,sleepActivity} from './play/sleep.mjs';
import {CANOPY_ART,canopyArt,roomProject,roomProjectContext} from './play-room-project.mjs';
import {ROOM as dormRoom,JIWAN,KORNEL,dormObservation} from './public/play-dorm.js';
import {intimateTopic} from './play/intimate-topic.mjs';
import {pakozdParking,gardonyNudi} from './public/room-layout.js';
import {entryPose} from './public/gardony-staging.js';
import {installInitiatives} from './play/initiative-events.mjs';
import {visibleOutfit,calibratedRoom,roomPoseSprite} from './public/play-scene.js';
import {outfitExpressions,visiblePosture,assignActivitySlots,activitySlotPose,stillAsleep} from './public/play-seating.js';
import {poseCoverage} from './play/pose-coverage.mjs';
import {spritePlanner} from './play/sprite-planner.mjs';
import {wardrobeCoverage} from './play/wardrobe-coverage.mjs';
import {installPlayTurnRevisions} from './play-turn-revisions.mjs';
// Play mode v1: Palor moves on the creator's location tree, sees who is where, and talks
// live with characters (Grok via the world engine's capped ask()). Ending a conversation
// is a save point: both sides get a memory, the character's level towards Palor may move
// by one step, and the world engine sees it as an event of the day.
// Knowledge boundary: a character's prompt gets his own profile, his own note about
// Palor, his memories and today's events. Palor's private notes about him never go in.
import {readFileSync,promises as fs} from 'node:fs';
import path from 'node:path';
import {poses,posePair,compatible,applyPose} from './pose-templates.mjs';
import {poseSVG} from './pose-render.mjs';
import {poseMeasures} from './pose-measures.mjs';
import {dimensions,detailViews,motionPreview,sequencePreview,fitNote} from './pose-preview.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {narratorInput} from './public/narrator-input.js';
import {installActivityCatalogue,activitiesFor} from './play/activities.mjs';
import {encounterBeat,installSoloActivities,OUTDOOR_MEETINGS,placeChain,publicVisitPlace,soloActivitiesAt} from './play/solo-activities.mjs';
import {installVenueEpisodes} from './play/venue-episodes.mjs';
import {installEncounters,preferredActivity,activityPrompt,invitationFor,walkOffer} from './play/encounters.mjs';
import {sideGame,sideGameVenue,sideGameTitle} from './play/side-games.mjs';
import {SLOTS,LEVELS,WEEKDAYS,localDay,slotIndexAt,worldDayAt,weekdayOf,addDays,clip} from './world-common.mjs';
import {createTalkHistory} from './talk-history.mjs';
import {createSharedEncounters} from './shared-encounters.mjs';
import {createLocationTree} from './location-tree.mjs';
import {installSceneImages} from './scene-images.mjs';
import {describeTalkScene} from './scene-description.mjs';
import {createMediaDirector,imageSize} from './media-director.mjs';
import {partialJsonString} from './world-ai.mjs';
import {ROLE_TEXT,describeActivity,moodOf,LEVEL_STYLE,CLOSENESS_RULES,TIME_MOOD,BEATS,BEAT_WANT,MAX_DAILY_RISES,PACES,PACE_TEXT,PHONE_MOODS,NARRATION_RULE,MOVE_ON_RULE,NARRATED_NOW,GROUP_NARRATION_RULE,NARRATION_FACT} from './play/rules.mjs';
import {createPlayScenes} from './play/scenes.mjs';
import {palorVoice,palorCard,speechOf,PALOR_VOICE_HEAD,CHOICE_RULES} from './play/palor-voice.mjs';
import {castProfileTexts} from './profile-prompt.mjs';
import {voiceReminder,groupVoiceReminder} from './voice-reminder.mjs';
import {openerLine,talkTicLine,cadenceHint,replyIssues,rewriteNote,repairDemonstrative} from './reply-check.mjs';
import {speechHint,turnDelivery,reviewSpeech,improvedDraft,lightenAside,recentAddress,easeAddress,recentHum,varyAction,repeatedStarts,varyStart} from './play/dialogue-style.mjs';
import {pickChoices,augmentChoices,choiceList,playerLines,playerLinesBlock,palorSidePrompt,palorReceiving} from './play/suggestions.mjs';
import {ROLE_WINDOW,rolePrompt,suggestionRole,sceneRole,roleIds,savedRole,initialBodyRole,consistentBody,conflictsWithRole} from './play/suggestion-roles.mjs';
import {sceneCast,readScene,advanceScene,scenePrompt,sceneView,playerPosePrompt} from './play/scene-state.mjs';
import {choicePlan} from './play/scene-choices.mjs';
import {personalityPrompt,requestedPause} from './play/scene-motives.mjs';
import {installSceneLearning} from './play/scene-learning.mjs';
import {replyPages} from './public/play-reply-options.js';
import {replyApproaches} from './public/play-approaches.js';
import {reunionPlan,reunionSource,reunionGreeting} from './play/reunion.mjs';
import {conversationFocus} from './conversation-focus.mjs';
import {landmarkSchema,landmarkRule,landmarkIndex,landmarkContext} from './play/dialogue-landmarks.mjs';
import {checkInvariants} from './invariants.mjs';
import {innerInstruction} from './inner-state.mjs';
import {appraisalLines,appraiseEvent} from './appraisal.mjs';
import {EXPERIENCE_INSTRUCTION,DIMENSIONS} from './social-experiences.mjs';
import {installNarrativeDirector} from './narrative-director.mjs';
import {agendaFor,pastNote,questionNote} from './agenda.mjs';
import {stanceLines} from './stance.mjs';
import {prepareFlow,flowAim,flowPrompt,flowIssues,commitFlow,recentExchanges,flowSuggestionContext,FLOW_OUTPUT_RULE} from './conversation-flow.mjs';
import {prepareIntimacyArc,intimacyArcPrompt,commitIntimacyArc,intimacyArcBeat} from './play/intimacy-arc.mjs';
import {pairRule,pairNotes,desireRefusal,desireTiming,pairIntention,pairPaused} from './play/pair-memory.mjs';
import {approachTurn,crossesPace,repeatsOffer,waitInPlace,quietObservation,gestureReply} from './play/approach-turn.mjs';
import {speechMode} from './play/invitation-language.mjs';
import {currentPicture,visualRule} from "./play/current-picture.mjs";
import {installLineFrames,readLineFrame,saveLineFrame} from './play/line-frames.mjs';
import {frameKey,projectSceneMatch} from './play/snapshot-match.mjs';
import {EVERYDAY_BODY_RULE,SCENE_BODY_RULE,turnBody,correctBody,bodyPrompt,bodyView,withoutContinuityPoses} from './play/body-tracker.mjs';
import {resistanceState,yieldingNote} from './play/yielding.mjs';
import {chooseIntimacyDirection,isIntimacyStop,localIntimacyStop} from './play/intimacy-direction.mjs';
import {intimacyMemoryInput} from './play/intimacy-continuity.mjs';
import {installCloseness} from './play/intimate-choices.mjs';
import {prepareClothing,clothingPrompt,clothingResponseField,commitClothing,clothingView,clothingIssues,withNarratedClothing} from './clothing-continuity.mjs';
import {sexActivityChange,sexSceneState} from './public/clothing-continuity.js';
import {ambiguousRequests,semanticReviewNote,validReview} from './conversation-learning.mjs';
// Fact rules for save-point summaries (E6, 2026-11-21), after Covel plugins/world-ir (MIT): only
// what really happened counts as fact; a promise is not its keeping, a question not consent.
const FACT_RULES='Ténykezelés: kérés, ígéret, próbálkozás, kérdés, feltételezés vagy idézett beszámoló NEM megtörtént esemény ("megígérte, hogy visszaadja" nem azt jelenti, hogy visszaadta; amit valaki csak hallott, az nem a saját élménye); minden mondat a kimondójáé, az "én" mindig a beszélőt jelenti; Palor döntéseit, érzéseit és beleegyezését ne találd ki, csak azt, amit kimondott vagy tett.'+' '+NARRATION_FACT;
import {effectiveIntensity} from './inner-state.mjs';
import {createPlayRecords} from './play/records.mjs';
import {eventPositions} from './play/event-positions.mjs';
import {createSchedules,scheduleHour} from './play/schedules.mjs';
import {walkType,streetWalks,scheduledWalkTown} from './play/street-walks.mjs';
import {routineStops,stopBounds} from './play/routine-stops.mjs';
import {routineTravel,routineTravelWindow} from './play/routine-travel.mjs';
import {createDailyPolicy,weatherAt,adjustmentText,lifeCue} from './play/daily-life.mjs';
import {createLifeState} from './play/life-state.mjs';
import {atStreetSection,streetSectionLabels,withStreetSections} from './play/street-sections.mjs';
import {hygieneAnchor} from './play/hygiene.mjs';
import {detailPositions} from './play/daily-rhythm.mjs';
import {createObservation} from './play/observation.mjs';
import {createAppointments} from './play/appointments.mjs';
import {installDialogueMeetings} from './play/dialogue-meetings.mjs';
import {createWagerDates,wagerArrival} from './play/wager-dates.mjs';
import {createAgreements,agreementOutputRule,playerAgreementLine} from './play/agreements.mjs';
import {TALK_MINUTES} from './game-clock.mjs';
import {kindOf,KIND_LABEL,chains,anchorOf as siteOf,townOf,travelMinutes,vehicleOwner,rollEncounter,isSettlement,isRegion,isPassage,isOriginName,originChild,originIndex,arrivalOf,travelOptions,trainBetween,TRAVEL_MODES,walkOnly,bikeAllowed,trainRunsAt,ridesWith,transportPlace,tripScenePlaces,rollRoadside} from './place-network.mjs';
import {installPlayStories,storyTownOf,STORY_RATES} from './play-stories.mjs';
import {BACKDROP_OK_SQL} from './play/backdrops.mjs';
import {safeName as bgFolderName} from './background-zip.mjs';

const STATE_KEY='play:state';
const MARKO_ID='a3959a61-2ec4-4ba9-853d-edb2d292496e';
const MARKO_ROOM_ACTIONS=new Map([
  ['78ebeb99-d1ca-43a0-972f-722a46d926de','Lefekszem az ágyra.'],
  ['3d66998d-8e9b-49bf-8480-af81ef879af5','Leülök a kanapéra.']
]);
// Closing a Play conversation records where it happened. That memory remains
// visible in history, but must never book another stay or override a later routine.
const EVENT_CORRECTION=`(SELECT value FROM application_settings WHERE key='play:event-positions:'||world_events.id) correction`;
const POSITION_EVENT=`status IN ('applied','accepted') AND json_extract(payload_json,'$.play_conversation_id') IS NULL`;
const PLACE_OBSERVABLE_EVENT=`(json_extract(payload_json,'$.with_palor')=1 OR (
  coalesce(json_extract(payload_json,'$.private'),0)=0 AND coalesce(json_extract(payload_json,'$.intimate'),0)=0
  AND coalesce(json_extract(payload_json,'$.intimate_scene'),0)=0))`;

export function installPlayMode({observer=null,db,one,all,run,transaction,fail,dataDir,root=null,safeFile=null,worldEngine,characterPolicy=null,sprites=null,locationTree=createLocationTree(dataDir),gameClock=null,now=gameClock?.now||(()=>new Date()),random=Math.random,mayUseReferences=()=>true,mayUseEverydayReferences=mayUseReferences,intimateAllowed=mayUseReferences,onMeeting=null,profileGrowth=null}){
  // A failed proposal (first meeting story event / relationship line) never blocks saving the talk.
  const meetingSaved=eventId=>{try{onMeeting?.(eventId);}catch(e){console.error('first-meeting proposal failed:',e.message);}};
  // A police uniform is presentation-only and appears only when the character's explicit
  // weekly schedule places him at one of his work locations. Appointments/events do not
  // silently change his uniform; the base everyday figure remains the fallback.
  const figures=cid=>{
    if(!sprites)return [];
    const everyday=()=>{
      const rows=sprites.forCharacter(cid);
      // A single mislabeled base actually shows a bare chest. Only skip those exact bytes.
      if(cid!=='2cd0be95-2a3e-4807-8ff5-06350a793b17'||!rows.some(r=>r.id==='4327ffe2-0265-417e-9136-d51ee877e362'))return rows;
      if(one("SELECT sha256 FROM character_sprites WHERE id=?",'4327ffe2-0265-417e-9136-d51ee877e362')?.sha256!=='41146ba0ffcb4f425bf2e337807b8b77ec01194b627962ef0a08d7175ed13f60')return rows;
      const fallback=rows.find(r=>r.expression==='mosoly'&&!r.face_only&&!r.torso_only);
      return rows.flatMap(r=>r.id!=='4327ffe2-0265-417e-9136-d51ee877e362'?[r]:fallback?[{...fallback,expression:'alap'}]:[]);
    };
    if(['occasional_visit','passerby','routine_travel','intent_transit'].includes(positions().why.get(cid)?.kind))return everyday();
    const c=clock(),workLocation=scheduled(cid,c.day,SLOTS[c.slot_index].id);
    if(workLocation&&one("SELECT 1 FROM world_places WHERE character_id=? AND location_id=? AND role='work'",cid,workLocation)&&sprites.forCharacter(cid,{outfit:'police'}).length)
      return sprites.forCharacter(cid,{outfit:'police'});
    return everyday();
  };
  // Shirtless set ("felmeztelen" subfolder): the play screen shows it only in undressing/intimate moments.
  const shirtless=cid=>sprites?sprites.forCharacter(cid,{outfit:'shirtless'}):[];
  const intimateFigures=cid=>sprites?sprites.forCharacter(cid,{outfit:'intimate'}):[];
  const underwearFigures=cid=>sprites?sprites.forCharacter(cid,{outfit:'underwear'}):[];
  const swimwearFigures=(cid,beachAlternates=false)=>sprites?sprites.forCharacter(cid,{outfit:'swimwear',beachAlternates}):[];
  const naturalForm=id=>!!one("SELECT 1 FROM application_settings WHERE key=? AND json_valid(value) AND json_extract(value,'$.natural')=1",'play:wardrobe-bases:'+id);
  function beachOutfit(id,swimwear,intimate,adult){
    if(naturalForm(id))return 'shirtless';
    // Owner correction: Nudi and its sublocations are nude by default.
    // "intimate" is the existing relaxed nude state, not sexual arousal.
    if(adult)return 'intimate';
    if(swimwear.some(figure=>figure.swim_cut==='racing_briefs'))return 'swimwear';
    if(adult&&intimate.length&&(!swimwear.length||id.charCodeAt(0)%3===0))return 'intimate';
    return 'swimwear';
  }
  // The schedule may still say sleep when someone has already sat up. Use
  // the same attributed actions as the stage, bounded to this turn for replay.
  function sleepDuringVisit(id,location,c,through){
    if(!c||c.location_id!==location)return 'sleep';
    const memo=groupMemoOf(c);
    const talk={...c,character:{id:c.character_id},moved_at:memo.moved_at,body:memo.body,clothing:memo.clothing,
      participants:listeningGroup(c,participantsOf(c)).map(id=>({id})),
      lines:all(`SELECT l.speaker,l.text,l.created_at,s.character_id speaker_id FROM active_play_lines l
        LEFT JOIN play_line_speaker s ON s.line_id=l.id
        WHERE l.conversation_id=? AND l.speaker='character' AND l.rowid<=? ORDER BY l.rowid`,c.id,through??Number.MAX_SAFE_INTEGER)};
    return stillAsleep({id,posture:'sleep',sleep_outfit:'unclothed'},talk)?'sleep':'just_woke';
  }
  function clothingCast(venue,people,guests=[],conv=null,location=null,through=null){
    const pid=w.palor()?.id;
    const cast=[...(pid?[{id:pid,name:'Palor'}]:[]),...people.map(({id,name})=>({id,name})),...guests.map(g=>({id:'guest:'+g.id,name:g.name}))];
    if(location)for(const p of cast){
      if(p.id===pid||p.id.startsWith('guest:'))continue;
      if(postureOf(p.id,location)==='sleep')p.routineOutfit=sleepDuringVisit(p.id,location,conv,through);
      else if(!venue?.naturist&&featuredActor(p.id)&&observedRoutine(p.id,routineActivity(p.id,location),location)?.outfit==='shirtless')p.routineOutfit='shirtless';
    }
    if(!venue?.naturist)return cast;
    const adult=playSettings().adult;
    let nudePair=false;
    if(adult&&conv?.status==='open'&&conv.channel==='in_person'&&conv.mode!=='group'&&!guests.length){
      let memo;try{memo=JSON.parse(conv.memo_json||'{}');}catch{memo=null;}
      const turns=all("SELECT m.beat,m.sex_active,l.text,l.created_at FROM active_play_lines l JOIN play_line_meta m ON m.line_id=l.id WHERE l.conversation_id=? AND l.speaker='character' AND (? IS NULL OR l.created_at>?) ORDER BY l.rowid",conv.id,memo?.moved_at||null,memo?.moved_at||null);
      nudePair=turns.at(-1)?.beat==='after'||sexSceneState(turns,memo?.scene_label)===true;
    }
    return cast.map(p=>{
      if(nudePair)return {...p,beachOutfit:'intimate'};
      const swimwear=swimwearFigures(p.id,true);
      return {...p,beachOutfit:beachOutfit(p.id,swimwear,intimateFigures(p.id),adult),beachSwimCut:swimwear.find(s=>s.expression==='alap')?.swim_cut};
    });
  }
  function expressionMenu({cast,here,history,memo,mode='normal',channel='in_person'}){
    const venue=outdoorMeeting(here);
    const room={location_id:here?.location_id,meeting_outfit:venue&&(venue.ambient||'if_shirtless_only')};
    const talk={channel,status:'open',mode,lines:history,moved_at:memo?.moved_at,scene_label:memo?.scene_label,clothing:clothingView(memo,cast)};
    const menus=new Map();
    return id=>{
      if(menus.has(id))return menus.get(id);
      const person={id,sprites:figures(id),natural_form:naturalForm(id),beach_outfit:cast.find(p=>p.id===id)?.beachOutfit,venue_outfit:venueOutfit(id,here)};
      const outfit=channel==='in_person'?visibleOutfit(person,room,talk):'dressed';
      if(outfit!=='dressed')person['sprites_'+outfit]=sprites?.forCharacter(id,{outfit,beachAlternates:!!person.beach_outfit});
      const menu=outfitExpressions(person,outfit);
      menus.set(id,menu);
      return menu;
    };
  }
  // Use the same evidence as the pose fitter. Drawing defaults never become facts.
  function heightOf(cid){
    const height=poseMeasures(one,cid,{heightOnly:true}).height;
    return height==null?null:Math.round(height);
  }
  // Palor's things that stay where he leaves them: a car parked at Feri's stays there until
  // he drives it away; a bag he puts down waits in that room.
  // Uploads that were copied into a Play folder (figure, backdrop, scene): the source stays in
  // the catalogue but is never shown again as a photo of the character (play-assets.mjs).
  db.exec('CREATE TABLE IF NOT EXISTS play_asset_sources(media_id TEXT PRIMARY KEY,target TEXT NOT NULL,placed_at TEXT NOT NULL)');
  db.exec("CREATE TABLE IF NOT EXISTS play_items(id TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('vehicle','item')),node_id TEXT,carried INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)");
  db.exec(readFileSync(new URL('./migrations/028-play-mode.up.sql',import.meta.url),'utf8'));
  // Group scenes: who takes part (participants_json) and which character said each line.
  installLineFrames(db);
  db.exec('CREATE TABLE IF NOT EXISTS play_line_speaker(line_id TEXT PRIMARY KEY,character_id TEXT NOT NULL)');
  // memo_json (2026-11-12): a running summary of a long talk ({text, lines}), written by the reply
  // call itself, so lines that no longer fit the prompt are not simply forgotten.
  for(const [col,type] of [['rewound_at','TEXT'],['mode',"TEXT NOT NULL DEFAULT 'normal'"],['participants_json','TEXT'],['memo_json','TEXT']])if(!all('PRAGMA table_info(play_conversations)').some(c=>c.name===col))db.exec(`ALTER TABLE play_conversations ADD COLUMN ${col} ${type}`);
  // ---- intimacy protocol ----------------------------------------------------------------
  // Owner switch (on from the start, 2026-11-10) + the relationship decide what may appear:
  //  none     – switch off: everyday pictures only (open hostility, level -2, counts as
  //             intimate since 2026-11-15, with an angry, rough tone: hostileWith)
  //  flirt    – strangers and tense relations (level -1..0): nude pictures, flirting
  //  intimate – acquaintance or closer (level ≥ 1), or an intimate moment with Palor in the
  //             last 14 days: explicit pictures/videos and sex scenes (consenting adults).
  db.exec('CREATE INDEX IF NOT EXISTS play_conversations_character ON play_conversations(character_id,status);CREATE INDEX IF NOT EXISTS world_messages_from ON world_messages(from_character_id,world_day);');
  const PLAY_SETTINGS='play:settings';
  // The game is adult from the start (owner decision 2026-11-10). Owner 2026-11-22: the on/off switch is
  // removed (it only censored); what may happen is still decided by the relationship stages below.
  const playSettings=()=>({adult:true,story_mode:'graph',text_speed:'normal',auto_scene:true,story_rate:'normal',quick_send:false,travel_always_ask:false,guest_image_provider:'openai',talk_view:'chat',invitation_rate:'normal',...(()=>{try{return JSON.parse(one('SELECT value FROM application_settings WHERE key=?',PLAY_SETTINGS)?.value||'{}');}catch{return {};}})(),adult:true});
  function savePlaySettings(body){
    const s=playSettings();
    if(body.invitation_rate!==undefined){if(!Object.hasOwn(INVITATION_RATES,body.invitation_rate))throw fail('Ismeretlen meghívási gyakoriság.');s.invitation_rate=body.invitation_rate;}
    if(body.auto_scene!==undefined){if(typeof body.auto_scene!=='boolean')throw fail('Choose on or off.');s.auto_scene=body.auto_scene;}
    if(body.quick_send!==undefined){if(typeof body.quick_send!=='boolean')throw fail('Choose on or off.');s.quick_send=body.quick_send;}
    if(body.travel_always_ask!==undefined){if(typeof body.travel_always_ask!=='boolean')throw fail('Choose on or off.');s.travel_always_ask=body.travel_always_ask;}
    if(body.guest_image_provider!==undefined){if(!['openai','sogni'].includes(body.guest_image_provider))throw fail('Choose a supported portrait provider.');s.guest_image_provider=body.guest_image_provider;}
    // Palor's suggestions (2026-11-24): 'auto' = a separate Palor-side call (not with the mock AI), 'separate' = always, 'inline' = only the reply's own.
    if(body.palor_suggestions!==undefined){if(!['auto','separate','inline'].includes(body.palor_suggestions))throw fail('Válassz: külön javaslathívás vagy csak a válaszból.');s.palor_suggestions=body.palor_suggestions;}
    if(body.reply_guard!==undefined){if(!['auto','on','off'].includes(body.reply_guard))throw fail('Válassz: ismétlésfigyelő be, ki vagy automatikus.');s.reply_guard=body.reply_guard;}
    if(body.talk_view!==undefined){if(!['vn','chat'].includes(body.talk_view))throw fail('Válassz párbeszéd- vagy csevegő nézetet.');s.talk_view=body.talk_view;}
    if(body.text_speed!==undefined){if(!['slow','normal','fast','instant'].includes(body.text_speed))throw fail('Unknown text speed.');s.text_speed=body.text_speed;}
    if(body.story_mode!==undefined){if(!['graph','narrative'].includes(body.story_mode))throw fail('Válassz: megírt sztori vagy szabad jelenet.');s.story_mode=body.story_mode;}
    if(body.story_rate!==undefined){if(!Object.hasOwn(STORY_RATES,body.story_rate))throw fail('Unknown story frequency.');s.story_rate=body.story_rate;}
    run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',PLAY_SETTINGS,JSON.stringify(s));return s;
  }
  // An illustrated town map the owner may drop into 20_SHARED_MEDIA/Játék térképek, named after
  // the town ("Káloz.png"); it lies under the pins of the town plan. Read only, never moved.
  const TOWN_MAP_DIR=['20_SHARED_MEDIA','Játék térképek'],MAP_TYPES={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'};
  // A town map's file name: Windows-safe (no trailing dot/space, no device names like CON).
  const townMapName=s=>{const v=String(s||'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().replace(/[. ]+$/,'').trim();return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(v)?v+'_':v;};
  const foldName=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu').trim();
  async function townMapFile(town){
    if(!root)return null;const dir=path.join(root,...TOWN_MAP_DIR);
    let names;try{names=await fs.readdir(dir);}catch{try{await fs.mkdir(dir,{recursive:true});}catch{}return null;}
    const want=[town.short_name,town.name].filter(Boolean).flatMap(n=>[foldName(n),foldName(townMapName(n))]);
    const hit=names.find(f=>MAP_TYPES[path.extname(f).toLowerCase()]&&want.includes(foldName(path.basename(f,path.extname(f)))));if(!hit)return null;
    const file=path.join(dir,hit);if(path.relative(dir,file).startsWith('..'))return null;
    const st=await fs.stat(file).catch(()=>null);if(!st?.isFile()||st.size>25*1024*1024)return null;
    let size=null;try{const h=await fs.open(file,'r');try{const b=Buffer.alloc(262144);const {bytesRead}=await h.read(b,0,b.length,0);size=imageSize(b.subarray(0,bytesRead));}finally{await h.close();}}catch{}
    return {file,type:MAP_TYPES[path.extname(hit).toLowerCase()],version:Math.round(st.mtimeMs),size};
  }
  // The drawing space of a town plan: 1200 wide; as tall as the map picture's own proportions
  // (a 3:2 picture → 800), else 720.
  const planHeight=img=>img?.size?.w&&img?.size?.h?Math.round(Math.max(480,Math.min(1200,1200*img.size.h/img.size.w))):720;
  // The pins of a town or region map: a town's own places, without its street (a passage); a
  // region's places at every depth (the forest and the mountain behind the car park), without
  // entry rooms (the lake shore sits at the lake's pin).
  function mapPlaces(nodes,town){
    const live=n=>!n.archived&&n.placed!==false&&!n.street_section&&!isPassage(n);
    if(!isRegion(town))return nodes.filter(n=>n.parent_id===town.id&&live(n));
    const out=[],walk=id=>{for(const n of nodes)if(n.parent_id===id&&live(n)){if(!isOriginName(n))out.push(n);walk(n.id);}};walk(town.id);return out;
  }
  const REGION_NOTE='Káloz határa: the countryside south-west of the village Káloz (Fejér county). Draw it as a landscape map, not a town: the lake (Tó) is the big, eye-catching water with a small sandy shore (Tópart) on the village side; right beside the lake begins a large, dense forest like the Bakony or Vértes hills; the forest car park (Erdei parkoló) is at the forest edge nearest the village, with a dirt road from the fields; the forest (Erdő) fills the middle; the mountain (Mountain/Hegy) rises out of the forest far from the village, wild and little explored, with a hiking spot (Kiránduló hely) high up. Fields at the village edge.';
  // Towns and their own places, for whoever draws a town map (connector, read-only).
  async function townPlaces({town_id}={}){
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n]));
    const tops=[...new Map(nodes.filter(n=>!n.archived).map(n=>townOf(byId,n.id)).filter(Boolean).map(t=>[t.id,t])).values()];
    // Only settlements get a town map (2026-11-13: houses, a van and a forest at the top of the
    // tree were offered as towns and got "maps"). Standalone places are listed apart: they get
    // eye-level pictures as their own background instead.
    // Regions (Káloz határa: lake and forest) get a map of their own like a town (2026-11-14).
    const towns=[...tops.filter(isSettlement),...nodes.filter(n=>isRegion(n)&&!n.archived&&n.placed!==false)],standalone=tops.filter(t=>!isSettlement(t)&&t.kind!=='collection');
    const pick=town_id?towns.filter(t=>t.id===town_id):towns;if(town_id&&!pick.length)throw fail('Town not found.',404);
    const roomsOf=id=>nodes.filter(c=>c.parent_id===id&&!c.archived&&!c.street_section&&!isPassage(c)).slice(0,20).map(c=>({id:c.id,location_id:c.location_id||null,name:c.short_name||c.name}));
    const out=[];for(const t of pick){const img=await townMapFile(t);
      out.push({town_id:t.id,name:t.short_name||t.name,...(isRegion(t)?{region:true,note:REGION_NOTE}:{}),has_map_picture:!!img,plan_size:{width:1200,height:planHeight(img)},
        places:mapPlaces(nodes,t).map(n=>({id:n.id,name:n.short_name||n.name,kind:kindOf(n),location_id:n.location_id||null,rooms:roomsOf(n.id)}))});}
    return {towns:out,...(town_id?{}:{standalone_places:standalone.map(n=>({id:n.id,name:n.short_name||n.name,kind:kindOf(n),location_id:n.location_id||null,rooms:roomsOf(n.id),note:'Not a town: no town map. Its own picture is an eye-level background (and its rooms get room pictures).'}))})};
  }
  // Saves a drawn town map as <town>.<ext> in Játék térképek; an earlier picture is kept under a
  // dated name (never overwritten). Presentation only.
  async function saveTownMap(args,imageBytes){
    const town=(await tree()).find(n=>n.id===args?.town_id);if(!town)throw fail('Town not found.',404);
    if(!isSettlement(town)&&!isRegion(town))throw fail('This place is not a town: save its picture as a background (place_play_asset, target background), not as a town map.',409);
    if(!root)throw fail('No media folder.',409);
    const name=townMapName(town.short_name||town.name);if(!name)throw fail('Town not found.',404);
    const got=await imageBytes({...(args.image!==undefined?{image:args.image}:{}),...(args.url!==undefined?{url:args.url}:{}),...(args.media_id!==undefined?{media_id:args.media_id}:{})});
    const dir=path.join(root,...TOWN_MAP_DIR);await fs.mkdir(dir,{recursive:true});
    const real=await fs.realpath(dir);if(!real.startsWith((await fs.realpath(root))+path.sep))throw fail('The town map folder points outside your resource folder.',403);
    const old=await townMapFile(town);
    // The new picture is written first (under a name the map lookup ignores); only then is the old
    // one moved aside, so a failed write never leaves the town without a map.
    const file=path.join(real,`${name}.${got.type.extension}`),partial=file+'.'+randomUUID()+'.partial';
    await fs.writeFile(partial,got.bytes,{flag:'wx'});
    let kept=null;
    try{
      // The kept file is named with the real local time of the change (not the game clock).
      if(old){const d=new Date(),p2=v=>String(v).padStart(2,'0'),stamp=`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())} ${p2(d.getHours())}.${p2(d.getMinutes())}`,ext=path.extname(old.file);let n=0,target;
        do{target=path.join(real,`${path.basename(old.file,ext)} (régi ${stamp}${n?' '+n:''})${ext}`);n++;}while(await fs.stat(target).then(()=>true,()=>false));
        await fs.rename(old.file,target);kept={from:target,to:old.file};}
      if(await fs.stat(file).then(()=>true,()=>false))throw fail('A town map file with this name already exists.',409);
      await fs.rename(partial,file);
    }catch(e){
      await fs.rm(partial,{force:true}).catch(()=>{});
      if(kept)await fs.rename(kept.from,kept.to).catch(()=>{});
      throw e;
    }
    const img=await townMapFile(town);
    return {town_id:town.id,file:path.join(...TOWN_MAP_DIR,path.basename(file)),plan_size:{width:1200,height:planHeight(img)},previous_kept:!!old,next:'Now call save_town_layout with where each place stands on this picture (fractions 0–1 of its width and height).'};
  }
  // Pin positions as fractions of the map picture (0–1), stored in plan units.
  async function saveTownLayout(args){
    const nodes=await tree(),town=nodes.find(n=>n.id===args?.town_id);if(!town)throw fail('Town not found.',404);
    // A list of {place_id,x,y} (the connector's shape) or a {place_id:[x,y]} map.
    let pos=args.positions;if(Array.isArray(pos)){if(pos.some(p=>!p||typeof p!=='object'||typeof p.place_id!=='string'))throw fail('Invalid positions.');pos=Object.fromEntries(pos.map(p=>[p.place_id,[p.x,p.y]]));}
    if(!pos||typeof pos!=='object'||!Object.keys(pos).length||Object.keys(pos).length>300)throw fail('Invalid positions.');
    const ids=new Set(mapPlaces(nodes,town).map(n=>n.id)),H=planHeight(await townMapFile(town)),key='play:town-layout:'+town.id;
    let saved={};try{saved=JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key)?.value||'{}').positions||{};}catch{}
    const unknown=[];for(const [id,v] of Object.entries(pos)){if(!ids.has(id)){unknown.push(id);continue;}
      if(!Array.isArray(v)||v.length!==2||!v.every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw fail('Invalid positions.');saved[id]=[Math.round(v[0]*1200),Math.round(v[1]*H)];}
    run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify({positions:saved,updated_at:iso()}));
    return {town_id:town.id,placed:Object.keys(pos).length-unknown.length,unknown_place_ids:unknown};
  }
  // ---- ways out of a room (2026-11-13) -------------------------------------------------------
  // Inside a house Palor moves like in a point-and-click game: on the room's picture each way out
  // is a door marker where the door is drawn (x, y as fractions of the picture), or an arrow at
  // the edge in its direction. A positioned side gate or sibling door also
  // supplies an explicit connection. Direction-only hints never add one.
  const DIRS=['left','right','forward','back','up','down'];
  const isPlaceNode=n=>!!n&&(!n.kind||n.kind==='place');
  const exitsKey=id=>'play:room-exits:'+id;
  const doorRecords=()=>all("SELECT key,value FROM application_settings WHERE key GLOB 'play:room-exits:*' ORDER BY key");
  function doorNetwork(nodes,images=new Map(),pos=new Map(),rows=doorRecords()){
    const records=new Map(),prefix=exitsKey('');
    for(const row of rows){
      try{records.set(row.key.slice(prefix.length),JSON.parse(row.value)||{});}catch{}
    }
    return physicalNetwork(nodes,{records,images,occupied:new Set(pos.values())});
  }
  // exits: {to_id:{dir?,x?,y?}} or a list of {to_place_id,direction?,x?,y?}; merge=false replaces.
  async function saveExits(placeId,exits,{merge=true}={}){
    const nodes=await tree(),here=nodes.find(n=>n.id===placeId);if(!here)throw fail('Place not found',404);
    const network=doorNetwork(nodes,placeImages());
    // remove:true takes a saved door or arrow off (2026-11-14: a wrong one could not be cleared).
    const list=Array.isArray(exits)?exits.map(e=>[e?.to_place_id,e?.remove===true?null:{dir:e?.direction,x:e?.x,y:e?.y}]):Object.entries(exits||{});
    if(list.length>40)throw fail('Invalid exits.');
    const next=merge?network.editable(placeId):{},unknown=[];
    for(const [to,v] of list){
      // A stale entry (a way out that no longer exists) can always be removed.
      if(v===null&&typeof to==='string'&&Object.hasOwn(next,to)){delete next[to];continue;}
      if(typeof to!=='string'||!network.canMark(placeId,to)){unknown.push(to);continue;}
      if(v===null){delete next[to];continue;}
      const e={};if(v?.dir!==undefined&&v.dir!==null){if(!DIRS.includes(v.dir))throw fail('Invalid exits.');e.dir=v.dir;}
      if(v?.x!==undefined||v?.y!==undefined){if(![v.x,v.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw fail('Invalid exits.');e.x=Math.round(v.x*1000)/1000;e.y=Math.round(v.y*1000)/1000;}
      const merged={...(merge?next[to]:{}),...e};
      // A direction without a position turns a door into an edge arrow: the old position goes.
      if(e.dir!==undefined&&e.x===undefined){delete merged.x;delete merged.y;}
      next[to]=merged;}
    run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',exitsKey(placeId),JSON.stringify({exits:next,districtLayout:1,physicalLayout:1,updated_at:iso()}));
    return {place_id:placeId,exits:next,unknown_place_ids:unknown};
  }
  async function roomExitsView(placeId){const nodes=await tree(),n=nodes.find(x=>x.id===placeId);if(!n)throw fail('Place not found',404);
    const network=doorNetwork(nodes,placeImages());
    return {place_id:placeId,name:n.short_name||n.name,location_id:n.location_id||null,neighbours:network.exits(placeId,{editor:true}),saved:network.markers(placeId)};}
  const backgroundHashes=new Map();
  // The source fingerprint also ties the night image to the same doors and floor coordinates.
  async function nightFile(key){
    if(!root||!key||!(/^[a-f0-9]{64}$/.test(key)||/^place-[a-f0-9-]{36}$/.test(key)))return null;
    const base=await fs.realpath(root).catch(()=>null);
    if(!base)return null;
    const dir=path.join(base,'20_SHARED_MEDIA','Éjszakai nézetek');
    const expected=path.join(dir,key+'.jpg'),file=await fs.realpath(expected).catch(()=>null);
    if(file!==expected)return null;
    const stat=await fs.stat(file).catch(()=>null);
    return stat?.isFile()?{file,version:Math.round(stat.mtimeMs)}:null;
  }
  async function nightUrl(key){
    const art=await nightFile(key);
    return art?`/api/play/night-art/${key}?v=${art.version}`:null;
  }
  async function backgroundHash(id){
    const media=id&&one('SELECT relative_path FROM media WHERE id=?',id);if(!root||!media)return null;
    const file=path.resolve(root,media.relative_path),relative=path.relative(root,file);if(relative.startsWith('..')||path.isAbsolute(relative))return null;
    return fileHash(id,file);
  }
  async function fileHash(id,file){
    try{const stat=await fs.stat(file),stamp=stat.size+':'+stat.mtimeMs,old=backgroundHashes.get(id);if(old?.stamp===stamp)return old.hash;
      const hash=createHash('sha256').update(await fs.readFile(file)).digest('hex');backgroundHashes.set(id,{stamp,hash});if(backgroundHashes.size>128)backgroundHashes.delete(backgroundHashes.keys().next().value);return hash;
    }catch{return null;}
  }
  function calibrationRecord(locationId,imageId){try{return JSON.parse(one('SELECT value FROM application_settings WHERE key=?','play:room-calibration:'+locationId+':'+imageId)?.value||'null');}catch{return null;}}
  const roomOps={room_exits:{run:a=>roomExitsView(String(a?.place_id||''))},room_exits_save:{write:true,run:a=>saveExits(String(a?.place_id||''),a?.exits)}};
  // ---- ChatGPT orders for maps and backgrounds (owner, 2026-11-14) ------------------------------
  // Like the Szereplőgyár: the program works out what is missing, and ChatGPT only has to be told
  // "nézd meg a nyitott rendeléseket". Nothing is stored: an order is open while its work is
  // missing, and closes by itself when the picture, layout or doors are saved.
  //  - map: a town or region without a map picture, with pins not placed on it, or marked for
  //    redrawing after the place tree changed ('play:map-redo', cleared by save_town_map).
  //  - background (Háttérgyár): a place without its own backdrop. The picture must show a door,
  //    stairs or path for every way out, then the doors are saved on it.
  //  - doors: a place with a backdrop whose ways out are not all placed on the picture.
  const MAP_REDO='play:map-redo';
  const mapRedo=()=>{try{return JSON.parse(one('SELECT value FROM application_settings WHERE key=?',MAP_REDO)?.value||'{}');}catch{return {};}};
  // Backgrounds and doors are shared between two assistants (owner, 2026-11-14): Grok takes the
  // Káloz area, Székesfehérvár, Sárbogárd, Gárdony and Pécs; ChatGPT the rest (Budapest, M7,
  // Balaton, travel places). Maps stay ChatGPT's (it saves pictures and layouts itself).
  const GROK_TOWNS=new Set(['kaloz','szekesfehervar','sarbogard','gardony','pecs']);
  // Why a picture file cannot be opened as JPEG/PNG, or null when it can (first bytes only).
  async function unreadableImage(mediaId){
    const m=one('SELECT relative_path FROM active_media WHERE id=?',mediaId);if(!m||!root)return m?null:'the picture is no longer in the catalogue';
    let h;try{h=await fs.open(path.join(root,m.relative_path),'r');const b=Buffer.alloc(12);await h.read(b,0,12,0);
      if(b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47)return null;if(b[0]===0xff&&b[1]===0xd8)return null;
      return b.toString('latin1',0,4)==='RIFF'?'the file is a WebP picture behind a .jpg/.png name':'the file is not a JPEG or PNG picture';}
    catch{return 'the picture file is missing';}finally{await h?.close();}
  }
  async function playOrders(){
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n])),{towns}=await townPlaces({}),redo=mapRedo(),images=placeImages();
    const map=[];
    for(const t of towns){
      let saved={};try{saved=JSON.parse(one('SELECT value FROM application_settings WHERE key=?','play:town-layout:'+t.town_id)?.value||'{}').positions||{};}catch{}
      const unplaced=t.places.filter(p=>!saved[p.id]).map(p=>p.name),why=[!t.has_map_picture&&'no map picture',redo[t.town_id]&&'redraw: '+redo[t.town_id],unplaced.length&&'pins not placed: '+unplaced.join(', ')].filter(Boolean);
      if(why.length)map.push({town_id:t.town_id,name:t.name,...(t.region?{region:true,note:t.note}:{}),why,places:t.places,steps:t.has_map_picture&&!redo[t.town_id]?['save_town_layout (the picture is fine; only place the pins)']:['draw the map','save_town_map','save_town_layout']});
    }
    const backgrounds=[],doors=[],network=doorNetwork(nodes,images);
    // Per-place override of the town split (owner, 2026-11-15: Gyuszi's house in Káloz goes to ChatGPT).
    let override={};try{override=JSON.parse(one('SELECT value FROM application_settings WHERE key=?','play:order-worker')?.value||'{}');}catch{}
    for(const n of nodes){
      if(!n.location_id||n.archived||n.placed===false||['vehicle'].includes(kindOf(n))||!isPlaceNode(n))continue;
      const exits=network.exits(n.id,{editor:true}).map(x=>({to_place_id:x.id,name:x.name,relation:x.relation})),own=images.get(n.location_id)||null,placed=network.markers(n.id);
      const town=townOf(byId,n.id),worker=['grok','chatgpt'].includes(override[n.id])?override[n.id]:GROK_TOWNS.has(foldName(town?.short_name||town?.name))?'grok':'chatgpt';
      // Grok cannot hand a picture to the program: the owner saves it into this watched folder.
      const catName=one('SELECT name FROM locations WHERE id=?',n.location_id)?.name||n.name;
      // ZIP delivery (owner, 2026-11-14): "<catalogue name folder>/<suggested file>.png" per picture.
      const zipFolder=bgFolderName(catName),zipFile=String(n.short_name||n.name).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'hatter';
      const item={place_id:n.id,location_id:n.location_id,name:n.short_name||n.name,path:n.path,kind:kindOf(n),worker,...(isPassage(n)?{passage:true}:{}),exits,
        save_folder:path.join('20_SHARED_MEDIA','Helyszín hátterek',zipFolder),zip_path:zipFolder+'/'+zipFile+'-nappal.png'};
      // A backdrop the assistants cannot open (missing file, or another format behind a .jpg/.png
      // name, e.g. a WebP) is ordered anew instead of waiting for doors (2026-11-14, Lángosozó).
      const broken=own?await unreadableImage(own):null;
      if(!own||broken)backgrounds.push(broken?{...item,replaces_media_id:own,why:broken}:item);
      // A way out counts as placed with a position on the picture, or with an edge direction
      // when the picture shows no door for it (2026-11-14: arrows kept the order open).
      // A passage (street, stairwell) is only walked through: it needs a picture, never doors.
      else if(!isPassage(n)){const open=exits.filter(e=>!Number.isFinite(placed[e.to_place_id]?.x)&&!placed[e.to_place_id]?.dir);if(open.length)doors.push({...item,background_media_id:own,exits_without_door:open});}
    }
    return {map_orders:map,background_orders:backgrounds,door_orders:doors,how:PLAY_ORDER_HOW};
  }
  const PLAY_ORDER_HOW={
    map:'For each map order: call list_town_places {town_id} for the current places. Draw an illustrated top-down map in a warm hand-painted storybook style, landscape 3:2 (1536×1024), NO text, labels, letters, numbers, legend, compass, frame or people. Give every listed place one recognisable building or spot where it would really be. Houses and flats appear only from outside as one building; never draw rooms or floor plans. Streets are roads, not buildings. A region (Káloz határa) is a landscape, not a town: follow its note. Save with save_town_map {town_id, image}; then look at the saved picture and save_town_layout with the centre of every place (fractions 0–1, at least 0.06 apart). If the order says only the pins are missing, keep the picture and only call save_town_layout.',
    background:'Háttérgyár. For each background order: get_generation_brief {target:"background", location_id, time_of_day:"nappal"} gives the prompt and the save target. Change the composition so that every way out listed in exits has a clear visible place on the picture: a door for a room (inside), a hallway or open doorway to the next room, the front door or gate for the street, stairs for up/down, a path or shore for outdoor places. Eye level, wide 16:9 or 3:2, photorealistic, empty of people, no text. Save with place_play_asset {target:"background", location_id, time_of_day:"nappal", image}. Then look at the saved picture and call save_room_exits {place_id, exits:[{to_place_id, x, y, direction}]} with x, y as fractions (0–1) at the middle of each drawn door, stairs or path. If a picture cannot be saved with place_play_asset and you hand pictures to the owner instead: if you can, deliver all pictures of this session as ONE ZIP whose entries are exactly the zip_path values; otherwise name the folder and file per picture as before (save_folder).',
    background_grok:'Háttérgyár for Grok. For each background order: get_generation_brief {target:"background", location_id, time_of_day:"nappal"} gives the prompt. Compose the picture so that every way out listed in exits has a clear visible place on it (a door for a room inside, an open doorway or hallway to the next room, the front door or gate to the street, stairs for up/down, a path or the shore outdoors). Eye level, wide 16:9 or 3:2, photorealistic, empty of people, no text. Generate it natively in this chat. You cannot hand the picture to the program: after each picture tell the owner, in Hungarian, the exact folder to save it into (save_folder, inside his Living Universe folder) and a file name ending in .png. If you can, deliver all pictures of this session as ONE ZIP whose entries are exactly the zip_path values (folder = the catalogue name of the place, never the town or tree path); otherwise name the folder and file per picture as before. The owner loads a ZIP in the studio and the program puts every picture in its place. The program reads that folder by itself; once the picture is in, the place shows up as a door order: then look at it with get_media and save the doors with save_room_exits.',
    doors:'For each door order: fetch the current background with get_media {media_id: background_media_id}, find where each listed way out is drawn (door, stairs, hallway, gate, path) and call save_room_exits {place_id, exits:[{to_place_id, x, y, direction}]}. When a way out has no plausible spot on the picture, give only direction (left, right, forward, back, up, down); the game shows an arrow at that edge. Never redraw a picture just for doors.',
    rules:'Draw only places; never draw or name a character. Presentation only: no canon, profile or catalogue change. If the generator declines, say so with the reason; never reword around a refusal. One town or up to five places per answer, then report in Hungarian what was saved and wait for "tovább".'
  };
  const townOps=imageBytes=>({...roomOps,...stories.pictureOps(imageBytes),town_places:{run:a=>townPlaces(a||{})},
    town_map_save:{write:true,run:async a=>{const r=await saveTownMap(a||{},imageBytes);const redo=mapRedo();if(redo[r.town_id]){delete redo[r.town_id];run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',MAP_REDO,JSON.stringify(redo));}return r;}},
    town_layout_save:{write:true,run:a=>saveTownLayout(a||{})},
    play_orders:{run:async a=>{let o=await playOrders();const only=a?.kind,who=a?.for;if(only!==undefined&&!['map','background','doors'].includes(only))throw fail('kind is map, background or doors.');
      if(who!==undefined&&!['grok','chatgpt'].includes(who))throw fail('for is grok or chatgpt.');
      if(who){const mine=x=>x.worker===who;o={...o,map_orders:who==='chatgpt'?o.map_orders:[],background_orders:o.background_orders.filter(mine),door_orders:o.door_orders.filter(mine)};}
      // offset (2026-11-14): the next page of a long list.
      const off=Math.max(0,Math.floor(Number(a?.offset)||0)),lim=x=>x.slice(off,off+Math.min(50,Number(a?.limit)||20));
      const how=who==='grok'?{background:PLAY_ORDER_HOW.background_grok,doors:PLAY_ORDER_HOW.doors,rules:PLAY_ORDER_HOW.rules}:o.how;
      return {...(who?{for:who,not_yours:who==='grok'?'Maps and the other towns\' backgrounds are ChatGPT\'s; never do them.':'The Káloz area, Székesfehérvár, Sárbogárd, Gárdony and Pécs backgrounds and doors are Grok\'s; never do them.'}:{}),
        open:{map:o.map_orders.length,background:o.background_orders.length,doors:o.door_orders.length},
        ...(!only||only==='map'?{map_orders:o.map_orders}:{}),...(!only||only==='background'?{background_orders:lim(o.background_orders)}:{}),...(!only||only==='doors'?{door_orders:lim(o.door_orders)}:{}),
        order_of_work:who==='grok'?'Backgrounds first (Káloz, Káloz határa, then the rest), then doors of pictures already in.':'Maps first (Káloz, Káloz határa, Székesfehérvár, Budapest, then the rest), then backgrounds, then doors.',how};}}});
  // Branching pop-up stories on the road and in the three home towns (play-stories.mjs).
  const narrative=installNarrativeDirector({db,one,all,run,transaction,onTurn:()=>observer?.schedule(),ask:(...args)=>w.ask(...args),policy:characterPolicy,now,
    context:()=>{
      const here=currentNode(treeCache.nodes),k=clock(),venue=visitSettingAt(here),pos=here?.location_id?positions():new Map();
      const cast=here?.location_id?w.meetable().filter(c=>c.id!==w.palor()?.id&&pos.get(c.id)===here.location_id).slice(0,3).map(c=>({
        id:c.id,name:c.name,voice:clip(w.profileText(c.profile,{use:'group',explicit:false,secrets:false}),1800),activity:activityOf(c.id,here.location_id),
        memories:w.recallMemories(c.id,{about:['Palor'],place:here.name}).slice(-3).map(m=>clip(m,300))
      })):[];
      return {day:k.day,slot:SLOTS[k.slot_index].id,location_id:here?.location_id||null,place:here?.path||here?.name||'',cast,
        ...(venue?.naturist?{clothing:clothingView(null,clothingCast(venue,cast)).people}:{})};
    },
    onFinish:scene=>w.factGate?.commitNarrative(scene)});
  const stories=installPlayStories({observer,db,one,all,run,transaction,fail,settings:playSettings,characterPolicy,random,now,root,narrative});
  // Which pictures Palor has already seen with whom (fresh ones come first next time).
  db.exec('CREATE TABLE IF NOT EXISTS play_seen(media_id TEXT NOT NULL,character_id TEXT NOT NULL,seen_at TEXT NOT NULL,PRIMARY KEY(media_id,character_id))');
  // A picture or video a character sent with a phone message (chosen by the media director).
  db.exec('CREATE TABLE IF NOT EXISTS play_line_media(line_id TEXT PRIMARY KEY,media_id TEXT NOT NULL,kind TEXT NOT NULL,level TEXT NOT NULL,reasons_json TEXT,created_at TEXT NOT NULL)');
  // In-person replies (2026-11-11): the moment the reply is at (beat), how it landed with him
  // (spark -1/0/+1), three suggested next lines for Palor, and the scene picture/video the
  // director chose for that moment (start time and speaker boxes for the bubbles).
  db.exec(`CREATE TABLE IF NOT EXISTS play_line_meta(line_id TEXT PRIMARY KEY,beat TEXT,spark INTEGER,choices_json TEXT);
    CREATE TABLE IF NOT EXISTS play_conversation_flags(conversation_id TEXT PRIMARY KEY,intimate_at TEXT);
    CREATE TABLE IF NOT EXISTS play_dates(appointment_id TEXT PRIMARY KEY,conversation_id TEXT,met_at TEXT,missed_noted_at TEXT,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS play_line_scene(line_id TEXT PRIMARY KEY,media_id TEXT NOT NULL,kind TEXT NOT NULL,level TEXT NOT NULL,beat TEXT,start_at REAL,display_json TEXT,created_at TEXT NOT NULL);`);
  // ---- owner's corrections during play (2026-11-15) -------------------------------------
  // "Attila never says 'doktor úr', he always calls him Géza": the owner writes a correction while
  // playing; it applies at once (owner decision) to every later reply of that character and wins
  // over his profile where they disagree. The profile itself is not rewritten; notes are kept
  // with time and can be withdrawn. Character policy still applies to what is written.
  db.exec('CREATE TABLE IF NOT EXISTS play_director_notes(id TEXT PRIMARY KEY,character_id TEXT NOT NULL REFERENCES characters(id),text TEXT NOT NULL,created_at TEXT NOT NULL,withdrawn_at TEXT)');
  // Whispers (2026-11-22, after Generative Agents "whisper", Apache-2.0): the owner plants a thought in
  // a character. It becomes his own memory (importance 4, so recall and reflection use it) and stays
  // in his prompt as "what is on his mind" for 7 world days; withdrawable; never another's prompt.
  const WHISPER_DAYS=7;
  const whispers=cid=>all('SELECT id,text,world_day,created_at FROM character_whispers WHERE character_id=? AND withdrawn_at IS NULL ORDER BY created_at DESC',cid);
  const activeWhispers=(cid,day)=>whispers(cid).filter(x=>(Date.parse(day+'T00:00:00Z')-Date.parse(x.world_day+'T00:00:00Z'))/86400000<WHISPER_DAYS).slice(0,3);
  function addWhisper(cid,body){
    if(!one('SELECT 1 FROM characters WHERE id=?',cid))throw fail('Character not found',404);
    const text=clip(String(body?.text??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim(),400);if(!text)throw fail('Írd le a gondolatot.');
    characterPolicy?.assertProfile?.({id:cid,biography:text});
    if(whispers(cid).length>=20)throw fail('Ennek a szereplőnek már 20 aktív suttogása van. Vonj vissza egy régit.',409);
    const id=randomUUID(),day=clock().day,mem=w.remember(cid,'Gondolat: '+text,null,{reason:'Suttogás (tulajdonos)',importance:4});
    run('INSERT INTO character_whispers VALUES(?,?,?,?,?,?,NULL)',id,cid,text,day,mem||null,new Date().toISOString());
    return {whispers:whispers(cid)};
  }
  function withdrawWhisper(id){const x=one('SELECT * FROM character_whispers WHERE id=? AND withdrawn_at IS NULL',id);if(!x)throw fail('A suttogás nem található.',404);
    run('UPDATE character_whispers SET withdrawn_at=? WHERE id=?',new Date().toISOString(),id);
    if(x.memory_id)run("UPDATE character_memories SET status='withdrawn',updated_at=? WHERE id=? AND status='approved'",new Date().toISOString(),x.memory_id);
    return {whispers:whispers(x.character_id)};}
  const directorNotes=cid=>all('SELECT id,text,created_at FROM play_director_notes WHERE character_id=? AND withdrawn_at IS NULL ORDER BY created_at',cid);
  const directorText=cid=>{const n=directorNotes(cid);return n.length?'AZ ALKOTÓ JAVÍTÁSAI (mindig ezek az irányadók; ha a profiloddal vagy az emlékeiddel ütköznek, ezek szerint viselkedj):\n'+n.map(x=>'- '+clip(x.text,400)).join('\n'):'';};
  function addDirectorNote(body){
    if(typeof body?.character_id!=='string'||!one('SELECT 1 FROM characters WHERE id=?',body.character_id))throw fail('Character not found',404);
    const text=String(body.text??'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ').trim();
    if(!text)throw fail('Write what should be different.');if(text.length>600)throw fail('The suggestion is too long (at most 600 characters).');
    // The same gender rule as every profile text (a correction cannot make a character female).
    characterPolicy?.assertProfile?.({id:body.character_id,biography:text});
    if(directorNotes(body.character_id).length>=30)throw fail('This character already has 30 corrections. Withdraw an old one first.',409);
    run('INSERT INTO play_director_notes VALUES(?,?,?,?,NULL)',randomUUID(),body.character_id,text,new Date().toISOString());
    return {notes:directorNotes(body.character_id)};
  }
  function withdrawDirectorNote(id){
    const n=one('SELECT character_id FROM play_director_notes WHERE id=? AND withdrawn_at IS NULL',id);if(!n)throw fail('Not found',404);
    run('UPDATE play_director_notes SET withdrawn_at=? WHERE id=?',new Date().toISOString(),id);
    return {notes:directorNotes(n.character_id)};
  }
  function markSeenPhoto(cid,mid,conversationId){
    if(typeof mid!=='string'||!/^[0-9a-f-]{36}$/i.test(mid)||!one('SELECT 1 FROM active_media WHERE id=?',mid))return {ok:false};
    const pid=w.palor()?.id;
    const conversation=conversationId&&one("SELECT * FROM play_conversations WHERE id=? AND channel='in_person' AND rewound_at IS NULL",conversationId);
    if(conversationId&&!conversation)return {ok:false};
    const cast=conversation?.mode==='group'?participantsOf(conversation):[conversation?.character_id||cid];
    const seen=all('SELECT DISTINCT character_id FROM depictions WHERE media_id=?',mid)
      .map(row=>row.character_id).filter(id=>id!==pid&&cast.includes(id));
    if(!seen.length)return {ok:false};
    const at=iso();
    transaction(()=>{
      for(const id of seen)run('INSERT INTO play_seen VALUES(?,?,?) ON CONFLICT DO UPDATE SET seen_at=excluded.seen_at',mid,id,at);
    });
    director.markShown(mid,'scene',pid?[...seen,pid]:seen);
    return {ok:true};
  }
  // Day-part words in picture descriptions, to match backgrounds to the time of day.
  const NIGHT=/éjszak|éjjel|ejjel|este|sötét|lámpa|neon|hold|gyertya|night|evening|dark/i,DAY=/nappal|napfény|napsüt|reggel|délután|világos|daylight|sunny|morning/i;
  // Physical dialogue is open at first meeting. Keep the existing media eligibility separate.
  function dialogueStage(){return playSettings().adult&&w.palor()?.id?'intimate':'none';}
  function intimacyStage(cid){
    if(!playSettings().adult)return 'none';
    const pid=w.palor()?.id;if(!pid)return 'none';
    const level=w.levelOf(cid,pid)??0;
    const recent=one("SELECT 1 FROM world_events WHERE rewound_at IS NULL AND status IN ('applied','accepted') AND json_extract(payload_json,'$.intimate')=1 AND json_extract(payload_json,'$.with_palor')=1 AND EXISTS(SELECT 1 FROM json_each(payload_json,'$.character_ids') WHERE value=?) AND world_day>=? LIMIT 1",cid,localDay(new Date(now().getTime()-14*864e5)));
    // This is the media stage. An ongoing intimate encounter with Palor
    // also counts, including a first meeting, subject to separate reference permissions.
    if(one("SELECT 1 FROM play_conversations WHERE character_id=? AND mode='intimate' AND status='open' AND rewound_at IS NULL",cid))return 'intimate';
    return level>=1||recent||level<=-1?'intimate':'flirt';
  }
  // Open hostility towards Palor (level -2): an intimate scene with him is angry and rough.
  function hostileWith(cid){
    const pid=w.palor()?.id;return !!pid&&(w.levelOf(cid,pid)??0)<=-2;
  }
  const w=worldEngine.internals;
  const activityCatalogue=installActivityCatalogue({one,run,transaction,fail});
  db.exec(readFileSync(new URL('./migrations/053-play-solo-activities.up.sql',import.meta.url),'utf8'));
  if(!all('PRAGMA table_info(play_solo_actions)').some(c=>c.name==='encounter_kind'))
    db.exec('ALTER TABLE play_solo_actions ADD COLUMN encounter_kind TEXT');
  const solo=installSoloActivities({one,all,run,transaction,fail});
  w.soloActivities=solo;
  w.narrative=narrative;
  const iso=()=>now().toISOString();
  // World day, weekday and day part: after midnight it is still the previous day's night.
  // A break that ended in the last 10 real minutes (break cap, 2026-11-23): the play screen says it once.
  const recentAway=()=>{const a=gameClock?.info?.().away;return a&&gameClock.realNow().getTime()-Date.parse(a.at)<10*60_000?a:null;};
  function clockAt(d){const index=slotIndexAt(d),day=worldDayAt(d),wd=weekdayOf(day);return {day,weekday:WEEKDAYS[wd],slot:SLOTS[index].label,slot_index:index,workday:wd>=1&&wd<=5,time:`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};}
  function clock(){const at=now();return {...clockAt(at),weather:weatherAt(at),away:recentAway()};}

  const clockHour=()=>Number(String(clock().time||'').slice(0,2));
  // Approved location tree with short names and full paths (shared, cached module).
  let treeCache={nodes:[],children:new Map()};
  async function tree(){treeCache=withStreetSections(await locationTree.load());return treeCache.nodes;}
  const childrenOf=id=>treeCache.children.get(id)||[];
  // Entry-room index, built once per tree load (C2, 2026-11-14): the tree module returns the same
  // nodes array until the file changes, so the array itself is the cache key.
  const originMemo=new WeakMap();
  const origins=nodes=>{let m=originMemo.get(nodes);if(!m){m=originIndex(nodes);originMemo.set(nodes,m);}return m;};
  const venueEpisodes=installVenueEpisodes({db,one,run});
  function venueSettings(node){
    if(!node?.location_id||node.placed===false||node.archived)return null;
    return one("SELECT json_extract(value,'$.style') style,json_extract(value,'$.dress_code') dress_code FROM application_settings WHERE key=?", 'play:outdoor-venue:'+node.location_id);
  }
  const venueStyle=node=>venueSettings(node)?.style||null;
  // A new street base must not silently redress the regulars whose public
  // schedule puts them at their usual forest stop or hideout. The actual
  // clothing ledger still overrides the starting outfit once they change.
  function venueOutfit(id,node){
    if(!['forest_parking','hideout'].includes(venueStyle(node)))return null;
    let schedule;
    try{schedule=JSON.parse(one('SELECT value FROM application_settings WHERE key=?','world:schedule:'+id)?.value||'null');}
    catch{return null;}
    if(!schedule||schedule.advisory)return null;
    const regular=[...Object.values(schedule.hours||{}),...(schedule.entries||[])].some(c=>
      c?.location_id===node.location_id&&(!c.privacy||c.privacy==='public'));
    return regular&&shirtless(id).length?'shirtless':null;
  }
  function outdoorMeeting(node){return OUTDOOR_MEETINGS.get(venueStyle(node))||null;}
  function visitSettingAt(node){
    if(!node||node.placed===false||node.archived)return null;
    let setting=null,naturist=false;
    for(const place of placeChain(node,treeCache.byId)){
      const config=venueSettings(place),venue=OUTDOOR_MEETINGS.get(config?.style);
      if(!setting&&(venue?.visitorIntent||venue?.terrain))setting=venue;
      if(config?.dress_code==='naturist_beach')naturist=true;
    }
    return naturist?{...setting,naturist}:setting;
  }
  function visitGrounding(venue){
    return venue?'\nA jelenlegi helyszín biztos tényei az előzményekben szereplő helyleírást is pontosítják. '+[venue.terrain,venue.visitorIntent,venue.intentGuidance,venue.naturist?'A gárdonyi Nudin és minden alhelyszínén mindenki alapesetben teljesen meztelen; a hétköznapi naturista meztelenség nem jelent szexuális izgalmat. A szereplőnként megadott öltözetet és a jelenetben ténylegesen elhangzott átöltözést kövesd.':''].filter(Boolean).join(' ')+'\n':'';
  }
  function venueEpisode(node,audience,group=false){
    if(!node?.location_id||!playSettings().adult)return null;
    const style=venueStyle(node);
    if(!style)return null;
    const town=townOf(treeCache.byId,node.id);
    return venueEpisodes.context(style,town?.id,node.location_id,OUTDOOR_MEETINGS.get(style),audience,group,
      !group&&['hideout','sauna_corridor'].includes(style)?w.profile(audience[0]):null);
  }
  // An unexplained short visit cannot displace an established routine in
  // another town without a local link. A secluded hideout also needs that
  // link when the usual location is unknown. Explicit reasons and actual
  // appointments remain independent evidence. Return the reason for audits.
  function localProfile(id){
    if(!id)return null;
    return JSON.parse(one('SELECT value FROM application_settings WHERE key=?','play:place-life:'+id)?.value||'null');
  }
  function visitConflict(node,cid,usual,reason,{planned=false,nearbyMeeting=false}={}){
    return detourConflict({tree:treeCache,node,usual,reason,planned,nearbyMeeting,links:()=>w.placesOf(cid),
      hideout:node?.id===district.hide||venueStyle(node)==='hideout'});
  }
  function plausiblePasserby(node,cid,usual,minutes){
    const {byId,byLocation}=treeCache;
    const from=townOf(byId,byLocation.get(usual)?.id),to=townOf(byId,node.id);
    const nearbyMeeting=minutes>0&&isSettlement(from)&&isSettlement(to)&&
      travelMinutes(byId,from.id,to.id,{mode:'car'})<=minutes;
    return !visitConflict(node,cid,usual,null,{nearbyMeeting});
  }
  function visitLocation(node,byId,nodes){
    const venue=outdoorMeeting(node);
    if(venue)return venue.visitors!==false;
    return publicVisitPlace(placeChain(node,byId))&&!origins(nodes).get(node.id)?.location_id&&
      (!isPassage(node)||townOf(byId,node.id)?.id===node.parent_id);
  }
  // Tree version (2026-11-14): a new number per loaded nodes array, so a client merging a trip
  // delta notices that the studio changed the tree and reloads the overview.
  const treeVersions=new WeakMap();let treeSeq=0;
  const treeVersion=nodes=>{let v=treeVersions.get(nodes);if(!v){v=++treeSeq;treeVersions.set(nodes,v);}return v;};
  // The node and everything below it (breadth-first through the children index).
  const descendants=(nodes,id)=>{const out=[id];for(let i=0;i<out.length;i++)for(const c of childrenOf(out[i]))out.push(c.id);return out;};

  // Where each autonomous character is now: the latest event of the current day part
  // with a place, else his routine by time of day (work on weekday daytime, home at
  // night). Earlier day parts do not pin him: by night he goes home. No AI call.
  // Cached (C3, 2026-11-14) while nothing could have moved anyone: same world day and day part,
  // same cast, and no write since (total_changes() counts this connection's writes, data_version
  // another connection's). Any write (appointment, invitation, wait…) recomputes.
  // S2 (2026-11-22): weekly schedule editor and owner-approved proposals.
  const schedules=createSchedules({one,run,fail,w:worldEngine.internals,transaction,awayFromHome:loc=>{
    const node=treeCache.byLocation?.get(loc);
    return node&&socialRoom(node,kindOf(node));
  }});
  const lifeState=createLifeState({one,all,schedules});
  // Secret and private routines (owner 2026-11-22): Palor can catch a character at one by being
  // there. The discovery is a memory of his and a record Palor's later talks build on.
  db.exec(readFileSync(new URL('./migrations/038-secret-discoveries.up.sql',import.meta.url),'utf8'));
  const discoveredOf=cid=>all('SELECT activity,world_day,location_id FROM secret_discoveries WHERE character_id=? AND rewound_at IS NULL ORDER BY created_at',cid);
  const isDiscovered=(cid,activity)=>discoveredOf(cid).some(d=>d.activity===activity);
  function discover(cid,r,day,convId){
    const id=randomUUID();run('INSERT INTO secret_discoveries VALUES(?,?,?,?,?,?,?,NULL)',id,cid,r.activity,r.location_id||null,day,convId||null,new Date().toISOString());
    worldEngine.internals.remember(cid,'Palor rajtakapott: '+r.activity,'rajtakapás '+id,{importance:4});return id;
  }
  let posCache=null;
  function positions({walks=true}={}){
    const at=now(),c=clockAt(at),cast=w.meetable(),visits=solo.active(at);
    const v=one('SELECT total_changes() n'),dv=one('PRAGMA data_version');
    // Summoned by phone (2026-11-23): an arrival time passing changes who stands where, without a write.
    const due=one('SELECT count(*) n FROM play_summon_arrivals WHERE arrive_at<=?',iso())?.n;
    const pending=intentVisits.active(at);
    const key=[walks,c.day,c.time,hygieneAnchor(at),v?.n,dv?.data_version,due,treeVersion(treeCache.nodes),cast.map(x=>x.id).join(','),[...visits.values()].map(x=>x.id).join(','),
      pending.map(row=>row.id+visitPhase(row,at)).join(',')].join('|');
    if(posCache?.key===key)return posCache.map;
    const map=computePositions(c,cast,{at,visits,pending});
    // A man who stopped Palor is at the street until they part. His usual
    // room must not keep a second copy of him during that same encounter.
    const meeting=streetMeet();
    if(meeting&&map.has(meeting.character_id)){
      const loc=streetLocation(meeting.node_id);
      map.set(meeting.character_id,schedules.locationAllowed(meeting.character_id,loc)?loc:null);
      map.why.set(meeting.character_id,{kind:'street_meeting',street_node_id:meeting.node_id});
    }
    if(walks){
      localWalks(map,cast,at,c);
      const state=playState(),busy=new Set(state.companion?.character_ids||[state.companion?.character_id]);
      const conversations=new Map(),playerLocation=w.playerLocation();
      for(const chat of all("SELECT mode,character_id,participants_json,memo_json,location_id,channel FROM play_conversations WHERE status='open' AND rewound_at IS NULL")){
        for(const id of chat.mode==='group'?listeningGroup(chat,participantsOf(chat)):[chat.character_id]){
          busy.add(id);
          if(chat.channel==='in_person'&&playerLocation&&chat.location_id===playerLocation)conversations.set(id,playerLocation);
        }
      }
      const links=new Map();
      for(const row of all("SELECT character_id,location_id,role FROM world_places WHERE role IN ('home','work') ORDER BY role")){
        if(!links.has(row.character_id))links.set(row.character_id,new Map());
        links.get(row.character_id).set(row.location_id,row.role);
      }
      detailPositions({map,at,cast,tree:treeCache,busy,conversations,links,life:lifeState.snapshot(at),
        allowed:(person,loc)=>schedules.locationAllowed(person.id,loc)&&keepInWardrobe(person,loc)===loc});
      applyOnSite(map,at,cast,new Set(busy));
      w.privateLife.describeMeetings({at,positions:map,busy});
    }
    posCache={key,map};return map;
  }
  // Resolve each outing after the real commitments. Nothing is persisted or
  // rolled on a preview, and replacing one Map entry removes the indoor copy.
  function localWalks(map,cast,at,c){
    const areas=new Map();
    for(const area of treeCache.nodes){
      if(area.archived||area.placed===false||!streetStop(area))continue;
      const street=townStreet(area.id);
      // A region is a map, not a room. On maps without a catalogue street,
      // keep the location null and use the map node for exact co-presence.
      const loc=street?.location_id||(!isRegion(area)&&area.location_id)||null;
      areas.set(area.id,{area,street,loc,candidates:[]});
    }
    if(!areas.size)return;
    const state=playState(),busy=new Set(state.companion?.character_ids||[state.companion?.character_id]);
    const current=areas.get(state.node_id)||[...areas.values()].find(x=>x.street?.id===state.node_id);
    for(const chat of all("SELECT id,character_id,participants_json,memo_json,mode,channel,location_id,created_at FROM play_conversations WHERE status='open' AND rewound_at IS NULL")){
      for(const id of chat.mode==='group'?listeningGroup(chat,participantsOf(chat)):[chat.character_id]){
        busy.add(id);
        if(!current||chat.channel!=='in_person'||chat.location_id!==current.loc||!map.has(id)||
           !(state.street_chats?.[chat.id]===current.area.id||current.loc&&state.updated_at<=chat.created_at)||
           !schedules.locationAllowed(id,current.loc)||
           ['street_meeting','appointment','event','on_the_way','scene','day_plan'].includes(map.why.get(id)?.kind))continue;
        map.set(id,current.loc);map.why.set(id,{kind:'scene',street_node_id:current.area.id,
          activity:isRegion(current.area)?'Séta közben beszélget Palorral.':'Az utcán beszélget Palorral.'});
      }
    }
    if(at.getHours()<8||at.getHours()>=22)return;
    const stateAt=lifeState.snapshot(at),weather=weatherAt(at);
    for(const person of cast){
      const {id,name}=person;
      const node=treeCache.byLocation.get(map.get(id)),r=map.why.get(id);
      if(busy.has(id)||r?.fixed)continue;
      const named=scheduledWalkTown(r);
      if(named){
        const matches=[...areas.values()].filter(({area})=>(area.short_name||area.name)===named);
        const group=matches.length===1&&matches[0];
        if(group&&raceOf(id)==='human'&&!/fenevad/iu.test(name)&&schedules.locationAllowed(id,group.loc)&&
           sprites?.forCharacter(id).some(s=>s.expression==='alap'&&!s.torso_only))
          group.candidates.push({id,name,type:'walk',scheduledActivity:r.activity});
        continue;
      }
      if(!node||!['schedule','place'].includes(r?.kind))continue;
      const chain=placeChain(node,treeCache.byId);
      const area=chain.find(n=>isRegion(n)||isSettlement(n)),group=areas.get(area?.id);
      if(!group||node===area||chain.some(n=>n.archived||n.placed===false||kindOf(n)==='vehicle')||
         raceOf(id)!=='human'||/fenevad/iu.test(name)||!schedules.locationAllowed(id,group.loc))continue;
      // An isolated fixed two-hour cell is a commitment. Only adjacent
      // matching cells count as a long routine that can fit a coffee break.
      const repeated=r.timed&&[-2,2].some(offset=>{
        const d=new Date(at);d.setHours(at.getHours()+offset);
        const other=schedules.entryAt(id,c.day,SLOTS[slotIndexAt(d)].id,weekdayOf(c.day),d.getMonth()+1,d,false);
        return other?.timed&&other.location_id===r.location_id&&other.activity===r.activity;
      });
      const type=walkType(r,{repeated,workshop:chain.some(n=>/műhely/iu.test(n.name))});
      if(type&&sprites?.forCharacter(id).some(s=>s.expression==='alap'&&!s.torso_only))group.candidates.push({id,name,type,state:stateAt(person)});
    }
    for(const {area,loc,candidates} of areas.values()){
      for(const {id,activity,street_walk} of streetWalks(at,c.day,candidates,{rural:isRegion(area),weather})){
        map.set(id,loc);map.why.set(id,{kind:'street_walk',street_node_id:area.id,activity,street_walk});
      }
    }
  }
  // world:schedule:<character id> = {entries:[{days:[0-6, 0 = Sunday], slot, location_id, months?:[1-12]}]}.
  // The first matching entry wins; a location missing from the catalogue is ignored.
  function scheduled(cid,day,slotId){
    // Through the schedules module, so a shift cycle counts here too (2026-11-23).
    const hit=schedules.entryAt(cid,day,slotId,weekdayOf(day),Number(String(day).slice(5,7)),now());
    return hit&&one('SELECT 1 FROM locations WHERE id=?',hit.location_id)?hit.location_id:null;
  }
  const walkThrough=loc=>{const n=treeCache.nodes?.find(x=>x.location_id===loc);return !!n&&(isPassage(n)||isRegion(n));};
  // Fantasy beings live only in Palor's wardrobe (owner, 2026-11-20, "Szereplők helye a világban"):
  // ogres, goblins, orcs and the like never stand in the real world; outside the wardrobe the one
  // non-human being is the Fenevad. A place is "in the wardrobe" when it or a place above it in the
  // location tree is the wardrobe ("szekrény").
  const inWardrobe=loc=>{const nodes=treeCache.nodes||[];let n=nodes.find(x=>x.location_id===loc);
    for(let depth=0;n&&depth<40;depth++){if(/szekrény/i.test((n.name||'')+' '+(n.short_name||'')))return true;n=n.parent_id?nodes.find(x=>x.id===n.parent_id):null;}
    return false;};
  // Every non-human race is locked in for now (owner, 2026-11-21). The Fenevad is the one exception,
  // also by name, so a later race change on his profile cannot lock him in by accident.
  const wardrobeOnly=character=>(character.race||'human')!=='human'&&!/fenevad/i.test(character.name||'');
  const raceOf=id=>one('SELECT race FROM characters WHERE id=?',id)?.race||'human';
  // A wardrobe-only character placed outside (an old appointment, an event, a schedule) is moved to
  // his own wardrobe place instead, or left off the map if he has none.
  function keepInWardrobe(person,loc){
    if(!loc||!wardrobeOnly({...person,race:raceOf(person.id)})||inWardrobe(loc))return loc;
    const own=w.placesOf(person.id).filter(p=>inWardrobe(p.location_id));
    return (own.find(p=>p.role==='home')||own[0])?.location_id||null;
  }
  // S1 (2026-11-21): where everyone is AND why – appointment / event / schedule / place role /
  // last seen – so the character knows why he is there and the owner can check it.
  function computePositions(c,cast,{at=null,visits=null,historical=false,pending,travel=true}={}){
    const out=new Map(),why=new Map(),slotId=SLOTS[c.slot_index].id;out.why=why;
    out.skippedVisits=new Map();
    const events=all(`SELECT payload_json,${EVENT_CORRECTION} FROM world_events WHERE rewound_at IS NULL AND world_day=? AND ${POSITION_EVENT} ORDER BY rowid`,c.day).map(eventPositions);
    const bySlot=new Map(SLOTS.map(s=>[s.id,new Map()]));
    for(const e of events)for(const [id,loc] of e.positions){
      if(loc&&(!e.adjusted||treeCache.byLocation.has(loc)))bySlot.get(e.slot)?.set(id,loc);
    }
    const nowIso=at?.toISOString()||iso(),k0=clock(),live=!historical&&(!!at||c.day===k0.day&&c.slot_index===k0.slot_index);
    for(const c2 of cast){
      // Owner audit 2026-12-01: an open intimate scene keeps the partner where it happens, so a break
      // or a schedule change never walks him out of bed in the middle of sex.
      if(live){const held=one("SELECT location_id FROM play_conversations WHERE character_id=? AND status='open' AND channel='in_person' AND mode='intimate' AND rewound_at IS NULL AND location_id IS NOT NULL ORDER BY rowid DESC LIMIT 1",c2.id);if(held){out.set(c2.id,held.location_id);why.set(c2.id,{kind:'scene'});continue;}}
      // Summoned by phone and still on the way (2026-11-23): nowhere on the map until he arrives.
      if(live&&one("SELECT 1 FROM play_summon_arrivals r JOIN play_appointments a ON a.id=r.appointment_id WHERE a.character_id=? AND a.status='accepted' AND r.arrive_at>?",c2.id,nowIso)){out.set(c2.id,null);why.set(c2.id,{kind:'on_the_way'});continue;}
      // An accepted meeting with Palor wins over everything else at that time (a summoned one from
      // its arrival time on).
      const appt=one("SELECT a.id,a.location_id,(SELECT source FROM play_appointment_sources WHERE appointment_id=a.id) source FROM play_appointments a WHERE a.character_id=? AND a.world_day=? AND a.slot=? AND a.status='accepted' AND NOT EXISTS(SELECT 1 FROM play_summon_arrivals r WHERE r.appointment_id=a.id AND r.arrive_at>?) ORDER BY a.created_at DESC,a.rowid DESC LIMIT 1",c2.id,c.day,slotId,nowIso);
      let loc=appt?.location_id||null;
      // A promise to meet elsewhere is not a departure. Stay here until
      // Palor ends the face-to-face talk or actually takes him along.
      if(live&&appt?.source==='dialogue'){
        const held=one("SELECT c.location_id FROM play_dialogue_dates d JOIN play_conversations c ON c.id=d.conversation_id "+
          "WHERE d.appointment_id=? AND c.status='open' AND c.channel='in_person' AND c.rewound_at IS NULL",appt.id);
        if(held?.location_id&&held.location_id!==loc){
          out.set(c2.id,held.location_id);why.set(c2.id,{kind:'scene'});continue;
        }
      }
      if(loc){out.set(c2.id,keepInWardrobe(c2,loc));why.set(c2.id,{kind:'appointment',source:appt.source||null,appointment_id:appt.id});continue;}
      loc=bySlot.get(slotId)?.get(c2.id)||null;
      if(loc)why.set(c2.id,{kind:'event'});
      // Weekly schedule (plan 3.2, 2026-11-15): a fixed place per weekday and day part.
      // Today's plan (S3 morning step) before the weekly routine.
      if(!loc){const dp=w.morning?.planFor(c2.id,c.day,slotId);if(dp&&one('SELECT 1 FROM locations WHERE id=?',dp.location_id)){loc=dp.location_id;why.set(c2.id,{kind:'day_plan',reason:dp.reason});}}
      const visit=visits?.get(c2.id),visitNode=treeCache.byLocation?.get(visit?.location_id);
      const visitFits=visit&&visitNode&&visitLocation(visitNode,treeCache.byId,treeCache.nodes)&&
        (visit.reason?.trim()||dropInAllowed(localProfile(visit.location_id),at||now()))&&
        schedules.locationAllowed(c2.id,visit.location_id)&&
        one('SELECT 1 FROM locations WHERE id=?',visit.location_id)&&
        keepInWardrobe(c2,visit.location_id)===visit.location_id;
      const e=!loc?schedules.entryAt(c2.id,c.day,slotId,weekdayOf(c.day),Number(String(c.day).slice(5,7)),at):null;
      const work=e&&scheduleWork(c2.id,e);
      const authoredVisit=!loc&&!work&&!e?.hygiene&&visitFits&&visit.kind==='occasional_visit';
      const justified=usual=>{
        const conflict=visitConflict(visitNode,c2.id,usual,visit.reason,{planned:true});
        if(conflict)out.skippedVisits.set(c2.id,{id:visit.id,location_id:visit.location_id,usual,conflict});
        return !conflict;
      };
      if(e?.proposed_place&&!e.location_id){
        if(authoredVisit&&e.flexible&&justified(null)){out.set(c2.id,visit.location_id);why.set(c2.id,visit);continue;}
        out.set(c2.id,null);why.set(c2.id,{kind:'off_map',activity:e.activity,privacy:e.privacy,proposed_place:e.proposed_place,flexible:!!e.flexible});continue;
      }
      if(e&&one('SELECT 1 FROM locations WHERE id=?',e.location_id)){
        loc=e.location_id;
        const fixedVenue=!e.timed&&!e.flexible&&!e.cycle_state&&guestVenue(c2.id,loc);
        why.set(c2.id,{kind:'schedule',activity:e.activity||'',privacy:e.privacy||'public',location_id:loc,work,
          timed:!!e.timed,flexible:!!e.flexible,cycle:!!e.cycle_state,...(e.short_visit?{short_visit:true}:{}),...(e.hygiene?{hygiene:true}:{}),...(fixedVenue?{fixedVenue}:{})});
      }
      if(!loc){
        const linked=usualPlace(w.placesOf(c2.id),c);
        loc=linked?.location_id||null;
        if(loc)why.set(c2.id,{kind:'place',role:linked.role||'other'});
      }
      // An earlier sighting can fill a gap. A later event cannot place him
      // retrospectively, and insertion order can differ from game time.
      if(!loc&&!w.placesOf(c2.id).length&&c.slot_index>0){
        for(let n=c.slot_index-1;n>=0&&!loc;n--)loc=bySlot.get(SLOTS[n].id).get(c2.id)||null;
      }
      if(loc&&!why.has(c2.id))why.set(c2.id,{kind:'last_seen'});
      if(authoredVisit&&why.get(c2.id)?.role!=='work'&&justified(loc)){
        out.set(c2.id,visit.location_id);why.set(c2.id,visit);continue;
      }
      if(visitFits&&visit.kind==='passerby'&&freeForPasserby(why.get(c2.id))&&plausiblePasserby(visitNode,c2.id,loc,visit.activity_id==='ismerkedes'?visit.minutes:0)){
        out.set(c2.id,visit.location_id);why.set(c2.id,visit);continue;
      }
      out.set(c2.id,indoor(keepInWardrobe(c2,loc),c2,c.slot_index,why.get(c2.id)));
    }
    // A voluntary outing can only replace an explicitly free cell that survived
    // all higher priorities above. Reading the map never plans another trip.
    if(at)intentVisits.apply({at,positions:out,cast,pending});
    if(at&&travel&&treeCache.nodes.length)applyRoutineTrips(out,cast,at,c.day);
    // Final gate covers appointments, events, day plans, visits and indoor fallback alike.
    for(const [cid,loc] of out)if(loc&&!schedules.locationAllowed(cid,loc)){out.set(cid,null);why.set(cid,{kind:'location_scope',activity:'Most nincs az engedélyezett helyszínén.'});}
    return out;
  }
  // Both the presence resolver and the route planner use exactly the same
  // fallback. A street link alone never makes that street a home or workplace.
  function usualPlace(links,c){
    const places=links.filter(p=>!walkThrough(p.location_id));
    const homeRank=name=>c.slot_index===3?(/háló/i.test(name)?0:/nappali/i.test(name)?1:/fürdő|wc|mosdó/i.test(name)?9:2):(/nappali/i.test(name)?0:/háló/i.test(name)?1:/fürdő|wc|mosdó/i.test(name)?9:2);
    const pick=role=>{const list=places.filter(p=>p.role===role);if(role==='home')list.sort((a,b)=>homeRank(a.location_name)-homeRank(b.location_name)||a.location_name.length-b.location_name.length);return list[0];};
    if(c.slot_index===3)return pick('home');
    return (c.slot_index<=1&&c.workday?pick('work')||pick('routine'):c.slot_index===2?pick('routine'):null)||pick('home')||places[0];
  }
  function scheduleWork(cid,e,links){
    if(/(?:dolgozi|dolgozo|műszak|ügyelet|munkaidő|szolgálat)/iu.test(e.activity||''))return true;
    const work=new Set((links||w.placesOf(cid)).filter(p=>p.role==='work').map(p=>p.location_id));
    const node=treeCache.byLocation?.get(e.location_id);
    return work.has(e.location_id)||placeChain(node,treeCache.byId).some(n=>work.has(n.location_id));
  }
  // An itinerary is a projection of the stored routine. Keep one day per
  // person, invalidated by edits to doors, the approved tree, links or grid.
  let tripCache;
  function routinePlanner(day){
    const rows=doorRecords(),stamp=JSON.stringify(rows);
    if(tripCache?.nodes!==treeCache.nodes||tripCache.stamp!==stamp){
      const routes=new Map(),nodes=treeCache.nodes;
      let doors;
      const plan=(from,to,mode='foot')=>{
        doors??=doorNetwork(nodes,new Map(),new Map(),rows);
        const start=origins(nodes).get(from)?.id||from;
        const key=mode+'|'+start;
        if(!routes.has(key))routes.set(key,doors.neighborhood(start,{mode}));
        return routes.get(key)(to);
      };
      tripCache={nodes,stamp,plans:new Map(),network:{byId:treeCache.byId,byLocation:treeCache.byLocation,townStreet,plan}};
    }
    const {network,plans}=tripCache,cast=w.meetable(),actors=new Map(cast.map(c=>[c.id,c]));
    const cars=new Set(treeCache.nodes.filter(n=>!n.archived&&n.placed!==false&&kindOf(n)==='vehicle').map(n=>vehicleOwner(n,cast)));
    const morning=lifeState.snapshot(new Date(day+'T06:00:00'));
    const itinerary=cid=>{
      const source=schedules.travelSource(cid),links=w.placesOf(cid);
      const person=actors.get(cid)||{id:cid},traits=person.profile?.values,state=morning(person),hasCar=cars.has(cid);
      const signature=JSON.stringify([links.map(p=>[p.location_id,p.location_name,p.role]),traits?.conscientiousness?.value,hasCar,state]);
      const old=plans.get(cid);
      if(old?.day===day&&old.raw===source.raw&&old.signature===signature)return old.plan;
      const snapshot=source.load(),homes=links.filter(p=>p.role==='home'&&snapshot.allowed(p.location_id));
      const policy=createDailyPolicy({id:cid,traits,state,hasCar,preferences:snapshot.preferences,
        homeAt:at=>usualPlace(homes,clockAt(at))?.location_id});
      const plan=routineStops(day,snapshot,{network,policy,
        fallback:at=>usualPlace(links,clockAt(at)),isWork:e=>scheduleWork(cid,e,links)});
      // An explicit location allowlist authorizes the named street itself,
      // never an untagged frontage that happens to use its photograph.
      if(!snapshot.allowed(null))for(const trip of plan.trips)trip.taggedStreetOnly=true;
      plan.pace=policy.pace;
      plan.scheduled=!!source.raw;
      plans.set(cid,{day,raw:source.raw,signature,plan});
      return plan;
    };
    return {itinerary,network};
  }
  function applyRoutineTrips(map,cast,at,day){
    const {itinerary,network}=routinePlanner(day);
    map.stopBounds=new Map();
    for(const person of cast){
      const {id}=person,r=map.why.get(id);
      if(r?.kind==='intent_transit'&&r.leg){
        const {from,to,start,end}=r.leg;
        const window=routineTravelWindow({boundary:start,from:{location_id:from},to:{location_id:to}},network);
        const leg=window&&atStreetSection(routineTravel(at,{...window,end}),
          {...r.leg,taggedStreetOnly:!schedules.locationAllowed(id,null)},treeCache,at);
        if(leg?.street_node_id&&schedules.locationAllowed(id,leg.location_id)&&raceOf(id)==='human'&&!/fenevad/iu.test(person.name)){
          map.set(id,leg.location_id);
          map.why.set(id,{...leg,kind:'intent_transit'});
        }else map.why.set(id,{kind:r.kind,activity:r.activity});
        continue;
      }
      if(!['schedule','place'].includes(r?.kind)||r.hygiene||wardrobeOnly({...person,race:raceOf(id)}))continue;
      const {trips,holds,scheduled,changes}=itinerary(id);
      const hold=holds.find(h=>at>=h.start&&at<h.change);
      if(hold){
        const why={kind:'schedule',work:true,timed:true,location_id:hold.location_id,activity:'Átöltözésre készül a műszak után.',privacy:'public',fixed:true};
        map.set(id,indoor(hold.location_id,person,slotIndexAt(at),why));map.why.set(id,why);
        continue;
      }
      const trip=trips.find(t=>at>=t.start&&at<t.end);
      if(!trip){
        const changed=changes.find(x=>at>=x.start&&at<x.end);
        if(changed){
          const why={kind:'schedule',work:!!changed.work,location_id:changed.location_id,timed:true,
            activity:adjustmentText[changed.reason],privacy:'public',fixed:true};
          map.set(id,indoor(changed.location_id,person,slotIndexAt(at),why));map.why.set(id,why);
          continue;
        }
        if(trips.length)map.stopBounds.set(id,stopBounds(at,trips));
        continue;
      }
      if(intentVisits.returned(id,trip.boundary,trip.to))continue;
      const travel=atStreetSection(routineTravel(at,trip),trip,treeCache,at);
      map.set(id,travel.location_id);
      map.why.set(id,{...travel,scheduled});
    }
  }
  function routineTripList(id,day){
    const plan=routinePlanner(day).itinerary(id),label=loc=>treeCache.byLocation.get(loc)?.path;
    const area=stop=>treeCache.byId.get(stop.street_node_id)?.short_name||treeCache.byId.get(stop.street_node_id)?.name;
    const at=now(),person=w.meetable().find(c=>c.id===id)||{id};
    return {day,weather:weatherAt(at),state:lifeState.at(person,at),pace:plan.pace,
      habits:intentVisits.habits(id,at).map(h=>({...h,place:label(h.location_id)})),
      changes:plan.changes.map(c=>({start:c.start,end:c.end,reason:c.reason})),
      trips:plan.trips.map(t=>{
        const sections=streetSectionLabels(t,treeCache);
        return {start:t.start,end:t.end,from:label(t.from),to:label(t.to),mode:t.mode,offset:t.offset||0,reason:t.reason,
          areas:sections.length?sections:[...new Set([area(t.origin),area(t.destination)])].filter(Boolean)};
      })};
  }
  const freeForPasserby=r=>r?.kind==='place'&&r.role!=='work'||r?.kind==='schedule'&&r.privacy==='public'&&!r.fixedVenue&&!r.work&&(!r.timed||r.flexible)&&!r.cycle
    &&/^(leisure|nature|shop|public)$/.test(kindOf(treeCache.byLocation?.get(r.location_id)));
  const isTrialShore=place=>{
    const n=typeof place==='string'?treeCache.byLocation?.get(place):place;
    return !!n&&n.placed!==false&&!n.archived&&(n.location_id===gardonyNudi.location||venueStyle(n)==='shore');
  };
  const venueAt=loc=>{
    const node=treeCache.byLocation?.get(loc);
    if(!node||placeChain(node,treeCache.byId).some(n=>n.archived||n.placed===false||['home','vehicle'].includes(kindOf(n))))return null;
    if(isTrialShore(node))return 'shore';
    const venue=visitVenue(node.short_name||node.name,venueStyle(node));
    return venue==='forest_parking'||venue&&publicVisitPlace(placeChain(node,treeCache.byId))?venue:null;
  };
  // A fixed public visit can vary on site. This function never grants entry,
  // creates an appointment or changes the known route or the weekly grid.
  function guestVenue(id,loc){
    const node=treeCache.byLocation?.get(loc);
    if(!node||!schedules.sparse(id))return null;
    const style=loc===gardonyNudi.location?'shore':venueStyle(node);
    if(!['shore','reeds','forest_parking','truck_stop','hideout'].includes(style))return null;
    const linked=new Set(w.placesOf(id).filter(p=>['home','work'].includes(p.role)).map(p=>p.location_id));
    if(placeChain(node,treeCache.byId).some(p=>p.archived||p.placed===false||linked.has(p.location_id))||
      !schedules.locationAllowed(id,loc)||keepInWardrobe({id,name:one('SELECT name FROM characters WHERE id=?',id)?.name},loc)!==loc)return null;
    return style;
  }
  function applyOnSite(map,at,cast,busy){
    const minutes=(at.getHours()%2)*60+at.getMinutes();
    if(minutes<25||minutes>=110)return;
    const isoAt=at.toISOString();
    if(!busy){
      busy=new Set();
      for(const row of all("SELECT character_id,participants_json FROM play_conversations WHERE rewound_at IS NULL AND created_at<=? AND (closed_at IS NULL OR closed_at>?)",isoAt,isoAt)){
        busy.add(row.character_id);
        for(const id of JSON.parse(row.participants_json||'[]')||[])busy.add(id);
      }
    }
    // Keep an offered gesture available until the player has answered it.
    for(const row of all("SELECT audience_json FROM play_initiatives WHERE state IN ('offered','observed') AND created_at<=? AND expires_at>?",isoAt,isoAt))
      for(const id of JSON.parse(row.audience_json))busy.add(id);
    for(const c of w.autonomous())busy.add(c.id);
    applyGuestPeriods({map,cast,at,busy});
  }
  const intentVisits=installIntentVisits({one,all,run,transaction,schedules,solo,placesOf:w.placesOf,venueAt,
    socialContext:w.privateLife.outingContext,meetStreets:w.privateLife.meetStreets,palorId:()=>w.palor()?.id,
    avoidStreet:()=>{const here=currentNode(treeCache.nodes);return streetStop(here)?here.id:null;},
    visitContext:(actor,at,destination,window,origin)=>{
      const plan=routinePlanner(worldDayAt(at)).itinerary(actor.id);
      const blocked=!!visitConflict(treeCache.byLocation.get(destination),actor.id,origin,null,{planned:true})||
        !dropInAllowed(localProfile(destination),window.arriveAt,window.leaveBy)||
        plan.changes.some(x=>x.start<window.endAt&&x.end>window.leaveAt)||
        plan.trips.some(x=>x.offset&&x.start<window.endAt&&x.end>window.leaveBy&&x.end>window.endAt);
      return {...lifeState.at(actor,at),weather:weatherAt(at),blocked};
    },
    // At a slot boundary an accepted appointment or authored event can replace
    // the next scheduled location. Ignore other detours in this one-actor probe.
    nextStop:(actor,at)=>computePositions(clockAt(at),[actor],{at,visits:solo.active(at),historical:true,pending:[],travel:false}).get(actor.id),
    createRoutes:map=>{
      const network=doorNetwork(treeCache.nodes,new Map(),map),routes=new Map();
      return actor=>(from,to)=>{
        const start=treeCache.byLocation.get(from),end=treeCache.byLocation.get(to);
        if(!start||!end||start.archived||start.placed===false||end.archived||end.placed===false)return null;
        if(!routes.has(start.id))routes.set(start.id,network.neighborhood(start.id));
        const plan=routes.get(start.id)(end.id);
        if(!plan.reachable||plan.cross_town||plan.target_id!==end.id||!plan.steps.length)return null;
        for(const {id} of plan.steps){
          const loc=treeCache.byId.get(id)?.location_id;
          if(loc&&(!schedules.locationAllowed(actor.id,loc)||keepInWardrobe(actor,loc)!==loc))return null;
        }
        return plan.minutes;
      };
    }});
  w.resolveIntentVisits=(at=now(),{onStep=true}={})=>{
    if(!treeCache.nodes?.length)return 0;
    const cast=w.meetable(),state=playState(),busy=new Set(state.companion?.character_ids||[state.companion?.character_id]);
    busy.add(streetMeet()?.character_id);
    for(const chat of all("SELECT character_id,participants_json FROM play_conversations WHERE status='open' AND rewound_at IS NULL")){
      busy.add(chat.character_id);
      for(const id of JSON.parse(chat.participants_json||'[]')||[])busy.add(id);
    }
    const k=clockAt(at),map=positions();
    // Two men can arrive at 14:21 even though the afternoon began at noon.
    // Recheck the exact visible stop only on travel/wait, never during a preview.
    if(onStep&&(k.slot_index>0||[...map.why.values()].some(r=>r.outingPartner)))w.advancePrivateLife({day:k.day,slot:SLOTS[k.slot_index].id,
      locate:()=>map,localOnly:true,at,busy});
    return intentVisits.plan({at,cast,busy,positions:map});
  };
  w.privateVisitRules=()=>{
    const homes=new Map();
    return {canVisit:(id,loc)=>schedules.locationAllowed(id,loc)&&keepInWardrobe({id,name:one('SELECT name FROM characters WHERE id=?',id)?.name},loc)===loc,
      homeFor:(id,loc)=>{
        if(!homes.has(id))homes.set(id,new Set(w.placesOf(id).filter(p=>p.role==='home').map(p=>p.location_id)));
        const seen=new Set();
        for(let n=treeCache.byLocation?.get(loc);n&&!seen.has(n.id);n=treeCache.byId.get(n.parent_id)){
          if(homes.get(id).has(n.location_id))return true;
          seen.add(n.id);
        }
        return false;
      }};
  };
  w.playerLocation=()=>sceneNode(currentNode(treeCache?.nodes||[]))?.location_id||null;
  // Both the clock and a world round use the same local-only roster and snapshot.
  w.advancePrivateLife=({day,slot,locate,localOnly=false,at=null,busy=null})=>{
    const meetable=w.meetable(),positions=locate(meetable,{includeWalks:true}),rules=w.privateVisitRules();
    const venues=new Map();
    const venue=loc=>{
      if(!venues.has(loc))venues.set(loc,venueAt(loc));
      return venues.get(loc);
    };
    const candidates=privateLifeCast({meetable,autonomous:localOnly?[]:w.autonomous(),positions,at:at||positions.asOf,venue,canVisit:rules.canVisit});
    const socialBusy=roomLife.occupied(at||positions.asOf||now(),day);
    const cast=candidates.filter(c=>!busy?.has(c.id)&&!socialBusy.has(c.id));
    if(cast.length<2)return 0;
    return w.privateLife.advance({day,slot,cast,positions,palorId:w.palor()?.id,avoidLocation:w.playerLocation(),...rules});
  };
  // Local simulation follows game time even when paid world turns are disabled.
  // Loading a save establishes the clock baseline without inventing elapsed days.
  async function followPrivateLife(){
    if(!w.privateLife||!gameClock)return;
    const key='world:private-life-clock',k=clock(),nowIndex=k.slot_index;
    const read=()=>one('SELECT value FROM application_settings WHERE key=?',key)?.value;
    const mark=(day,index)=>run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,day+'|'+index);
    const end=k.day+'|'+nowIndex,previous=read();
    if(!previous||previous>end){mark(k.day,nowIndex);return;}
    if(previous===end)return;
    await tree();
    let [day,index]=previous.split('|');index=Number(index);
    while(day+'|'+index<end){
      if(++index===SLOTS.length){day=addDays(day,1);index=0;}
      const slot=SLOTS[index].id;
      const locate=index?await w.prepareOffscreenPositions({day,slot}):null;
      // Another browser can reach the same boundary while the tree loads.
      if(read()>=day+'|'+index)continue;
      transaction(()=>{
        if(locate)w.advancePrivateLife({day,slot,locate});
        mark(day,index);
      });
    }
    w.resolveIntentVisits(now(),{onStep:false});
  }
  w.prepareOffscreenPositions=async({day,slot,asOf=null})=>{
    const slot_index=SLOTS.findIndex(s=>s.id===slot);
    if(slot_index<0)return null;
    await tree();
    const weekday=weekdayOf(day),instant=now(),current=clockAt(instant);
    const live=day===current.day&&slot_index===current.slot_index;
    const start=new Date(day+'T12:00:00');start.setHours(SLOTS[slot_index].hour,0,0,0);
    const at=asOf?new Date(asOf):live?instant:start;
    if(!Number.isFinite(+at)||at>instant||worldDayAt(at)!==day||slotIndexAt(at)!==slot_index)return null;
    const historical=!live||+at!==+instant;
    return (cast,{includeWalks=false}={})=>{
      // Today's position includes short walks and anyone who stopped Palor
      // in the street. Never project these live overrides into an earlier slot.
      const map=includeWalks&&!historical?positions():
        computePositions({day,slot_index,workday:weekday>=1&&weekday<=5},cast,{at,visits:solo.active(at),historical});
      // Replaying an older slot with a later edit would invent co-presence.
      if(historical)for(const [id,r] of map.why){
        if((['schedule','intent_visit','intent_transit'].includes(r?.kind)||r?.kind==='routine_travel'&&r.scheduled)&&!schedules.validAsOf(id,at)){
          map.set(id,null);map.why.set(id,{kind:'unconfirmed'});
        }
      }
      if(historical||!includeWalks)applyOnSite(map,at,cast);
      map.asOf=at;map.historical=historical;
      return map;
    };
  };
  const REASON_TEXT={appointment:'Palorral beszéltétek meg, hogy most itt találkoztok.',event:'Ma ide hozott a nap egy eseménye.',schedule:'A heti rutinod szerint ilyenkor itt szoktál lenni.',
    occasional_visit:'Ma csak erre volt dolgod, és rövid időre megálltál itt.',passerby:'Éppen erre jártál, és véletlenül futottál össze Palorral. A programjáról csak annyit tudsz, amennyit láttál vagy elmondott.',
    day_plan:'Mára ezt tervezted.',last_seen:'Ma itt voltál utoljára.',home:'Otthon vagy.',work:'Itt dolgozol, most munkaidő van.',routine:'Ez az egyik megszokott helyed ilyenkor.',other:'Ez az egyik helyed.'};
  const REASON_LABEL={scene:'közös jelenet Palorral',on_the_way:'úton Palorhoz',appointment:'találkozó Palorral',event:'mai esemény',schedule:'heti rutin',day_plan:'napi terv',last_seen:'ma itt látták utoljára',home:'otthon',work:'munkahely',routine:'megszokott hely',other:'kapcsolt hely',occasional_visit:'alkalmi látogatás',passerby:'véletlen összefutás'};
  REASON_LABEL.street_walk='rövid séta az utcán';
  REASON_LABEL.routine_travel='úton két helyszín között';
  REASON_TEXT.routine_travel='Éppen úton vagy a következő programodra.';
  REASON_LABEL.street_meeting='találkozás az utcán';
  REASON_LABEL.off_map='térképen kívüli program';
  REASON_LABEL.intent_visit='rövid kitérő';
  REASON_LABEL.intent_transit='úton';
  REASON_TEXT.intent_visit='A szabadidődben tettél ide egy rövid kitérőt.';
  REASON_TEXT.intent_transit='Éppen úton vagy.';
  const reasonKey=r=>!r?null:r.kind==='place'?r.role:r.kind;
  // Why he is where he is now, in his own words for his prompt (null when unknown).
  function reasonOf(cid){const r=positions().why?.get(cid);const k=reasonKey(r);if(k==='day_plan'&&r.reason)return 'Mára ezt tervezted: '+r.reason;
    if(k==='occasional_visit'&&r.reason)return REASON_TEXT[k]+' Az okot te ismered. Csak akkor hozd szóba, ha magadtól elmondanád: '+r.reason;
    if(k==='schedule'&&r.privacy==='secret')return REASON_TEXT.schedule+' Ez a titkod: rajtad kívül senki nem tud róla.';
    if(k==='schedule'&&r.privacy==='private')return REASON_TEXT.schedule+' Erről csak a hozzád legközelebb állók tudnak.';
    if(k==='appointment'&&r.source==='encounter')return 'Útközben összefutottatok Palorral, és veled jött ide.';
    if(k==='appointment'&&r.source==='ride')return 'Te vitted Palort ide autóval.';
    if(k==='appointment'&&r.source==='together')return 'Palorral beszélgetés közben együtt jöttetek át ide.';
    if(k==='appointment'&&r.source==='summon')return 'Palor telefonon megkért, hogy gyere ide, ezért jöttél el.';
    return k?REASON_TEXT[k]||null:null;}
  function sharedSightings(cid,locationId){
    if(!locationId)return '';
    const day=clock().day;
    const shared=solo.recentEncounters(new Date(now().getTime()-14*864e5).toISOString()).some(e=>
      e.encounter_character_id===cid&&e.location_id===locationId&&e.roll_day!==day&&['recognition','stop'].includes(e.encounter_kind));
    return shared?' Korábban is észrevettétek egymást ezen a helyen. A felismerésből lehet köszönés, ugratás vagy flört, ha illik a mostani pillanathoz. Ha kölcsönös a vonzalom és a hely túl nyilvános, a saját hangodon javasolhatsz egy nyugodtabb helyet. Palor válaszát és a beleegyezését a jelenetben várd meg.':'';
  }
  // His routine's activity here and now (when the weekly routine put him here and it says one).
  const routineActivity=(cid,locationId)=>{const r=positions().why?.get(cid);return ['schedule','intent_visit'].includes(r?.kind)&&r.activity&&(!locationId||r.location_id===locationId)?r:null;};
  // Consistency checks (2026-11-23): the facts each screen reads, handed to app/invariants.mjs.
  async function invariantsReport(){
    const nodes=await tree(),here=currentNode(nodes),k=clock(),slotId=SLOTS[k.slot_index].id,org=origins(nodes),byIdInv=new Map(nodes.map(n=>[n.id,n]));
    const nodeFacts=nodes.map(n=>({id:n.id,parent_id:n.parent_id||null,location_id:n.location_id||null,name:n.name,short_name:n.short_name,archived:!!n.archived,
      walk_through:isPassage(n)||isRegion(n),town_street:isPassage(n)&&/^(utca|street)$/i.test(String(n.short_name||n.name).trim())&&!!n.parent_id&&townOf(byIdInv,n.parent_id)?.id===n.parent_id,has_entry_room:!!originChild(nodes,n.id,org)?.location_id,in_wardrobe:n.location_id?inWardrobe(n.location_id):false}));
    const cast=w.meetable().map(c=>({id:c.id,name:c.name,wardrobe_only:wardrobeOnly({...c,race:raceOf(c.id)})}));
    const sm=streetMeet(),present=here?presentAt(here):[];if(sm&&here&&sm.node_id===here.id&&!present.includes(sm.character_id))present.push(sm.character_id);
    const openConversations=all("SELECT id,character_id,channel,mode,participants_json FROM play_conversations WHERE status='open' AND rewound_at IS NULL").map(c=>{let participants=[];try{participants=JSON.parse(c.participants_json||'[]');}catch{}return {...c,participants};});
    const groupLinesWithoutSpeaker=one("SELECT count(*) n FROM play_lines l JOIN play_conversations c ON c.id=l.conversation_id WHERE c.mode='group' AND c.rewound_at IS NULL AND l.speaker='character' AND NOT EXISTS(SELECT 1 FROM play_line_speaker s WHERE s.line_id=l.id)").n;
    const appointmentsWithoutPlace=all("SELECT a.id,a.character_id FROM play_appointments a WHERE a.world_day=? AND a.slot=? AND a.status='accepted' AND (a.location_id IS NULL OR NOT EXISTS(SELECT 1 FROM locations l WHERE l.id=a.location_id))",k.day,slotId);
    return {day:k.day,slot:slotId,...checkInvariants({nodes:nodeFacts,cast,positions:positions(),palorNodeId:here?.id||null,streetMeet:sm,presentAtPalor:present,openConversations,groupLinesWithoutSpeaker,appointmentsWithoutPlace})};
  }
  // Owner view (S1): every meetable character in each part of today, with the reason, plus the gaps.
  function whereabouts({week=false}={}){
    const k=clock(),cast=w.meetable(),name=id=>one('SELECT name FROM locations WHERE id=?',id)?.name||null;
    const slots=SLOTS.map((s,i)=>{const map=i===k.slot_index?positions():computePositions({...k,slot_index:i},cast);
      return {slot:s.id,label:s.label,current:i===k.slot_index,people:cast.map(c=>{
        const loc=map.get(c.id)||null,r=map.why.get(c.id),detail=map.details?.get(c.id);
        const travel=r?.started_at&&travelTimes(r);
        const activity=detail?{activity:detail.from+'–'+detail.until+' · '+detail.text,privacy:detail.personal?'private':r.privacy||'public'}:
          travel?{activity:travel.from+'–'+travel.until+' · '+r.activity}:
          ['schedule','off_map','street_walk','intent_visit'].includes(r?.kind)&&r.activity?{activity:r.activity,privacy:r.privacy}:{};
        return {id:c.id,name:c.name,location_id:loc,location:loc?name(loc):streetPath(r)||r?.proposed_place||null,
          reason:reasonKey(r),...activity,reason_label:REASON_LABEL[reasonKey(r)]||null};
      })};});
    const gaps=[];
    for(const c of cast){
      let sched=null;try{sched=JSON.parse(one('SELECT value FROM application_settings WHERE key=?','world:schedule:'+c.id)?.value||'null');}catch{}
      if(!Object.keys(sched?.hours||{}).length){
        if(!w.placesOf(c.id).length)gaps.push({id:c.id,name:c.name,kind:'no_places',text:sched?.entries?.length?'A beosztásán kívül nincs külön kapcsolt helye.':'Nincs egyetlen kapcsolt helye sem.'});
        else if(!slots[3].people.find(p=>p.id===c.id)?.location_id)gaps.push({id:c.id,name:c.name,kind:'no_home_at_night',text:'Éjjel nincs hol lennie (nincs otthona).'});
      }
      for(const e of Array.isArray(sched?.entries)?sched.entries:[])if(!one('SELECT 1 FROM locations WHERE id=?',e.location_id)){gaps.push({id:c.id,name:c.name,kind:'schedule_missing_place',text:'A heti rutinja nem létező helyre mutat.'});break;}
    }
    const routine_week=week?routineWeek({start:k.day,cast,autonomous:w.autonomous(),schedules,placesOf:w.placesOf,
      venueAt,guestVenue,byLocation:treeCache.byLocation,scheduleWork}):undefined;
    return {day:k.day,weekday:k.weekday,slots,gaps,initiative_check:initiatives.report(),routine_week};
  }
  // A building with an entry room (a home's living room) is never a room Palor stands in: he is
  // always set down in the entry room. Someone placed at the building itself would be invisible in
  // every room (2026-11-15, Attila in the Családi ház), so he is placed in a room of it: at night
  // in the room that carries his name ("Attila szobája"), otherwise in the entry room.
  function indoor(loc,person,slotIndex,reason){
    const nodes=treeCache.nodes;if(!loc||!nodes?.length)return loc;
    const n=nodes.find(x=>x.location_id===loc);if(!n)return loc;
    // A sauna regular already scheduled at the building uses its public rooms after hours.
    // A booking for a specific room or a work shift keeps its original destination.
    if(slotIndex>=2&&reason?.kind==='schedule'&&!reason.work&&/szauna/i.test(n.short_name||n.name)){
      const style=slotIndex===2?'sauna_jacuzzi':'sauna_corridor';
      const room=childrenOf(n.id).find(child=>outdoorMeeting(child)===OUTDOOR_MEETINGS.get(style));
      if(room&&schedules.locationAllowed(person.id,room.location_id))return room.location_id;
    }
    const entry=originChild(nodes,n.id,origins(nodes));if(!entry?.location_id)return loc;
    if(slotIndex===3){const first=String(person.name||'').split(/\s+/)[0].toLocaleLowerCase('hu');
      const own=first.length>=3&&nodes.find(x=>x.parent_id===n.id&&x.location_id&&!x.archived&&/szob|háló/i.test(x.short_name||x.name)&&String(x.short_name||x.name).toLocaleLowerCase('hu').includes(first));
      if(own)return own.location_id;}
    return entry.location_id;
  }
  // Who is exactly at a tree node now (same rule as place(): his position is that location).
  // Someone who stopped Palor on a town street to talk (owner, 2026-11-23) is there with him for
  // this day part, until Palor walks on.
  const townStreet=id=>childrenOf(id).find(n=>!n.archived&&n.placed!==false&&isPassage(n)&&/^(utca|street)$/i.test(String(n.short_name||n.name).trim()));
  const streetStop=node=>!!node&&(!!node.street_section||!!townStreet(node.id)||isRegion(node)||isSettlement(node)&&!/autópálya/iu.test(node.name));
  function streetPath(reason){
    const area=treeCache.byId?.get(reason?.street_node_id);
    if(!area)return null;
    return area.street_section?area.path:area.path+(isRegion(area)?' › séta a környéken':' › Utca');
  }
  function travelTimes(reason){
    const phase=reason.street_walk||reason.transit||reason;
    return {from:clockAt(new Date(phase.section_start||phase.started_at)).time,until:clockAt(new Date(phase.section_end||phase.ends_at)).time,next:[]};
  }
  const streetLocation=id=>sceneNode(treeCache.byId?.get(id))?.location_id||null;
  const streetMeet=()=>{const state=playState(),m=state.street_meet,k=clock();return m&&state.node_id===m.node_id&&m.day===k.day&&m.slot===SLOTS[k.slot_index].id&&schedules.locationAllowed(m.character_id,streetLocation(m.node_id))?m:null;};
  // On a town map Palor stands on its street. Keep the town id for travel,
  // but record conversations against the actual street, just like its preview.
  const sceneNode=node=>{
    const street=node&&townStreet(node.id);
    if(street?.location_id)return {...node,location_id:street.location_id,path:street.path};
    if(isRegion(node))return {...node,location_id:null,path:node.path+' › séta a környéken'};
    return node;
  };
  const atScene=(pos,id,nodeId,loc)=>!!(loc&&pos.get(id)===loc||nodeId&&pos.why.get(id)?.street_node_id===nodeId);
  function presenceOf(pos,id){
    const why=pos.why.get(id),street=treeCache.byId.get(why?.street_node_id);
    return {id,location_id:pos.get(id)||null,street_node_id:street?.street_section?street.parent_id:street?.id||null,
      street_section_id:street?.street_section?street.id:null,street_walk:why?.street_walk||null};
  }
  // A virtual street has no foreign key. Bind the actual conversation to
  // this stop only, clearing the binding when Palor travels elsewhere.
  function rememberStreetTalk(id,node){
    if(!streetStop(node))return;
    const state=playState();
    if(state.node_id!==node.id||state.street_chats?.[id]===node.id)return;
    savePlayState({...state,street_chats:{...state.street_chats,[id]:node.id}});
  }
  const presentAt=node=>{
    const sm=streetMeet(),loc=sceneNode(node)?.location_id,pos=positions();
    return w.meetable().filter(c=>sm?.node_id===node?.id&&sm?.character_id===c.id||atScene(pos,c.id,node?.id,loc)).map(c=>c.id);
  };
  const isHere=(cid,node)=>presentAt(node).includes(cid);
  function playState(){const row=one('SELECT value FROM application_settings WHERE key=?',STATE_KEY);return row?JSON.parse(row.value):{node_id:null};}
  function savePlayState(s){run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',STATE_KEY,JSON.stringify(s));}
  function cover(cid){return one('SELECT cover_id FROM characters WHERE id=?',cid)?.cover_id||null;}
  // The best picture for every location in one query: a location-reference photo first,
  // then the picture with the fewest people on it.
  // A picture may be a place's backdrop only if it shows the place, not people (owner rule
  // 2026-11-13): no character linked to it, not a shared scene or another Play asset, and if the
  // analysis saw people on it, only as small figures in a wide shot. Such pictures stay in the
  // catalogue; the place simply has no backdrop until a real one is added.
  const BACKDROP_OK=BACKDROP_OK_SQL;
  function placeImages(slot=slotIndexAt(now()),exact){
    const images=new Map(),sets=new Map();
    const rows=all(`SELECT l.id location_id,m.id media_id,m.relative_path,m.folder,r.media_id AS backdrop
        FROM locations l JOIN media_tags t ON t.tag_id=l.tag_id JOIN active_media m ON m.id=t.media_id AND m.kind='image'
        LEFT JOIN media_roles r ON r.media_id=m.id AND r.role='location'
        WHERE ${BACKDROP_OK}
        ORDER BY l.id,(r.media_id IS NULL),((l.id=? AND m.id=?) OR (l.id=? AND m.id=?)) DESC,m.relative_path`,
      pakozdParking.location,pakozdParking.backdrop,gardonyNudi.location,gardonyNudi.backdrop);
    // Keep the normal first choice unless it belongs to a complete, explicitly
    // named set from one folder. Partial sets keep the existing day/night fallback.
    for(const row of rows){
      const {location_id:loc,media_id:mid}=row,first=!images.has(loc);
      if(first)images.set(loc,mid);
      if(!row.backdrop||mid===pakozdParking.backdrop||mid===gardonyNudi.backdrop)continue;
      const part=/^(nappal|este|ejjel|éjjel)-[a-f0-9]{10}\.(?:png|jpe?g)$/i.exec(path.basename(row.relative_path))?.[1];
      if(!part)continue;
      if(first)sets.set(loc,{folder:row.folder});
      const set=sets.get(loc);
      if(set&&set.folder===row.folder)set[part.toLowerCase().replace('é','e')]??=mid;
    }
    for(const [loc,set] of sets)if(set.nappal&&set.este&&set.ejjel){
      images.set(loc,slot===3?set.ejjel:slot===2?set.este:set.nappal);
      exact?.add(loc);
    }
    // A replacement may be in a different folder. Only select a photo
    // still referenced by this place and eligible as a background.
    const preferred=new Map(all("SELECT substr(key,17) id,json_extract(value,'$.backdrop') photo FROM application_settings WHERE key GLOB 'play:place-life:*' AND json_valid(value)")
      .filter(r=>r.photo).map(r=>[r.id,r.photo]));
    if(preferred.size)for(const row of rows)if(row.backdrop&&preferred.get(row.location_id)===row.media_id){
      images.set(row.location_id,row.media_id);
      exact?.add(row.location_id);
    }
    return images;
  }
  // A location-reference photo of the place (or of any place inside it).
  function placeImage(locationIds,images=placeImages()){for(const lid of locationIds)if(images.has(lid))return images.get(lid);return null;}
  // A new entry room (a living room made 2026-11-14) has no picture of its own yet: until it gets
  // one it shows its home's picture.
  function imageOfHome(n,byId,images=placeImages()){if(!isOriginName(n))return null;const home=byId.get(n.parent_id);return home?.location_id?images.get(home.location_id)||null:null;}

  // Palor's place: where he last went, else his home in the tree.
  function currentNode(nodes){const s=playState();return (s.node_id&&nodes.find(n=>n.id===s.node_id))||nodes.find(n=>/palor lakása/i.test(n.name))||nodes.find(n=>/^palor/i.test(n.name))||null;}
  // Conversations left open on an earlier day are closed quietly (no AI call, no level change),
  // but only once nothing was said in them for STALE_HOURS: a talk that runs past midnight
  // stays open (2026-11-11; the date alone closed it mid-sentence). Not while he is answering.
  const STALE_HOURS=3;
  function closeStale(){
    const idleSince=new Date(now().getTime()-STALE_HOURS*3600e3).toISOString();
    // Calendar day here (not the world day): a night talk idle for hours is still left behind.
    for(const c of all("SELECT p.id,p.character_id,c.name FROM play_conversations p JOIN characters c ON c.id=p.character_id WHERE p.status='open' AND p.rewound_at IS NULL AND p.mode<>'intimate' AND p.world_day<? AND coalesce((SELECT max(l.created_at) FROM active_play_lines l WHERE l.conversation_id=p.id),p.created_at)<?",localDay(now()),idleSince)){
      if(inFlight.has(c.id)||inFlight.has(c.character_id)||inFlight.has('group:'+c.id))continue;
      run("UPDATE play_conversations SET status='closed',closed_at=?,memo_json=CASE WHEN json_valid(memo_json) THEN json_remove(memo_json,'$.scene_roles','$.scene_state','$.scene_control','$.intimate_presence') ELSE memo_json END,summary_json=? WHERE id=? AND status='open'",iso(),JSON.stringify({title:'Félbehagyott beszélgetés',summary:`A beszélgetés ${c.name} és Palor között félbemaradt.`,level_delta:0}),c.id);
    }
  }
  function openSceneConversation(node,pos,preferredId=null){
    node=sceneNode(node);
    if(!node)return null;
    const here=id=>atScene(pos,id,node.id,node.location_id);
    const candidates=all("SELECT id,character_id,mode,location_id,participants_json,memo_json FROM play_conversations WHERE status='open' AND rewound_at IS NULL AND channel='in_person' ORDER BY rowid DESC")
      .flatMap(c=>{
        const selected={id:c.id,character_id:c.character_id};
        if(c.mode!=='group')return here(c.character_id)?[selected]:[];
        if(c.location_id!==(node.location_id||null)||!c.location_id&&playState().street_chats?.[c.id]!==node.id)return [];
        const available=listeningGroup(c,participantsOf(c)).filter(here).length>=2;
        // Keep the remembered group's transcript accessible even if the company has dispersed.
        return available||c.id===preferredId?[{...selected,mode:'group',available}]:[];
      });
    return candidates.find(c=>c.id===preferredId)||candidates[0]||null;
  }
  // Browsing can start far from Palor. Give the preview the same real doors
  // and entry redirects as travel, without moving him or opening a room.
  function previewSteps(nodes,from,pos){
    if(!from)return {};
    const network=doorNetwork(nodes,new Map(),pos),byId=treeCache.byId,entries=origins(nodes);
    const queue=[from.id],steps=new Map([[from.id,null]]);
    for(const id of queue)for(const edge of network.exits(id)){
      const dest=arrivalOf(nodes,byId,id,edge.id,entries);
      if(steps.has(dest))continue;
      steps.set(dest,steps.get(id)||{via:edge.id,target:dest});queue.push(dest);
    }
    steps.delete(from.id);
    return Object.fromEntries(steps);
  }
  async function overview(preferredId=null){
    closeStale();
    const nodes=await tree(),pos=positions(),pid=w.palor()?.id;
    const node=currentNode(nodes);
    // The owner's selected cover crop/frame is presentation metadata. Returning it with the
    // current cover lets the map show the same person as the character library without guessing.
    const coverViews=new Map(all(`SELECT c.id,c.cover_id,u.cover_crop,f.captured_at FROM characters c LEFT JOIN character_ui u ON u.character_id=c.id LEFT JOIN character_cover_frames f ON f.character_id=c.id AND f.media_id=c.cover_id`).map(c=>[c.id,c]));
    const people=w.meetable().map(c=>{const image=coverViews.get(c.id)||{};return {id:c.id,name:c.name,cover_id:image.cover_id||null,cover_crop:image.cover_crop||null,cover_frame:image.captured_at?{captured_at:image.captured_at}:null,...presenceOf(pos,c.id)};});
    // A picture per place for the town view cards (location reference photo when there is one).
    const images=placeImages();
    // Pictures with people on them (not a location shot) are shown blurred on the cards.
    const busy=new Set(all("SELECT DISTINCT d.media_id FROM depictions d WHERE d.media_id IN (SELECT value FROM json_each(?)) AND NOT EXISTS(SELECT 1 FROM media_roles r WHERE r.media_id=d.media_id AND r.role='location')",JSON.stringify([...images.values()])).map(r=>r.media_id));
    // Place kinds from the names; a character's car or van is wherever its owner is now.
    const cast=w.meetable();
    // Characters linked to each place (home, work…), so search finds "Bastian" at his flat.
    const linked=new Map();for(const r of all('SELECT p.location_id,c.name FROM world_places p JOIN characters c ON c.id=p.character_id'))linked.set(r.location_id,[...(linked.get(r.location_id)||[]),r.name]);
    const byIdAll=new Map(nodes.map(n=>[n.id,n])),entries=origins(nodes);
    const withImages=nodes.map(n=>{const id=n.location_id?images.get(n.location_id)||imageOfHome(n,byIdAll,images):null;const owner=vehicleOwner(n,cast);
      // The street scene belongs to the town. A living room or lake shore is where
      // one arrives (origin); Káloz határa opens like a town with its own map (region).
      return {...n,place_kind:kindOf(n),image_id:id,image_busy:!!id&&busy.has(id),...(streetStop(n)?{street_stop:true}:{}),...(isPassage(n)?{passage:true}:{}),...(isOriginName(n)?{origin:true}:{}),...(isRegion(n)?{region:true}:{}),...(n.id!==district.house&&entries.has(n.id)?{origin_id:entries.get(n.id).id}:{}),...(n.location_id&&linked.has(n.location_id)?{linked:linked.get(n.location_id)}:{}),...(owner?{follows:{character_id:owner,location_id:pos.get(owner)||null}}:{})};});
    const unread=one('SELECT count(*) n FROM world_messages WHERE rewound_at IS NULL AND read_at IS NULL').n;
    const st=playState();
    return {clock:clock(),ai:aiSpend(),tree_version:treeVersion(nodes),palor_id:pid,node_id:node?.id||null,preview_steps:previewSteps(nodes,node,pos),previous_id:st.previous_id||null,recent:(st.recent||[]).filter(id=>id!==node?.id).slice(0,5),nodes:withImages,people,unread_messages:unread,open_conversation:openSceneConversation(node,pos,preferredId),items:itemsView(nodes,node?.id)};
  }
  // What a trip or passing time can change in the overview (C1, 2026-11-14): the client merges
  // it instead of reloading the whole overview after every step.
  // Today's AI spending against the daily cap (real calendar day), for the small meter.
  function aiSpend(){try{const cap=Number(worldEngine.settings?.()?.daily_cap_usd);const usage=one('SELECT cost_usd,input_tokens,cached_tokens FROM world_usage WHERE day=?',localDay(gameClock?.realNow?.()||new Date())),spent=usage?.cost_usd||0;return Number.isFinite(cap)?{spent:Math.round(spent*1000)/1000,cap,cached_percent:usage?.input_tokens>0?Math.round(100*Math.min(usage.cached_tokens||0,usage.input_tokens)/usage.input_tokens):null}:null;}catch{return null;}}
  function stateDelta(nodes){
    const node=currentNode(nodes),pos=positions(),st=playState();
    return {node_id:node?.id||null,preview_steps:previewSteps(nodes,node,pos),clock:clock(),ai:aiSpend(),tree_version:treeVersion(nodes),previous_id:st.previous_id||null,recent:(st.recent||[]).filter(id=>id!==node?.id).slice(0,5),
      // 2026-12-07: Keep ordinary trip rows compact. The client clears absent street fields.
      people:w.meetable().map(({id})=>pos.why.get(id)?.street_node_id?presenceOf(pos,id):{id,location_id:pos.get(id)||null}),items:itemsView(nodes,node?.id),
      unread_messages:one('SELECT count(*) n FROM world_messages WHERE rewound_at IS NULL AND read_at IS NULL').n,
      open_conversation:openSceneConversation(node,pos)};
  }
  // ---- Palor's things ---------------------------------------------------------------------
  // "here" means the same building or site (a car at Feri háza is here in Feri's living room).
  function itemsView(nodes,hereId){
    const byId=new Map(nodes.map(n=>[n.id,n])),hereAnchor=hereId?siteOf(byId,hereId)?.id:null;
    return all('SELECT id,name,kind,node_id,carried,updated_at FROM play_items ORDER BY kind DESC,name').map(i=>{const at=i.node_id?byId.get(i.node_id):null;
      return {id:i.id,name:i.name,kind:i.kind,carried:!!i.carried,node_id:i.node_id,place:at?.short_name||null,path:at?.path||null,here:!!i.carried||(!!at&&!!hereAnchor&&siteOf(byId,at.id)?.id===hereAnchor)};});
  }
  function travelVehicle(nodes,from,id){
    if(!id)return null;
    const item=itemsView(nodes,from).find(i=>i.id===id&&i.kind==='vehicle');
    if(!item)throw fail('Vehicle not found',404);
    if(!item.here)throw fail('The car is not here: it is at '+(item.place||'?')+'.',409);
    return item;
  }
  function neighborhoodPreview(nodes,from,query){
    const vehicleId=query.get('vehicle_id');
    const car=vehicleId?travelVehicle(nodes,from,vehicleId):
      query.get('vehicle')==='1'&&itemsView(nodes,from).some(i=>i.kind==='vehicle'&&i.here);
    return doorNetwork(nodes,new Map(),positions()).neighborhood(from,{mode:car?'car':'foot'});
  }
  // Only live public visits. An unanswered greeting, a phone call or a
  // bystander in a group is not evidence that Palor has heard him in person.
  function newFacesHere(nodes){
    const heard=new Set(all(`SELECT DISTINCT COALESCE(s.character_id,
        CASE WHEN c.mode!='group' THEN c.character_id END) AS id
      FROM play_conversations c JOIN active_play_lines l ON l.conversation_id=c.id
      LEFT JOIN play_line_speaker s ON s.line_id=l.id
      WHERE c.channel='in_person' AND c.rewound_at IS NULL AND l.speaker='character'`).map(r=>r.id));
    const pos=positions(),venues=new Map(),faces=[];
    for(const [id,location_id] of pos){
      if(!location_id||heard.has(id))continue;
      const reason=pos.why.get(id),node=treeCache.byLocation.get(location_id);
      if(!node||node.archived||node.placed===false||reason?.street_node_id||reason?.hygiene||
        reason?.privacy&&reason.privacy!=='public'||/alszik|alvás|lefekszik|horkol|szundít/iu.test(reason?.activity||''))continue;
      if(!venues.has(node.id))venues.set(node.id,visitLocation(node,treeCache.byId,nodes));
      if(venues.get(node.id))faces.push({id,location_id});
    }
    return faces;
  }
  function checkedRoute(plan,id){
    if(!plan)return null;
    const route=plan(id);
    if(!route.reachable)throw fail('Ehhez a helyhez most nincs járható út.',409);
    return route;
  }
  async function itemAction(id,body){
    const nodes=await tree(),here=currentNode(nodes);
    if(id===null){
      const name=clip(String(body.name||'').trim(),80);if(!name)throw fail('Give it a name.');
      const kind=body.kind==='vehicle'?'vehicle':'item';if(!here)throw fail('Palor is nowhere yet.',409);
      const iid=randomUUID();run('INSERT INTO play_items VALUES(?,?,?,?,?,?,?)',iid,name,kind,kind==='vehicle'?(siteOf(new Map(nodes.map(n=>[n.id,n])),here.id)?.id||here.id):here.id,kind==='item'?1:0,iso(),iso());
      return itemsView(nodes,here.id);
    }
    const item=one('SELECT * FROM play_items WHERE id=?',id);if(!item)throw fail('Not found',404);
    const view=itemsView(nodes,here?.id).find(i=>i.id===id);
    if(body.action==='take'){if(item.kind==='vehicle')throw fail('A vehicle is driven, not carried.');if(!view.here)throw fail('It is not here.',409);run('UPDATE play_items SET carried=1,updated_at=? WHERE id=?',iso(),id);}
    else if(body.action==='drop'){if(!item.carried)throw fail('Palor does not have it.',409);if(!here)throw fail('Palor is nowhere yet.',409);run('UPDATE play_items SET carried=0,node_id=?,updated_at=? WHERE id=?',here.id,iso(),id);}
    else if(body.action==='rename'){const name=clip(String(body.name||'').trim(),80);if(!name)throw fail('Give it a name.');run('UPDATE play_items SET name=?,updated_at=? WHERE id=?',name,iso(),id);}
    else if(body.action==='remove')run('DELETE FROM play_items WHERE id=?',id);
    else throw fail('Choose take, drop, rename or remove.');
    return itemsView(nodes,here?.id);
  }
  // A quiet cue on the card can be explored at Palor's request. Calling
  // attention to it unprompted also respects pauses and earlier agreements.
  function maySignal(id,day){
    return encounters.again(id)?.value!=='one_time'&&
      !one("SELECT 1 FROM play_initiatives WHERE actor_id=? AND world_day=? AND state IN ('declined','stopped','deferred') LIMIT 1",id,day)&&
      !pairPaused(all,id,addDays(day,-1),day)&&!pairIntention(all,id,addDays(day,-3),day)?.limit;
  }
  function availableDiscovery(s,node,pos,k){
    const d=s.discovery;
    if(!d||!node||s.companion||s.node_id!==node.id||node.id!==d.node_id||
      d.day!==k.day||d.slotId!==SLOTS[k.slot_index].id||now().getTime()<d.at||now().getTime()>=d.at+45*60_000||
      openSceneConversation(node,pos))return null;
    return stories.offeredStory(d);
  }
  function openDiscovery(body){
    return transaction(()=>{
      const s=playState(),d=s.discovery,k=clock();
      const selected=d&&d.token===body?.token&&availableDiscovery(s,currentNode(treeCache.nodes),positions(),k);
      if(!selected)throw fail('Ez az útközbeni lehetőség már elmúlt.',409);
      savePlayState({...s,discovery:null});
      return {story:body.dismiss===true?null:stories.startRun(selected,k.day)};
    });
  }
  async function place(nodeId,preview=false){
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n])),node=byId.get(nodeId);if(!node)throw fail('Place not found',404);
    const locationsUnder=id=>descendants(nodes,id).map(x=>byId.get(x)?.location_id).filter(Boolean);
    const pos=positions(),cast=w.meetable();
    // Only people exactly at this place are "here"; people deeper inside (e.g. the
    // changing room of the gym) show as a headcount on that child place.
    const k=clock(),slotId=SLOTS[k.slot_index].id;
    // What happened here today, and what each person present is doing right now:
    // their latest event of this day part, else a plain description of the place role.
    const todayHere=node.location_id?all(`SELECT title,summary,payload_json,${EVENT_CORRECTION} FROM world_events
      WHERE rewound_at IS NULL AND world_day=? AND status IN ('applied','accepted') AND ${PLACE_OBSERVABLE_EVENT} ORDER BY rowid`,k.day)
      .filter(row=>{const e=eventPositions(row);return !e.separate&&(e.adjusted?[...e.positions.values()].includes(node.location_id):JSON.parse(row.payload_json).location_id===node.location_id);})
      .map(e=>({title:e.title,summary:clip(e.summary,240),slot:SLOTS.find(s=>s.id===JSON.parse(e.payload_json).slot)?.label||''})):[];
    const pid=w.palor()?.id;
    // A street encounter belongs to the town node even when it has no location record.
    const meeting=streetMeet(),met=meeting?.node_id===node.id?meeting.character_id:null;
    const sceneLoc=sceneNode(node).location_id||null;
    const here=cast.filter(c=>c.id===met||atScene(pos,c.id,node.id,sceneLoc)).map(c=>({id:c.id,name:c.name,natural_form:naturalForm(c.id),cover_id:cover(c.id),sprites:figures(c.id),sprites_shirtless:shirtless(c.id),sprites_intimate:intimateFigures(c.id),sprites_nude:sprites?.forCharacter(c.id,{outfit:'nude'})||[],sprites_underwear:underwearFigures(c.id),sprites_swimwear:swimwearFigures(c.id),oral_sprites:sprites?.forCharacter(c.id,{outfit:'oral'})||[],room_poses:sprites?.forCharacter(c.id,{outfit:'room_pose'})||[],height_cm:heightOf(c.id),activity:c.id===met?null:shownActivityOf(c.id,sceneLoc),street_walk:pos.why.get(c.id)?.street_walk||null,posture:c.id===met?null:postureOf(c.id,sceneLoc),level:pid?w.levelOf(c.id,pid)??null:null,stage:dialogueStage(),
      mood:moodOf(all("SELECT title,summary FROM world_events WHERE json_type(payload_json,'$.private_life') IS NULL AND rewound_at IS NULL AND world_day=? AND status IN ('applied','accepted') AND EXISTS(SELECT 1 FROM json_each(payload_json,'$.character_ids') WHERE value=?)",k.day,c.id)).key}));
    // Someone without a drawn figure stands in the scene as a photo figure: his best everyday
    // picture of himself (media director, portrait panel), cropped to where he stands.
    const visitSetting=visitSettingAt(node),beachAdult=visitSetting?.naturist&&playSettings().adult;
    const visiting=playState().node_id===node.id;
    const visitingDorm=node.location_id===dormRoom&&visiting;
    for(const p of here){
      if(visiting&&p.posture==='sleep'){
        const chat=all("SELECT * FROM play_conversations WHERE location_id=? AND channel='in_person' AND status='open' AND rewound_at IS NULL ORDER BY rowid DESC",sceneLoc)
          .find(c=>c.mode==='group'?listeningGroup(c,participantsOf(c)).includes(p.id):c.character_id===p.id);
        if(sleepDuringVisit(p.id,sceneLoc,chat)==='just_woke'){
          p.activity='Felébredt.';
          p.posture=null;
          continue;
        }
        p.sleep_outfit='unclothed';
        p.activity=sleepActivity;
        continue;
      }
      if(visitingDorm&&p.id!==met&&!p.posture){
        const routine=routineActivity(p.id,sceneLoc);
        const observation=dormObservation(p.id,routine);
        if(observation&&!isDiscovered(p.id,routine.activity))p.activity=observation;
      }
      if(visiting&&featuredActor(p.id)&&p.id!==met&&!p.posture&&!visitSetting?.naturist){
        const task=routineActivity(p.id,sceneLoc);
        const observed=observedRoutine(p.id,task,sceneLoc);
        if(observed){
          p.routine_outfit=observed.outfit;
          if(observed.pose)p.routine_pose=observed.pose;
          if(observed.prop)p.routine_prop=observed.prop;
          if(observed.outdoor)p.routine_outdoor=true;
          if(task.privacy==='private'&&!isDiscovered(p.id,task.activity))p.activity=observed.visible;
        }
      }
      const pause=pos.details?.get(p.id);
      if(visiting&&p.id!==met&&!p.posture&&pause?.leisure)p.activity=pause.text;
      const ambient=venueOutfit(p.id,node);
      if(ambient)p.venue_outfit=ambient;
      if(visitSetting?.naturist){
        p.sprites_swimwear=swimwearFigures(p.id,true);
        p.beach_outfit=beachOutfit(p.id,p.sprites_swimwear,p.sprites_intimate,beachAdult);
      }else if(!p.sprites.length)p.stand_in=await director.standIn(p.id).catch(()=>null);
    }
    const countIn=id=>{const sub=new Set(locationsUnder(id));return cast.filter(c=>sub.has(pos.get(c.id))).length;};
    // People inside the building but not in this very room (owner, 2026-11-22: the map showed Norbi
    // at home, the entry room was empty because he is in his own room at night). From an entry
    // room the whole building counts. Presentation only: the map badge and this list now agree.
    const parentNode=byId.get(node.parent_id),scopeNode=parentNode&&originChild(nodes,parentNode.id,origins(nodes))?.id===node.id?parentNode:node;
    const inside=(()=>{const names=new Map(descendants(nodes,scopeNode.id).map(x=>byId.get(x)).filter(x=>x?.location_id).map(x=>[x.location_id,x.short_name||x.name]));
      return cast.filter(c=>{const l=pos.get(c.id);return l&&l!==sceneLoc&&names.has(l)&&c.id!==pid&&c.id!==met;}).map(c=>({id:c.id,name:c.name,room:names.get(pos.get(c.id))}));})();
    // A picture with people on it is only a blurred backdrop; empty location shots stay sharp.
    // Among this place's own location shots, one that matches the time of day is preferred.
    const night=k.slot_index>=2;
    // Owner report 2026-11-24 (Pákozdi pihenőhely - mosdó): the card and the arrival showed the
    // place's own picture, then the scene swapped to a generated "nappal" one. The place's own
    // picture now stays; a time-of-day picture replaces it only when it shows the wrong time.
    // A street conversation must never inherit an arbitrary interior below the town.
    const streetScene=!!met||streetStop(node);
    const backdropLocation=streetScene?townStreet(node.street_section?node.parent_id:node.id)?.location_id||null:node.location_id;
    const localLife=placeLife(localProfile(backdropLocation),now());
    const exact=new Set();
    const own=backdropLocation?placeImages(k.slot_index,exact).get(backdropLocation)||null:null;
    // A night rendition uses its source's exact camera, including the calibrated parking bays.
    const ownHash=k.slot_index===3&&own?await backgroundHash(own):null;
    const ownNight=ownHash?await nightUrl(ownHash):null;
    const imageId=ownNight||own===gardonyNudi.backdrop||exact.has(backdropLocation)?own:(own&&!wrongTime(own,night)?own:timedImage(backdropLocation,night)||own)||(streetScene?null:placeImage(locationsUnder(node.id))||imageOfHome(node,byId));
    const imageHash=imageId===own&&ownHash?ownHash:await backgroundHash(imageId);
    const nightImage=ownNight||(k.slot_index===3?await nightUrl(imageId?imageHash:'place-'+backdropLocation):null);
    const imageBusy=imageId?!!one('SELECT 1 FROM depictions WHERE media_id=? LIMIT 1',imageId)&&!one("SELECT 1 FROM media_roles WHERE media_id=? AND role='location'",imageId):false;
    if(visiting&&!streetScene&&!imageBusy&&!visitSetting?.naturist){
      const sceneTime=now();
      const bindings=all(`SELECT j.value AS binding FROM application_settings a,json_each(a.value) j
        JOIN character_sprites s ON s.id=json_extract(j.value,'$.sprite_id')
        AND s.sha256=json_extract(j.value,'$.sha256') AND s.missing=0
        WHERE a.key=?`,'play:scheduled-sprites:'+sceneLoc).map(r=>JSON.parse(r.binding));
      for(const p of here){
        const task=pos.why.get(p.id);
        const selected=scheduledSprite(p,task,sceneLoc,bindings,here,{image:imageId,hash:imageHash});
        if(selected){
          delete p.routine_prop;
          delete p.routine_pose;
          p.scheduled_sprite=selected;
          p.routine_outfit=selected.outfit;
          p.activity=selected.solo||task.activity;
          continue;
        }
        const movement=routineMovement(p,task,{location:sceneLoc,image:imageId,hash:imageHash,
          hour:sceneTime.getHours(),minute:sceneTime.getMinutes(),detail:pos.details?.get(p.id)});
        if(!movement)continue;
        delete p.routine_prop;
        p.routine_pose=movement.pose;
        p.routine_outfit=movement.outfit;
        if(task.privacy==='private'&&!isDiscovered(p.id,task.activity))p.activity=movement.visible;
      }
    }
    // The same chain in other towns (other branch, other staff) and who works at this branch.
    const kind=kindOf(node),branches=chains(nodes).get(node.id)||[];
    const staff=node.location_id?all("SELECT DISTINCT c.id,c.name FROM world_places p JOIN characters c ON c.id=p.character_id WHERE p.location_id=? AND p.role='work'",node.location_id):[];
    const venue=outdoorMeeting(node);
    let trucks=[];
    if(node.location_id){
      const row=one('SELECT value FROM application_settings WHERE key=?','play:truck-parking:'+node.location_id);
      let ids=[];try{ids=JSON.parse(row?.value||'[]');}catch{}
      if(Array.isArray(ids)){
        const unique=[...new Set(ids)].filter(id=>typeof id==='string');
        trucks=unique.map((id,index)=>({id,index,person:here.find(p=>p.id===id)}))
          .filter(item=>item.person).map(({id,index,person})=>({id,name:person.name,art:index%3}));
      }
    }
    const network=doorNetwork(nodes,new Map(),pos);
    const gameTitle=here.length&&node.id===currentNode(nodes)?.id&&playSettings().adult?sideGameTitle(sideGameVenue(node,byId,venueStyle(node))):null;
    const room_life=visiting?roomLife.moment(node):null;
    const initiative=room_life?null:initiatives.visible(node);
    if(visiting){
      const available=here.filter(p=>p.posture!=='sleep'&&p.id!==met&&!p.street_walk&&sceneLoc===node.location_id&&
        !pos.why.get(p.id)?.hygiene&&p.id!==initiative?.actor_id&&p.id!==initiative?.target_id);
      const at=now(),moments=personalDecisions(all,available.map(p=>p.id),node.location_id,at);
      const free=available.filter(p=>leisurePlace(p.id,sceneLoc,pos.why.get(p.id),pos.details?.get(p.id)));
      const projects=projectMoments(all,free.map(p=>p.id),sceneLoc,at);
      const candidates=[];
      for(const p of available){
        const prior=moments.get(p.id),project=projects.get(p.id);
        if(prior?.object&&!imageBusy)p.room_return={object:prior.object,cue:prior.cue,lines:prior.lines};
        // An older object interaction remains playable at its pin. Keep a
        // returning personal subject ahead of an unrelated first greeting.
        const other=prior&&!prior.object?prior:null;
        const moment=other?.stage>1&&!(project?.stage>1)?other:project||other;
        if(!moment)continue;
        const {stage,cue,lines,story}=moment;
        const choices=story&&other?.stage===1?[...lines.slice(0,-1),...other.lines,putAside]:lines;
        p.personal_decision={stage,cue,lines:choices,...(story?{story}:{})};
        if(!initiative){
          candidates.push({id:p.id,profile:cast.find(c=>c.id===p.id)?.profile,moment,reason:pos.why.get(p.id),mood:p.mood});
        }
      }
      if(candidates.length&&!playState().companion){
        const lead=choosePersonalLead(candidates,{day:k.day,slot:slotId,rate:playSettings().invitation_rate});
        if(lead&&maySignal(lead,k.day))here.find(p=>p.id===lead).personal_decision.lead=true;
      }
      if(!imageBusy)for(const p of here)if(p.posture==='sleep'){
        const place=sleepPlacement(p.id,node.location_id,imageId,imageHash);
        if(place)p.sleep_pose=place;
      }
    }
    const journey=playState(),offered=!preview&&availableDiscovery(journey,node,pos,k);
    return {...(offered?{discovery:{token:journey.discovery.token,title:offered.title}}:{}),
      room_project:roomProject(one,node.location_id,now()),
      room_scene:imageBusy?undefined:homeScene(one,node.location_id,imageId,imageHash,now()),
      room_life,initiative,...(localLife?{place_life:localLife}:{}),node:{...node,ambience:venueKind(node,venueStyle(node),kind),place_kind:kind,kind_label:KIND_LABEL[kind],...(visitSetting?.naturist?{dress_code:'naturist_beach'}:{}),...(venue?{meeting_outfit:venue.ambient||'if_shirtless_only'}:{}),...(visitSetting?.visitorIntent?{visitor_intent:visitSetting.visitorIntent}:{}),...(visitSetting?.terrain?{terrain:visitSetting.terrain}:{})},trucks,physical_exits:network.exits(node.id),room_exits:network.markers(node.id,imageId),room_calibration:calibrationRecord(backdropLocation,imageId),activity_poses:imageHash?JSON.parse(one('SELECT value FROM application_settings WHERE key=?','play:activity-poses:'+node.location_id+':'+imageHash)?.value||'null'):null,image_sha256:imageHash,night_image:nightImage,town:townOf(byId,node.id)?.short_name||null,branches,staff,image_id:imageId,image_busy:imageBusy,people:here,...(gameTitle?{side_game_title:gameTitle}:{}),inside,today:todayHere,level_labels:LEVELS,children:childrenOf(node.id).map(n=>({...n,place_kind:kindOf(n),people_count:countIn(n.id)})),parent:byId.get(node.parent_id)||null,solo_activities:node.id===currentNode(nodes)?.id?soloOffers(node,byId,k):[]};
  }
  // A location shot of this place that matches the time of day (night: evening and night).
  const timeText=mediaId=>one(`SELECT COALESCE((SELECT json_extract(s.raw_json,'$.description.hu') FROM world_review_sources s WHERE s.media_id=m.id ORDER BY s.rowid DESC LIMIT 1),'')||' '||m.relative_path d FROM media m WHERE m.id=?`,mediaId)?.d||'';
  // A night shot by day (or a day shot at night); a picture with no time marks fits any time.
  function wrongTime(mediaId,night){const d=timeText(mediaId);return (night?DAY:NIGHT).test(d)&&!(night?NIGHT:DAY).test(d);}
  function timedImage(locationId,night){
    return locationId?all(`SELECT m.id,COALESCE((SELECT json_extract(s.raw_json,'$.description.hu') FROM world_review_sources s WHERE s.media_id=m.id ORDER BY s.rowid DESC LIMIT 1),'')||' '||m.relative_path d
        FROM locations l JOIN media_tags t ON t.tag_id=l.tag_id JOIN active_media m ON m.id=t.media_id AND m.kind='image' JOIN media_roles r ON r.media_id=m.id AND r.role='location'
        WHERE l.id=? AND ${BACKDROP_OK} LIMIT 40`,locationId).find(x=>x.d&&(night?NIGHT:DAY).test(x.d))?.id||null:null;
  }
  // What a character is doing right now at a place: his latest event of this day part,
  // else a plain description of what the place is to him.
  function currentEvent(cid,locationId,k,slotId){
    // A split scene can contain private details from the other end of a call.
    // Keep the narrative in history without quoting it as observable activity.
    return all(`SELECT title,summary,payload_json,${EVENT_CORRECTION} FROM world_events WHERE rewound_at IS NULL AND world_day=?
      AND ${POSITION_EVENT} AND ${PLACE_OBSERVABLE_EVENT} AND json_extract(payload_json,'$.slot')=?
      AND EXISTS(SELECT 1 FROM json_each(payload_json,'$.character_ids') WHERE value=?) ORDER BY rowid DESC`,k.day,slotId,cid)
      .find(row=>{const e=eventPositions(row);return !e.separate&&!!locationId&&e.positions.get(cid)===locationId;});
  }
  function streetActivity(cid,locationId){
    const node=treeCache.byLocation?.get(locationId);
    if(locationId&&(!node||!isPassage(node)&&!streetStop(node)))return null;
    const pos=positions(),r=pos.why.get(cid);
    return (locationId||null)===pos.get(cid)&&['routine_travel','intent_transit','street_walk','scene'].includes(r?.kind)?r.activity:null;
  }
  function activityOf(cid,locationId,visibleCast){
    if(visibleCast?.find(p=>p.id===cid)?.routineOutfit==='just_woke')return 'Felébredt.';
    if(postureOf(cid,locationId)==='sleep')return sleepActivity;
    const pos=positions(),pause=pos.details?.get(cid);
    if(pause?.leisure&&pos.get(cid)===locationId)return pause.text;
    const walk=streetActivity(cid,locationId);if(walk)return walk;
    const k=clock(),slotId=SLOTS[k.slot_index].id;
    if(temporaryVisitor(cid,locationId))return 'Csak átmenetileg van itt.';
    const e=currentEvent(cid,locationId,k,slotId);
    if(e)return clip(e.summary||e.title,220);
    const moment=publicMoment(cid,locationId);
    if(moment)return moment.kind==='work'?(routineActivity(cid,locationId)?.activity||ROLE_TEXT.work)+' '+moment.text:moment.text;
    const ra=routineActivity(cid,locationId);if(ra)return ra.activity;
    const role=locationId?one('SELECT role FROM world_places WHERE character_id=? AND location_id=? LIMIT 1',cid,locationId)?.role:null;
    return ROLE_TEXT[role]||ROLE_TEXT.other;
  }
  // The same, as the player reads it on the screen (owner, 2026-11-21): today's event when there
  // is one, else a line from the place link's note and his weekly routine. Screen only: prompts
  // keep activityOf, so creator-level routine text never enters a character's prompt.
  // Owner report 2026-11-30 (Pákozdi, péntek 22:04, "Pákozdi meztelenül alszik"): his routine
  // said "Lefekvéshez készül és elalszik." but it is private, so the screen only had "Otthon van,
  // éjszaka." and the bed pose never matched. Only the posture word reaches the client, never the
  // private text: someone in the same room can see that he is asleep, not what his routine says.
  function postureOf(cid,locationId){
    return asleepAt(positions(),cid,locationId)?'sleep':null;
  }
  function publicMoment(cid,locationId){
    const map=positions(),m=map.details?.get(cid),r=map.why.get(cid);
    return m&&!m.personal&&(!r?.privacy||r.privacy==='public')&&map.get(cid)===locationId?m:null;
  }
  function shownActivityOf(cid,locationId){
    const walk=streetActivity(cid,locationId);if(walk)return walk;
    const k=clock(),slotId=SLOTS[k.slot_index].id;
    if(temporaryVisitor(cid,locationId))return 'Éppen erre járt.';
    const e=currentEvent(cid,locationId,k,slotId);
    if(e)return clip(e.summary||e.title,220);
    // Here because of a meeting with Palor: say so, not "Éppen itt van."
    {const ap=locationId&&one("SELECT a.id,(SELECT source FROM play_appointment_sources WHERE appointment_id=a.id) source FROM play_appointments a WHERE a.character_id=? AND a.world_day=? AND a.slot=? AND a.status='accepted' AND a.location_id=? LIMIT 1",cid,k.day,slotId,locationId);
      if(ap)return ap.source==='encounter'?'Útközben összefutott Palorral, és vele jött ide.':ap.source==='ride'?'Palort fuvarozta ide.':ap.source==='summon'?'Palor telefonon hívta ide, rá vár.':ap.source==='together'?'Palorral együtt jött át ide.':'Palorral beszélt meg itt találkozót, rá vár.';}
    const moment=publicMoment(cid,locationId);
    if(moment&&moment.kind!=='work')return moment.text;
    const link=locationId?one("SELECT wp.role,wp.note,l.name place FROM world_places wp JOIN locations l ON l.id=wp.location_id WHERE wp.character_id=? AND wp.location_id=? ORDER BY CASE wp.role WHEN 'work' THEN 0 WHEN 'routine' THEN 1 WHEN 'home' THEN 2 ELSE 3 END LIMIT 1",cid,locationId):null;
    {const ra=routineActivity(cid,locationId);if(ra&&(ra.privacy==='public'||isDiscovered(cid,ra.activity)))return ra.activity;}
    let routine='';try{routine=JSON.parse(one('SELECT value FROM application_settings WHERE key=?','ghost:character:'+cid)?.value||'{}').values?.weekly_routine?.value||'';}catch{}
    return describeActivity({role:link?.role||'other',slotIndex:k.slot_index,note:link?.note||'',routine:String(routine),place:link?.place||''});
  }
  function temporaryVisitor(cid,locationId){
    const visit=positions().why.get(cid);
    return visit?.location_id===locationId&&['occasional_visit','passerby'].includes(visit.kind);
  }
  // The spectator sees the current activity even away from Palor. This read
  // never calls discover(), starts a conversation or advances the game clock.
  const observation=createObservation({fail,read:async cid=>{
    await tree();
    const cast=w.meetable(),person=cast.find(c=>c.id===cid);
    if(!person||cid===w.palor()?.id)return null;
    const at=now(),k=clockAt(at),pos=positions(),reason=pos.why.get(cid),loc=pos.get(cid)||null;
    const place=treeCache.byLocation.get(loc)?.path||streetPath(reason)||
      (loc&&one('SELECT name FROM locations WHERE id=?',loc)?.name)||reason?.proposed_place||null;
    const who=c=>({id:c.id,name:c.name});
    const base={at,time:k.time,slot:k.slot,place,location_id:loc,people:[who(person)]};
    const chat=all("SELECT id,mode,channel,character_id,participants_json,memo_json,location_id FROM play_conversations WHERE status='open' AND rewound_at IS NULL ORDER BY rowid DESC")
      .find(c=>(c.mode==='group'?listeningGroup(c,participantsOf(c)).includes(cid):c.character_id===cid)&&
        (c.channel==='phone'||c.location_id===loc&&isHere(cid,currentNode(treeCache.nodes))));
    if(chat){
      const memo=groupMemoOf(chat);
      return {...base,source:chat.channel==='phone'?'phone':'chat',unavailable:true,action:chat.channel==='phone'?'Telefonon beszél Palorral.':
        memo.scene||memo.scene_label||'Palorral beszélget.'};
    }
    if(reason?.kind==='event'&&loc){
      const row=all(`SELECT id,title,summary,payload_json,${EVENT_CORRECTION} FROM world_events
        WHERE rewound_at IS NULL AND world_day=? AND ${POSITION_EVENT} AND json_extract(payload_json,'$.slot')=?
        AND EXISTS(SELECT 1 FROM json_each(payload_json,'$.character_ids') WHERE value=?) ORDER BY rowid DESC`,k.day,SLOTS[k.slot_index].id,cid)
        .find(e=>eventPositions(e).positions.get(cid)===loc);
      if(row){
        const event=eventPositions(row),payload=JSON.parse(row.payload_json);
        const others=[...event.positions.keys()].filter(id=>id!==cid);
        const present=others.map(id=>cast.find(c=>c.id===id&&pos.get(id)===loc));
        if(!event.separate&&present.every(Boolean)){
          return {...base,source:'event',eventId:row.id,people:[...base.people,...present.map(who)],
            action:row.summary||row.title,privateFrame:!!(payload.intimate||payload.intimate_scene)};
        }
        return {...base,source:'event',action:'A mai programja miatt van itt. Az esemény részletei innen nem láthatók.',unavailable:true};
      }
    }
    const detail=pos.details?.get(cid);
    if(detail){
      const task=detail.kind==='work'&&reason.privacy==='public'&&reason.activity;
      return {...base,source:'rhythm',action:task?task+' '+detail.text:detail.text,detail};
    }
    if(reason?.kind==='routine_travel'||reason?.kind==='intent_transit'&&reason.street_walk){
      return {...base,source:reason.street_node_id?'street':'schedule',action:reason.activity,detail:travelTimes(reason)};
    }
    if(reason?.kind==='street_walk'){
      const other=cast.find(c=>c.id===reason.street_walk?.partner_id&&pos.why.get(c.id)?.street_walk?.partner_id===cid);
      return {...base,source:'street',action:reason.activity,people:other?[who(person),who(other)]:base.people};
    }
    if(reason?.activity)return {...base,source:'schedule',action:reason.activity,privateFrame:reason.privacy==='secret'||reason.hygiene};
    if(!loc)return {...base,source:'unknown',unavailable:true,action:reason?.kind==='on_the_way'?'Úton van Palorhoz.':'Most nem ismert, hol van és mivel foglalkozik.'};
    if(reason?.kind==='appointment')return {...base,source:'appointment',action:'A megbeszélt találkozó helyén várakozik.'};
    // The fallback can also be used in a picture order. Never fall through
    // to the screen-only weekly profile or the creator's place notes here.
    return {...base,source:'place',action:ROLE_TEXT[reasonKey(reason)]||ROLE_TEXT.other};
  }});
  // Travel remembers where Palor came from (Back) and the last few places (quick return).
  // ---- relationship depth ---------------------------------------------------------------
  db.exec('CREATE TABLE IF NOT EXISTS play_appointments(id TEXT PRIMARY KEY,character_id TEXT NOT NULL,location_id TEXT NOT NULL,world_day TEXT NOT NULL,slot TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL)');
  // Invitations from characters (appointment status 'invited', 2026-11-12): which phone message
  // carried each one. A separate table, so positional inserts into play_appointments stay valid.
  db.exec('CREATE TABLE IF NOT EXISTS play_invitations(appointment_id TEXT PRIMARY KEY,message_id TEXT NOT NULL,created_at TEXT NOT NULL)');
  // Why an accepted appointment exists when it was not a date (owner, 2026-11-22: Feri "waited for Palor"
  // in Norbi's house although Palor met him on the road): 'encounter' = met on the way and came along,
  // 'ride' = drove Palor. No row = a real arrangement. A separate table, like the invitations.
  db.exec('CREATE TABLE IF NOT EXISTS play_appointment_sources(appointment_id TEXT PRIMARY KEY,source TEXT NOT NULL,created_at TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS play_invitation_answers(appointment_id TEXT PRIMARY KEY,answered_at TEXT NOT NULL)');
  const appointmentRules=createAppointments({one,all,run,schedules});
  const surroundings=createSceneSurroundings({schedules,appointmentRules,placesOf:w.placesOf,now,positions,
    scheduleWork,tree:()=>treeCache,exits:node=>doorNetwork(treeCache.nodes).exits(node.id)});
  function presenceFor({people,pid,here,conv,memo,history,k,channel='in_person',group=false,guest=false,
    useOpenAI=false,active,after,blocked,initiative,pace,scene,text,react,focusId}){
    const ids=people.map(c=>c.id),locationId=here?.location_id;
    const eligible=!guest&&!useOpenAI&&channel==='in_person'&&people.every(c=>adultCastMember(c.id,c.profile,k.day));
    const recent=[...history,...(text?[{speaker:'palor',text}]:[])].slice(-4);
    let positionMap,lifeAt;
    const scoresById=new Map();
    const scores=id=>{
      if(!scoresById.has(id))scoresById.set(id,w.experiences.state(id,pid).scores);
      return scoresById.get(id);
    };
    const plan=planPresence({people,playerId:pid,locationId,memo,turn:history.length,scene,group,text,eligible,
      control:controlView(conv,ids,memo),focusId,initiative,pace,after,react,active:eligible&&active,
      blocked:blocked||channel!=='in_person'||guest||isIntimacyStop(text),
      read:(actor,turn,ending)=>{
        const cid=actor.id;
        positionMap??=positions();
        lifeAt??=lifeState.snapshot(now());
        const env=surroundings({cid,locationId,audience:[...ids,pid],turn,recent,channel,positionMap});
        const memory=encounterMemory(all,{playerId:pid,partnerId:cid,day:k.day,locationId,
          conversationId:conv?.id,groupIds:group?ids:[],guest,channel,turn,after:ending});
        return {env,memory,life:lifeAt(actor),scores:scores(cid)};
      }});
    return {...plan,scores};
  }
  const dialogueMeetings=installDialogueMeetings({db,one,all,run,now,fail,appointments:appointmentRules,
    tree:()=>treeCache,here:c=>treeCache.byLocation?.get(c.location_id)||currentNode(treeCache.nodes),
    eta:(from,to)=>{
      if(!from)return null;
      if(from===to)return 0;
      const route=doorNetwork(treeCache.nodes).neighborhood(from)(to);
      if(!route.reachable)return null;
      return route.cross_town?travelMinutes(treeCache.byId,from,route.target_id,{mode:'car'}):route.minutes;
    },
    allowed:(cid,node)=>{
      const person=w.meetable().find(p=>p.id===cid);
      return !!person&&schedules.locationAllowed(cid,node.location_id)&&
        (!wardrobeOnly({...person,race:raceOf(cid)})||inWardrobe(node.location_id));
    }});
  const wagerDates=createWagerDates({one,run,clock,iso,fail,appointments:appointmentRules,allowed:(cid,node)=>{
    const c=w.meetable().find(person=>person.id===cid);
    return c&&!(node.id&&(isPassage(node)||isRegion(node)))&&schedules.locationAllowed(cid,node.location_id)&&(!wardrobeOnly({...c,race:raceOf(cid)})||inWardrobe(node.location_id));
  }});
  w.invitationAvailable=(cid,day,slot,locationId)=>appointmentRules.available(cid,day,slot,locationId);
  const agreements=createAgreements({db,one,all,run});
  w.agreements=agreements;
  const encounters=installEncounters({one,all,w,clock,agreements,appointmentRules});
  function initiativeContext(expected){
    const node=currentNode(treeCache.nodes);
    if(!node?.location_id||expected&&expected.id!==node.id||playState().companion||node.archived||node.placed===false)return null;
    const style=venueStyle(node),kind=kindOf(node);
    const shared=style||isTrialShore(node)||['public','nature','leisure','shop'].includes(kind);
    const k=clock(),ids=new Set(presentAt(node)),pos=positions(),people=new Map(),homes=w.privateVisitRules();
    const venue=venueKind(node,style,kind);
    for(const a of w.meetable())if(ids.has(a.id)&&pos.get(a.id)===node.location_id&&postureOf(a.id,node.location_id)!=='sleep'){
      const reason=pos.why.get(a.id);
      const seated=visiblePosture({id:a.id,activity:shownActivityOf(a.id,node.location_id)},null)?.state==='seated';
      const detail=pos.details?.get(a.id);
      // Only a linked residence or its actual rooms count as his home.
      // Never infer ownership from a name, pose, or a private appointment.
      const residence=!shared&&['home','room','place'].includes(kind)&&homes.homeFor(a.id,node.location_id);
      const freeTime=reason?.kind==='place'||reason?.flexible||reason?.timed||reason?.privacy==='public'&&seated;
      const verified=residence&&freeTime?'home':shared&&reason?.privacy==='public'?'out':null;
      const leisure=leisurePlace(a.id,node.location_id,reason,detail,verified);
      const visitor=shared&&['occasional_visit','passerby'].includes(reason?.kind)&&(!reason.privacy||reason.privacy==='public');
      const privateLeisure=leisure==='home',publicLeisure=!!visitor||!!leisure&&!privateLeisure&&reason.privacy==='public';
      if(!shared&&!privateLeisure&&!publicLeisure&&!(seated&&reason?.privacy==='public'))continue;
      const localEpisode=venueEpisode(node,[a.id]);
      people.set(a.id,{...a,reason,seated,privateLeisure,publicLeisure,
        leisureBlocked:!leisure&&!!(residence&&reason?.privacy!=='public'||projectPlace(a.id,node.location_id)),resting:detail?.kind==='rest',
        returning:localEpisode?.hasReturn(),keyReturn:style==='sauna_corridor'&&ids.size>1&&localEpisode?.keyReturn()});
    }
    return {day:k.day,index:k.slot_index,slot:SLOTS[k.slot_index].id,iso:iso(),pid:w.palor()?.id,
      sceneBusy:!!openSceneConversation(node,pos)||!!one("SELECT 1 FROM play_conversations WHERE status='open' AND channel='phone' AND rewound_at IS NULL LIMIT 1"),
      location:node.location_id,people,venue,occupants:ids.size,rate:playSettings().invitation_rate,shore:isTrialShore(node),seeking:style==='reeds',
      walk:style==='shore'||style==='forest_parking'||kind==='nature'};
  }
  const initiatives=installInitiatives({db,one,all,run,transaction,fail,w,context:initiativeContext,again:cid=>encounters.again(cid),
    priorProposal:(...args)=>closeness.priorProposal(...args),rules:appointmentRules,answerInvitation});
  const roomLife=installRoomLife({one,all,run,transaction,w,now,clock,read:playState,save:savePlayState,
    where:()=>w.playerLocation(),room:n=>socialRoom(n,kindOf(n)),positions,
    asleep:(id,loc)=>postureOf(id,loc)==='sleep',rate:()=>playSettings().invitation_rate,fail});
  function resolveArrival(trigger){
    roomLife.step();
    w.resolveIntentVisits?.(now());
    initiatives.resolve(trigger,{offer:!roomLife.moment(currentNode(treeCache.nodes))});
  }
  function agreementOpportunity(cid,conv){
    if(conv&&(conv.mode==='group'||conv.rewound_at||one('SELECT 1 FROM play_guests WHERE conversation_id=? LIMIT 1',conv.id)))return false;
    if(conv?.mode==='intimate')return one(`SELECT m.beat FROM active_play_lines l JOIN play_line_meta m ON m.line_id=l.id
      WHERE l.conversation_id=? AND m.beat IN ('undress','sex','after') ORDER BY l.rowid DESC LIMIT 1`,conv.id)?.beat==='after';
    return !!one(`SELECT 1 FROM play_conversations c JOIN active_play_lines l ON l.conversation_id=c.id
      JOIN play_line_meta m ON m.line_id=l.id WHERE c.character_id=? AND c.channel='in_person' AND c.mode<>'group'
      AND c.rewound_at IS NULL AND m.beat IN ('sex','after')
      AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id) LIMIT 1`,cid);
  }
  // Summoned by phone (owner, 2026-11-23): when he gets there (game time) and which phone talk
  // asked him, so he remembers it on arrival. Until arrive_at he is on the way, on no map.
  db.exec('CREATE TABLE IF NOT EXISTS play_summon_arrivals(appointment_id TEXT PRIMARY KEY,conversation_id TEXT,arrive_at TEXT NOT NULL,created_at TEXT NOT NULL)');
  // Talk history (2026-11-15): shared read model with the MCP catalogue (app/talk-history.mjs).
  const talkHistory=createTalkHistory({one,all});
  const sharedEncounters=createSharedEncounters({one,all});
  const sharedHistoryOf=talkHistory.sharedHistoryOf;
  // Talks he took part in (his own and group scenes; not ones he was only mentioned in), newest
  // first, rewound ones left out, with the parsed summary.
  const pastTalks=(cid,limit=200)=>talkHistory.talkRows(cid,{limit:limit+20}).filter(r=>r.character_id===cid||(r.participants_json||'').includes(cid)).slice(0,limit)
    .map(r=>{let s={};try{s=JSON.parse(r.summary_json||'{}')||{};}catch{}return {...r,summary:s};});
  const wrapStatus=fn=>{try{return fn();}catch(e){throw e.status?fail(e.message,e.status):e;}};
  // Everything that Palor and one character share: level history both ways, their talks, what he
  // remembers of Palor, and who else he is close to.
  function relationshipDetail(cid){
    const pid=w.palor()?.id;if(!pid||!one('SELECT 1 FROM characters WHERE id=?',cid))throw fail('Character not found',404);
    const names=new Map(all('SELECT id,name FROM characters').map(c=>[c.id,c.name]));
    const encounters=sharedEncounters(cid),at=clock();
    return {
      encounters,
      history:all('SELECT source_id,level,previous_level,reason,actor,created_at FROM world_level_revisions WHERE (source_id=? AND target_id=?) OR (source_id=? AND target_id=?) ORDER BY created_at DESC LIMIT 30',cid,pid,pid,cid).map(r=>({...r,direction:r.source_id===pid?'palor':'them',label:LEVELS[r.level]})),
      talks:encounters.recent,
      memories:all("SELECT m.text,m.created_at FROM character_memories m WHERE m.character_id=? AND m.status='approved' AND (m.text LIKE '%Palor%' OR m.reason IN (SELECT 'Világmotor esemény '||e.id FROM world_events e WHERE json_extract(e.payload_json,'$.with_palor')=1)) ORDER BY m.rowid DESC LIMIT 12",cid).map(r=>r.text),
      friends:all('SELECT target_id,level FROM world_relationship_levels WHERE source_id=? AND target_id<>? ORDER BY level DESC LIMIT 4',cid,pid).filter(r=>r.level>=2).map(r=>({name:names.get(r.target_id)||'?',label:LEVELS[r.level]})),
      clock:at,
      ...appointmentRules.calendar(cid,at),
      // Promises and plans between them (newest first).
      threads:w.threadsOf(cid),
      dimensions:{...w.experiences.state(cid,pid),labels:DIMENSIONS},
      reverse_dimensions:w.experiences.state(pid,cid)
    };
  }
  function knownCharacter(cid){
    const person=relationships().people.find(p=>p.id===cid);if(!person)throw fail('Character not found',404);
    const detail=relationshipDetail(cid);
    // Only shared conversation facts/plans. Creator notes, his private memories,
    // friends and level-change reasons never enter this participant response.
    return {person,labels:LEVELS,talks:detail.talks,threads:detail.threads.filter(x=>x.status==='open'),appointments:detail.appointments.filter(x=>x.upcoming)};
  }
  // Palor invites someone to meet at a place in a day part. He accepts if he likes Palor
  // at least a little and is free; then he will be there at that time.
  async function invite(body){
    const c=w.meetable().find(x=>x.id===body.character_id);if(!c)throw fail('Only characters with a Szellemprofil can talk in Play mode for now.',409);
    const nodes=await tree(),node=nodes.find(n=>n.id===body.node_id);if(!node?.location_id)throw fail('Place not found',404);
    if(!schedules.locationAllowed(c.id,node.location_id))throw fail('Ez a szereplő csak a kijelölt helyszínein jelenhet meg.',409);
    const idx=Number(body.slot_index);if(!Number.isInteger(idx)||idx<0||idx>=SLOTS.length)throw fail('Choose a time of day.');
    return transaction(()=>{
      const k=clock(),slot=SLOTS[idx],day=idx<k.slot_index?addDays(k.day,1):k.day;
      const level=w.levelOf(c.id,w.palor()?.id)??0;
      const caged=wardrobeOnly({...c,race:raceOf(c.id)})&&!inWardrobe(node.location_id);
      const pending=appointmentRules.pending(c.id,k.day,k.slot_index);
      // Owner 2026-12-10: "ne legyenek foglaltak" – work, routines and other dates never turn Palor down.
      const busy=false;
      const view=(status,date,part,reason=null,id=null)=>({status,day:date,slot:part.label,place:node.short_name,reason,id});
      const save=(date,part,status)=>{const id=randomUUID();run('INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,?,?)',id,c.id,node.location_id,date,part.id,status,iso());return id;};
      // Asked again for the same time: still one date with him, moved to the newly named place.
      const same=!caged&&level>=0?appointmentRules.booking(c.id,day,slot.id):null;
      if(same){if(same.location_id!==node.location_id)run('UPDATE play_appointments SET location_id=? WHERE id=?',node.location_id,same.id);return view('accepted',day,slot,null,same.id);}
      // Owner 2026-12-10: a man Palor does not know yet (level 0) can be reached and invited too;
      // only a tense or hostile one (below 0) says no for that reason.
      if(!caged&&level>=0){
        if(!busy){const id=save(day,slot,'accepted');run('INSERT INTO play_dates(appointment_id,created_at) VALUES(?,?)',id,iso());return view('accepted',day,slot,null,id);}
        if(pending?.source==='counteroffer'&&pending.location_id===node.location_id)return view('counteroffer',pending.world_day,SLOTS.find(s=>s.id===pending.slot),null,pending.id);
        const next=!pending&&appointmentRules.alternative(c.id,day,idx,node.location_id);
        if(next){const id=save(next.day,next.slot,'invited');run('INSERT INTO play_appointment_sources VALUES(?,?,?)',id,'counteroffer',iso());return view('counteroffer',next.day,next.slot,null,id);}
      }
      const id=save(day,slot,'declined');
      return view('declined',day,slot,caged?'wardrobe':level<0?'not_close':'busy',id);
    });
  }
  // Palor asks someone on the phone to come to a place now (owner, 2026-11-23). The same rules as
  // an invitation decide; his phone reply says yes or no accordingly (one AI call, the ordinary
  // phone reply). On yes he is on the way and stands there SUMMON_MINUTES of game time later,
  // remembering the call.
  const SUMMON_MINUTES=10;
  async function summon(body){
    checkIds(body,['conversation_id','character_id','node_id']);
    const conv=body.conversation_id?one('SELECT * FROM play_conversations WHERE id=?',body.conversation_id):null;
    if(body.conversation_id&&!conv)throw fail('Conversation not found',404);
    if(conv&&(conv.channel!=='phone'||conv.status!=='open'))throw fail('This is not an open phone conversation.',409);
    const cid=conv?.character_id||body.character_id;
    const c=w.meetable().find(x=>x.id===cid);if(!c)throw fail('Only characters with a Szellemprofil can talk in Play mode for now.',409);
    const nodes=await tree(),node=nodes.find(n=>n.id===body.node_id);if(!node?.location_id)throw fail('Place not found',404);
    if(!schedules.locationAllowed(cid,node.location_id))throw fail('Ez a szereplő csak a kijelölt helyszínein jelenhet meg.',409);
    let text=typeof body.text==='string'?body.text.trim():'';if(text.length>2000)throw fail('Write what Palor says (at most 2000 characters).');
    const placeName=node.short_name||node.name;
    if(!text)text=`Gyere el ide: ${placeName}! Itt várlak.`;
    const keys=[...new Set([conv?.id,cid].filter(Boolean))];
    if(keys.some(k=>inFlight.has(k)))throw fail('He is still answering. Wait a moment.',409);
    for(const k of keys)inFlight.add(k);
    try{
      const decide=()=>{const at=new Date(now().getTime()+SUMMON_MINUTES*60_000),day=worldDayAt(at),slot=SLOTS[slotIndexAt(at)].id;
        const level=w.levelOf(cid,w.palor()?.id)??0,busy=false;// never busy for Palor (owner 2026-12-10)
        const caged=wardrobeOnly({...c,race:raceOf(cid)})&&!inWardrobe(node.location_id);
        return {at,day,slot,reason:caged?'wardrobe':busy?'busy':level<0?'not_close':null};};
      const first=decide();
      const note=first.reason?`KÉRÉS: Palor most arra kér, hogy menj el ide: ${node.path||placeName}. Most nem tudsz elmenni (${first.reason==='busy'?'erre az időre már másnak ígérted magad':first.reason==='wardrobe'?'nem hagyhatod el a szekrény világát':'még nem állsz vele elég közel ahhoz, hogy csak úgy odarohanj hozzá'}). Mondj nemet a saját módodon.`
        :`KÉRÉS: Palor most arra kér, hogy menj el ide: ${node.path||placeName}. Igent mondasz: elindulsz, körülbelül ${SUMMON_MINUTES} perc múlva ott leszel. A válaszodban mondd is ezt a saját módodon, és ne találj ki más helyet vagy időpontot.`;
      const view=await talkOnce(conv?{conversation_id:conv.id,text}:{character_id:cid,channel:'phone',text},null,{summonNote:note});
      // Decided again after the reply (talking took game time): the arrival counts from now.
      const d=decide();
      if(d.reason)return {...view,summon:{status:'declined',reason:d.reason,place:placeName}};
      const aid=randomUUID(),t=iso();
      transaction(()=>{
        run("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)",aid,cid,node.location_id,d.day,d.slot,t);
        run('INSERT INTO play_appointment_sources VALUES(?,?,?)',aid,'summon',t);
        run('INSERT INTO play_summon_arrivals VALUES(?,?,?,?)',aid,view.id||conv?.id||null,d.at.toISOString(),t);
      });
      w.remember(cid,`Palor telefonon megkért, hogy menjek el ide: ${placeName}. Megígértem, hogy kb. ${SUMMON_MINUTES} perc múlva ott leszek.`,null,{reason:'Telefonos idehívás '+aid,importance:4});
      return {...view,summon:{status:'accepted',place:placeName,minutes:SUMMON_MINUTES,arrive_at:d.at.toISOString()}};
    }finally{for(const k of keys)inFlight.delete(k);}
  }
  // Face to face, Palor asks him to go somewhere together now (owner, 2026-11-23). He agrees if he
  // likes Palor at least a little (and a wardrobe being stays in the wardrobe); his reply says so
  // (the ordinary reply, one AI call). On yes the offer is kept for Palor's next trip to exactly
  // that place: the client plays the transition, travels, and the same talk goes on there.
  async function goTogether(body){
    checkIds(body,['conversation_id','character_id','node_id']);
    // The first line of a talk may already be the suggestion ("Menjünk a @Rejtekhelyre!"): then the
    // open face-to-face talk with him is continued, or a new one starts.
    const conv=body.conversation_id?one('SELECT * FROM play_conversations WHERE id=?',body.conversation_id):body.character_id?one("SELECT * FROM play_conversations WHERE character_id=? AND channel='in_person' AND status='open' AND rewound_at IS NULL AND mode<>'group' ORDER BY rowid DESC LIMIT 1",body.character_id):null;
    if(body.conversation_id&&!conv)throw fail('Conversation not found',404);
    if(conv&&(conv.status!=='open'||conv.channel!=='in_person'||conv.rewound_at))throw fail('This is not an open face-to-face conversation.',409);
    const group=conv?.mode==='group',selected=body.character_ids;
    if(group&&(!Array.isArray(selected)||!selected.length||selected.length>4||selected.some(id=>typeof id!=='string'||!id)||new Set(selected).size!==selected.length))throw fail('Válassz ki legalább egy társat az induláshoz.');
    if(!group&&selected!==undefined)throw fail('A résztvevők kiválasztása csak társaságban érhető el.');
    const cid=group?selected[0]:conv?.character_id||body.character_id,c=w.meetable().find(x=>x.id===cid);if(!c)throw fail('Only characters with a Szellemprofil can talk in Play mode for now.',409);
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n])),node=byId.get(body.node_id);if(!node)throw fail('Place not found',404);
    const here=currentNode(nodes);if(!isHere(cid,here))throw fail('He is not here right now.',409);
    // Validate the same physical stop as travel before requesting a reply.
    // Keep the original selection for matching the accepted trip below.
    const from=here?.id||null;
    const requested=body.neighborhood===true?checkedRoute(doorNetwork(nodes,new Map(),positions()).neighborhood(from),node.id):null;
    const via=isPassage(node)?townOf(byId,node.id)?.id||node.id:node.id;
    const target=requested?.target_id??arrivalOf(nodes,byId,from,via,origins(nodes));
    if(!byId.get(target)?.location_id)throw fail('Choose a place, not a whole town.',409);
    if(!group&&!schedules.locationAllowed(cid,byId.get(target).location_id))throw fail('Ez a szereplő csak a kijelölt helyszínein jelenhet meg.',409);
    if(target===here?.id)throw fail('You are already there.',409);
    let text=typeof body.text==='string'?body.text.trim():'';if(text.length>2000)throw fail('Write what Palor says (at most 2000 characters).');
    const placeName=node.short_name||node.name;
    if(group){
      const active=listeningGroup(conv,participantsOf(conv)),destination=byId.get(target).location_id;
      const invitees=selected.map(id=>{
        const person=w.meetable().find(x=>x.id===id);
        if(!person||!active.includes(id)||!isHere(id,here))throw fail('Csak a társaság jelen lévő tagjait hívhatod el.',409);
        const level=w.levelOf(id,w.palor()?.id)??0;
        const blocked=!schedules.locationAllowed(id,destination)||wardrobeOnly({...person,race:raceOf(id)})&&!inWardrobe(destination)
          ||level<1&&!(level===0&&sharedSightings(id,here.location_id));
        return {id,name:person.name,blocked};
      });
      if(!text)text=invitees.map(person=>person.name).join(', ')+', menjünk át együtt ide: '+placeName+'?';
      const invitation={invitees,prompt:'KÖZÖS INDULÁS. Palor úti célja: '+(node.path||placeName)+'. Csak a meghívottak válaszoljanak, mindegyikük pontosan egyszer, saját szavaival. Akár négy sor is lehet. Minden replies sorban legyen "move_together":"accepted" vagy "declined". Csak egyértelmű igen esetén accepted. Mindenki külön dönt, az indulás még nem történt meg. Meghívottak: '+invitees.map(x=>x.name+(x.blocked?' (most helyben marad, declined)':' (szabadon dönt)')).join(', ')+'.'};
      const view=await groupTalk({conversation_id:conv.id,text},{invitation});
      const answers=invitation.answers||[],going=answers.filter(x=>x.status==='accepted').map(x=>x.id);
      if(going.length&&currentNode(nodes)?.id!==from)throw fail('Palor közben máshová ment.',409);
      savePlayState({...playState(),companion:going.length?{character_id:going[0],character_ids:going,conversation_id:view.id,node_id:body.node_id,
        from_node_id:from,target_id:target,day:clock().day,last_line:view.lines.at(-1)?.id}:null});
      return {...view,together:{status:going.length?'accepted':'declined',place:placeName,node_id:body.node_id,answers,character_ids:going,
        ...(going.length?{departure_line:view.lines.at(-1).id}:{})}};
    }
    if(!text)text=`Gyere, menjünk át ide: ${placeName}!`;
    const level=w.levelOf(cid,w.palor()?.id)??0,caged=wardrobeOnly({...c,race:raceOf(cid)})&&!inWardrobe(byId.get(target).location_id);
    // At level zero he can still follow through on his own live invitation.
    // This is scoped to its exact destination and still needs his fresh yes.
    const invitation=level===0&&conv?dialogueMeetings.view(conv):null;
    const hisOffer=invitation?.suggested_destination?.node_id===node.id;
    const reason=caged?'wardrobe':level<1&&!(level===0&&(hisOffer||sharedSightings(cid,here.location_id)))?'not_close':null;
    const note=reason?`KÉRÉS: Palor azt javasolja, hogy most menjetek át együtt ide: ${node.path||placeName}. Most nem mész vele (${reason==='wardrobe'?'nem hagyhatod el a szekrény világát':'még nem állsz vele elég közel ahhoz, hogy csak úgy elmenj vele'}). Mondj nemet a saját módodon, és maradj itt.`
      :`KÉRÉS: Palor azt javasolja, hogy most menjetek át együtt ide: ${node.path||placeName}. A személyiséged, elfoglaltságod, az eddigi jelzések és a célhely alapján szabadon mondhatsz igent vagy nemet. Csak akkor jelöld a választ elfogadottnak, ha a saját szavaiddal is egyértelműen igent mondasz erre a helyre. Az átmenetel csak helyváltoztatás. Ne kezdd el helyette az ottani jelenetet.`;
    const keys=[...new Set([conv?.id,cid].filter(Boolean))];if(keys.some(k=>inFlight.has(k)))throw fail('He is still answering. Wait a moment.',409);
    for(const k of keys)inFlight.add(k);
    try{
      const {moveTogetherAccepted,...view}=await talkOnce(conv?{conversation_id:conv.id,text}:{character_id:cid,channel:'in_person',text},null,{summonNote:note,chooseTogether:!reason});
      if(reason||!moveTogetherAccepted){
        const state=playState();
        if(state.companion?.conversation_id===view.id)savePlayState({...state,companion:null});
        return {...view,together:{status:'declined',reason:reason||'character_choice',place:placeName}};
      }
      if(currentNode(nodes)?.id!==from)throw fail('Palor közben máshová ment.',409);
      const last_line=view.lines.at(-1).id;
      savePlayState({...playState(),companion:{character_id:cid,conversation_id:view.id,node_id:body.node_id,
        from_node_id:from,target_id:target,day:clock().day,last_line}});
      return {...view,together:{status:'accepted',place:placeName,node_id:body.node_id,departure_line:last_line}};
    }finally{for(const k of keys)inFlight.delete(k);}
  }
  // A cancelled choice belongs to the exact offer, not a newer one opened in another tab.
  function cancelDeparture({conversation_id,departure_line}){
    if(typeof conversation_id!=='string'||!conversation_id||typeof departure_line!=='string'||!departure_line)throw fail('Hiányzó indulási azonosító.');
    const state=playState(),pending=state.companion;
    const cancelled=pending?.conversation_id===conversation_id&&pending?.last_line===departure_line;
    if(cancelled)savePlayState({...state,companion:null});
    return {cancelled};
  }
  // The phone talk that summoned him here, for his in-person prompt (empty when none).
  function summonedContext(cid){
    const r=positions().why?.get(cid);if(r?.kind!=='appointment'||r.source!=='summon')return '';
    const conv=one('SELECT conversation_id FROM play_summon_arrivals WHERE appointment_id=?',r.appointment_id)?.conversation_id;
    const ls=conv?lines(conv).slice(-8):[];
    return 'EZÉRT JÖTTÉL IDE: Palor az imént telefonon idehívott, és te eljöttél.'+(ls.length?' A TELEFONBESZÉLGETÉSETEK VÉGE:\n'+ls.map(l=>(l.speaker==='palor'?'Palor':c0(cid))+': '+clip(l.text,300)).join('\n'):'');
  }
  const c0=cid=>one('SELECT name FROM characters WHERE id=?',cid)?.name||'Te';
  // A character's own invitation (world engine, status 'invited'): Palor accepts (it becomes a
  // date: he will be there, and missing it is noticed) or declines. He remembers either answer.
  function answerInvitation(id,accept){
    if(typeof accept!=='boolean')throw fail('Choose accept or decline.');
    return transaction(()=>{
      const a=one('SELECT * FROM play_appointments WHERE id=?',id);if(!a)throw fail('Invitation not found',404);
      if(a.status!=='invited')throw fail('This invitation was already answered.',409);
      const k=clock(),idx=SLOTS.findIndex(s=>s.id===a.slot);
      if(a.world_day<k.day||(a.world_day===k.day&&idx<k.slot_index))throw fail('This invitation has passed.',409);
      if(accept&&!one('SELECT 1 FROM locations WHERE id=?',a.location_id))throw fail('A meghívás helye már nem elérhető.',409);
      if(accept&&!appointmentRules.available(a.character_id,a.world_day,a.slot,a.location_id,id))throw fail('Ez az időpont közben foglalttá vált.',409);
      if(accept&&one('SELECT 1 FROM play_initiatives WHERE appointment_id=?',id)&&!appointmentRules.playerFree(a.world_day,a.slot))
        throw fail('Palornak már van másik találkozója erre az időpontra.',409);
      run('UPDATE play_appointments SET status=? WHERE id=?',accept?'accepted':'declined_by_palor',id);
      initiatives.answered(id,accept);
      run('INSERT INTO play_invitation_answers VALUES(?,?) ON CONFLICT(appointment_id) DO UPDATE SET answered_at=excluded.answered_at',id,iso());
      if(accept)run('INSERT OR IGNORE INTO play_dates(appointment_id,created_at) VALUES(?,?)',id,iso());
      const where=one('SELECT name FROM locations WHERE id=?',a.location_id)?.name||'';
      const when=`${a.world_day} ${SLOTS[idx]?.label||''}${where?', '+where:''}`;
      observer?.record('meghívás',iso(),{action:accept?'Palor elfogadta a meghívást.':'Palor visszautasította a meghívást.',partner_id:a.character_id,
        partner:one('SELECT name FROM characters WHERE id=?',a.character_id)?.name,place:where,scheduled_for:when});
      w.remember(a.character_id,accept?`Palor elfogadta a meghívásomat (${when}).`:`Palor nem fogadta el a meghívásomat (${when}).`,null,{reason:'Meghívás válasza '+id});
      return {id,status:accept?'accepted':'declined_by_palor',day:a.world_day,slot:SLOTS[idx]?.label||'',place:where};
    });
  }
  // Shared scene pictures (folder, upload, content marks, prompts, insert log).
  const scenes=root?installSceneImages({pictureFor:c=>visualView(c).picture_description,db,root,one,all,run,transaction,fail,palor:()=>w.palor(),locationTree,activityOf,stageOf:cid=>intimacyStage(cid),mayUseReferences,mayUseEverydayReferences,intimateAllowed,
    describeTalk:a=>describeTalkScene({...a,ask:(...args)=>w.ask(...args)})}):null;
  const needScenes=()=>{if(!scenes)throw fail('Scene pictures are unavailable.',503);return scenes;};
  // A trip: optionally by Palor's own vehicle (it must be at the same building or site, and it
  // parks at the destination's site); otherwise the vehicle stays where it was. Moving between
  // buildings or towns may bring a chance meeting (that person comes along) or a happening.
  async function travel(nodeId,body={}){
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n]));if(!byId.has(nodeId))throw fail('Place not found',404);
    // Opening a Play destination completes one trip. The clock still advances
    // and the world reacts at arrival, without redirecting the player en route.
    const instant=body.instant===true;
    const s=playState(),from=currentNode(nodes)?.id||null;
    if(body.mode!==undefined&&!['foot',...TRAVEL_MODES].includes(body.mode))throw fail('Choose bike, car or train.');
    let vehicle=travelVehicle(nodes,from,body.vehicle_id);
    const pos=positions();
    const network=body.neighborhood===true?doorNetwork(nodes,new Map(),pos):null;
    const plan=network?.neighborhood(from,{mode:vehicle?'car':'foot'});
    const requested=checkedRoute(plan,nodeId);
    // Going together (owner, 2026-11-23): the one who just agreed in a face-to-face talk comes
    // along to exactly this place; any other trip drops the offer. No meetings or stories on the
    // way, so the talk simply goes on there.
    // The browser explicitly sends null when travelling independently. Older
    // clients omit this field and still go through all freshness checks below.
    const companion=body.departure_line!==null&&s.companion?.node_id===nodeId?s.companion:null;
    if(body.departure_line!=null&&(!companion||companion.last_line!==body.departure_line))
      throw fail('Ez a közös indulás már nem érvényes. Egyeztessetek újra.',409);
    // A home is entered in its living room, a hostel in its common room, the lake on its shore
    // (owner, 2026-11-14). A street stop uses its town ID, not a second travel node.
    if(requested)nodeId=requested.target_id;
    else{
      if(isPassage(byId.get(nodeId)))nodeId=townOf(byId,nodeId)?.id||nodeId;
      nodeId=arrivalOf(nodes,byId,from,nodeId,origins(nodes));
    }
    const companions=companion?.character_ids||(companion?[companion.character_id]:[]);
    if(instant&&from===nodeId&&!companion&&s.node_id===nodeId)
      return {...(await place(nodeId)),state:stateDelta(nodes),trip:{instant:true,from_id:from,minutes:0,mode:'foot',via:[],scenes:[],companion_id:null}};
    if(companion){
      const source=one("SELECT * FROM play_conversations WHERE id=? AND channel='in_person' AND status='open' AND rewound_at IS NULL",companion.conversation_id);
      const group=source?.mode==='group';
      const audience=!source?[]:group?listeningGroup(source,participantsOf(source)):[source.character_id];
      const meetable=new Set(w.meetable().map(c=>c.id));
      if(!source||group!==!!companion.character_ids||!companion.last_line||companion.day!==clock().day||
        inFlight.has(group?'group:'+source.id:source.id)||companion.from_node_id!==from||companion.target_id!==nodeId||
        one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',source.id)?.id!==companion.last_line||
        !companions.every(id=>meetable.has(id)&&audience.includes(id)&&isHere(id,currentNode(nodes))&&schedules.locationAllowed(id,byId.get(nodeId)?.location_id))){
        savePlayState({...s,companion:null});
        throw fail('Közben változott a társaság vagy az úti cél. Hívd meg újra a többieket.',409);
      }
    }
    let continuedId=null;
    const prev=s.node_id&&s.node_id!==nodeId?s.node_id:s.previous_id||null;
    const tA=from?townOf(byId,from):null,tB=townOf(byId,nodeId),between=!!tA&&!!tB&&tA.id!==tB.id;
    // Between towns: the way chosen in the small window (bike, car, or a direct train); inside a
    // town Palor walks, or drives his own car when he took it.
    // Inside Káloz he always walks; the car stays where it is (owner, 2026-11-14).
    if(!between&&walkOnly(tB))vehicle=null;
    let mode=between?(body.mode||'car'):(vehicle?'car':'foot');
    if(mode==='train'&&!trainBetween(tA,tB))throw fail('No direct train runs between these two towns.',409);
    if(mode==='bike'&&between&&!bikeAllowed(tA,tB))throw fail('Pécs is reached by car or train only.',409);
    if(mode==='train'&&!trainRunsAt(clockHour()))throw fail('No trains run between midnight and 4 am.',409);
    if(mode!=='car')vehicle=null;
    // In a friend's car (owner, 2026-11-14): only between towns, only someone with Palor now.
    let ride=null;
    if(body.ride_with!==undefined&&body.ride_with!==null){
      ride=between&&mode==='car'&&typeof body.ride_with==='string'?ridesAt(nodes,from).find(r=>r.id===body.ride_with)||null:null;
      if(!ride)throw fail('Nobody here can drive you there.',409);
      if(!schedules.locationAllowed(ride.id,byId.get(nodeId)?.location_id))throw fail('Ez a szereplő nem mehet erre a helyszínre.',409);
      vehicle=null;
    }
    const recent=[nodeId,...(s.recent||[]).filter(id=>id!==nodeId)].slice(0,6);
    const k=clock(),pid=w.palor()?.id,locNode=new Map(nodes.filter(n=>n.location_id).map(n=>[n.location_id,n.id]));
    const people=w.meetable().filter(c=>schedules.locationAllowed(c.id,byId.get(nodeId)?.location_id)).map(c=>({id:c.id,name:c.name,location_id:pos.get(c.id)||null,node_id:pos.why.get(c.id)?.street_node_id||locNode.get(pos.get(c.id))||null,level:pid?w.levelOf(c.id,pid)??null:null}));
    // Random street encounters cannot interrupt a booking, an ongoing scene,
    // a private routine, a shift or someone at home. People actually scheduled
    // on this street are handled separately below.
    const routeArea=id=>placeChain(byId.get(id),byId).find(n=>isRegion(n)||isSettlement(n))?.id;
    const fromArea=routeArea(from),toArea=routeArea(nodeId);
    const availableOnRoute=people.filter(p=>{
      const r=pos.why.get(p.id);
      if(r?.kind==='street_walk')return mode==='foot'&&fromArea===toArea&&toArea===r.street_node_id&&nodeId!==toArea;
      const free=r?.kind==='place'&&r.role==='routine'||r?.kind==='schedule'&&r.privacy==='public'&&!r.fixedVenue&&!r.work&&!r.cycle&&(!r.timed||r.flexible);
      const node=byId.get(p.node_id);
      return free&&node&&!placeChain(node,byId).some(n=>['home','room'].includes(kindOf(n)));
    });
    let encounter=!instant&&from&&from!==nodeId?rollEncounter({byId,fromId:from,toId:nodeId,people:availableOnRoute,slotIndex:k.slot_index,rand:random,mode}):null;
    // Where Palor really is (2026-11-13): a town's own node is its street. Between two towns he
    // is on the road; inside Káloz, Székesfehérvár or Budapest a walk from the street to a place
    // can bring a town story. A story replaces the one-line happening, never a person met.
    // By train, the story may also be a station story of the town he arrives in.
    const townA=tA,townB=tB,crossTown=between,slotId=SLOTS[k.slot_index].id,townKey=townB?storyTownOf(townB.short_name||townB.name):null;
    const story=instant||!from||from===nodeId||companion?null:crossTown?(stories.pick({setting:'road',slotId,mode,worldDay:k.day})||(mode==='train'&&townKey?stories.pick({setting:townKey,slotId,mode,worldDay:k.day,chance:0.5}):null))
      :townB&&from===townB.id&&nodeId!==townB.id&&townKey?stories.pick({setting:townKey,slotId,mode,worldDay:k.day,chance:0.5}):null;
    if(story&&encounter?.kind==='event')encounter=null;
    if(ride&&encounter?.character_id===ride.id)encounter=null;
    // Someone by the road on a car trip without a story: Palor may stop once (owner, 2026-11-14).
    // Not offered while stories are switched off, since stopping starts one.
    const roadText=!instant&&(playSettings().story_rate||'normal')!=='off'&&!companion?rollRoadside({mode,crossTown,story,rand:random}):null;
    const roadside=roadText?{text:roadText,token:randomUUID()}:null;
    if(roadside&&encounter?.kind==='event'&&/stoppol|integet/i.test(encounter.text))encounter=null;
    // Met on a town street (owner, 2026-11-23): Palor stops right there, on that town's street,
    // instead of the person coming along to the destination; a window on the town map asks
    // whether to talk. Walking on afterwards goes to the original destination.
    // Someone whose routine puts him on this town's street (owner, 2026-11-23): walking in the town,
    // Palor runs into him there, once per day part each, and the same street window opens. Replaces
    // a random happening, never a person already met.
    const STREET_NAME=/^(utca|street)$/i;
    const streetLocs=!instant&&!crossTown&&from&&from!==nodeId&&siteOf(byId,from)?.id!==siteOf(byId,nodeId)?.id&&townB&&nodeId!==townB.id&&isPlaceNode(townB)
      ?new Set(nodes.filter(n=>n.parent_id===townB.id&&n.location_id&&!n.archived&&isPassage(n)&&STREET_NAME.test(String(n.short_name||n.name).trim())).map(n=>n.location_id)):new Set();
    const seenSlot=s.street_seen&&s.street_seen.day===k.day&&s.street_seen.slot===SLOTS[k.slot_index].id?s.street_seen.ids||[]:[];
    let streetSeen=s.street_seen||null;
    const onStreetNow=id=>pos.why.get(id)?.kind==='street_walk'||streetLocs.has(people.find(p=>p.id===id)?.location_id);
    // Already met on the street in this day part: not again (also when the random roll picks him).
    if(encounter?.kind==='person'&&seenSlot.includes(encounter.character_id)&&onStreetNow(encounter.character_id))encounter=null;
    if(streetLocs.size&&encounter?.kind!=='person'){const onStreet=people.filter(p=>p.location_id&&streetLocs.has(p.location_id)&&!seenSlot.includes(p.id)&&p.id!==ride?.id&&!['street_meeting','street_walk','routine_travel','intent_transit','scene'].includes(pos.why.get(p.id)?.kind));
      if(onStreet.length){const p=onStreet[Math.floor(random()*onStreet.length)];encounter={kind:'person',character_id:p.id,name:p.name,text:`Az utcán összefutsz vele: ${p.name}.`,on_street:true};}}
    if(companion||byId.get(nodeId)?.street_section)encounter=null;
    const stopArea=byId.get(pos.why.get(encounter?.character_id)?.street_node_id)||townB;
    // A forest car park can roll a meeting without actually passing through
    // the village. Only interrupt a local route at one of its playable stops.
    if(requested&&!requested.cross_town&&encounter?.kind==='person'&&!requested.steps.some(step=>step.id===stopArea?.id))encounter=null;
    if(encounter?.kind==='person'&&onStreetNow(encounter.character_id))streetSeen={day:k.day,slot:SLOTS[k.slot_index].id,ids:[...seenSlot,encounter.character_id]};
    if(encounter?.kind==='person'&&stopArea&&nodeId!==stopArea.id&&isPlaceNode(stopArea)&&!schedules.locationAllowed(encounter.character_id,streetLocation(stopArea.id)))encounter=null;
    const meetStreet=encounter?.kind==='person'&&stopArea&&nodeId!==stopArea.id&&isPlaceNode(stopArea)?stopArea:null;
    const destinationId=nodeId;if(meetStreet){encounter.street_meet={character_id:encounter.character_id,name:w.meetable().find(c=>c.id===encounter.character_id)?.name||'',street_id:meetStreet.id,destination_id:destinationId,destination_name:byId.get(destinationId).short_name||byId.get(destinationId).name};nodeId=meetStreet.id;}
    const arrival=byId.get(nodeId).location_id;
    // The trip takes its travel time on the game clock (owner decision D1).
    // Interruptions end at the street. Charge and illustrate only that prefix.
    const actual=meetStreet?checkedRoute(plan,nodeId):requested;
    const minutes=actual?.minutes??travelMinutes(byId,from,nodeId,{mode});
    // Company is booked for the day part at arrival, not departure (2026-11-14).
    const at=new Date(now().getTime()+(from&&from!==nodeId&&gameClock?Math.max(0,Math.round(Number(minutes)||0)):0)*60_000),atDay=worldDayAt(at),atSlot=SLOTS[slotIndexAt(at)].id;
    const independent=instant&&from&&from!==nodeId&&!companion&&!ride&&!openSceneConversation(byId.get(from),pos);
    const acrossSites=independent&&siteOf(byId,from)?.id!==siteOf(byId,nodeId)?.id;
    const offer=acrossSites&&(
      crossTown&&stories.discover({setting:'road',slotId:atSlot,mode})||
      (!crossTown||mode==='train')&&townKey&&nodeId!==townB.id&&stories.discover({setting:townKey,slotId:atSlot,mode,chance:.5}));
    const discovery=offer?{...offer,token:randomUUID(),node_id:nodeId,day:atDay,at:at.getTime()}:null;
    transaction(()=>{
      if(vehicle)run('UPDATE play_items SET node_id=?,updated_at=? WHERE id=?',siteOf(byId,nodeId)?.id||nodeId,iso(),vehicle.id);
      // The person met on the way comes along: he is at the destination for this day part.
      if(encounter?.kind==='person'&&arrival&&!meetStreet){const aid=randomUUID();run("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)",aid,encounter.character_id,arrival,atDay,atSlot,iso());run('INSERT INTO play_appointment_sources VALUES(?,?,?)',aid,'encounter',iso());}
      // The friend who drove comes along the same way.
      if(ride&&arrival){const aid=randomUUID();run("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)",aid,ride.id,arrival,atDay,atSlot,iso());run('INSERT INTO play_appointment_sources VALUES(?,?,?)',aid,'ride',iso());}
      // Going together: he is there with Palor, and the open talk moves along with them.
      for(const cid of companions)if(arrival&&cid!==ride?.id){const aid=randomUUID();run("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)",aid,cid,arrival,atDay,atSlot,iso());run('INSERT INTO play_appointment_sources VALUES(?,?,?)',aid,'together',iso());}
      if(companion&&arrival){const cv=one("SELECT * FROM play_conversations WHERE id=? AND status='open' AND channel='in_person' AND rewound_at IS NULL",companion.conversation_id||'');
        if(cv){let memo={};try{memo=JSON.parse(cv.memo_json||'{}')||{};}catch{}
          // Full path, not the short name: a bare "Mosdó" let the story mix up which rest stop (2026-11-24).
          const fromName=from?byId.get(from)?.path||byId.get(from)?.name:'',toName=byId.get(nodeId).path||byId.get(nodeId).name;
          const moved={moved_at:iso(),entry_pose:null,visit_plans:null,body:null,scene_roles:null,scene_state:null,visual:null,intimacy_arc:null,intimate_presence:null,scene_control:null,scene_label:null,side_game:null,scene:`Palorral együtt átjöttetek ide: ${toName}${fromName?' (innen: '+fromName+')':''}; a beszélgetés itt folytatódik.`};
          if(companion.character_ids&&companions.length<participantsOf(cv).length){
            // Separate transcripts whenever the audience changes. Do not copy
            // lines into the new conversation or count them a second time.
            const stayed=listeningGroup(cv,participantsOf(cv)).filter(id=>!companions.includes(id)&&
              atScene(pos,id,from,cv.location_id)&&memo.heard?.[companion.last_line]?.includes(id));
            const previous=closeWitnessed(cv),group=companions.length>1;
            if(stayed.length)run("UPDATE play_conversations SET memo_json=json_set(memo_json,'$.witnessed_exit',json(?)) WHERE id=?",
              JSON.stringify({stayed,left:companions}),cv.id);
            const clothing=memo.clothing?.people?{...memo.clothing,people:memo.clothing.people.filter(p=>p.id===pid||companions.includes(p.id))}:undefined;
            const next={...moved,clothing,from_group:{id:cv.id,excerpt:previous?.palor_memory||''}};
            continuedId=randomUUID();
            run("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at,mode,participants_json,memo_json) VALUES(?,?,?,'in_person',?,?,'open',?,?,?,?)",
              continuedId,companions[0],arrival,atDay,SLOTS[slotIndexAt(at)].label,iso(),group?'group':'normal',group?JSON.stringify(companions):null,JSON.stringify(next));
          }else{
            continuedId=cv.id;
            run('UPDATE play_conversations SET location_id=?,memo_json=? WHERE id=?',arrival,JSON.stringify({...memo,...moved}),cv.id);
          }
          if(from&&from!==nodeId)weekend.moved(cv.id,companions);
        }}
      if(from&&from!==nodeId)observer?.record('utazás',iso(),{from:byId.get(from)?.name||from,to:byId.get(nodeId)?.name||nodeId,
        from_id:from,to_id:nodeId,...(companion&&arrival?{with_id:companion.character_id,with_name:people.find(p=>p.id===companion.character_id)?.name,source_scene:companion.conversation_id}:{})});
      const visits=from&&from!==nodeId?roomLife.depart(s,byId.get(from),arrival,pos,companions):s.room_visits;
      savePlayState({...s,room_visits:visits,discovery,companion:null,street_chats:from===nodeId?s.street_chats:null,street_seen:streetSeen,street_meet:meetStreet?{character_id:encounter.character_id,node_id:meetStreet.id,day:atDay,slot:atSlot}:null,node_id:nodeId,previous_id:prev,recent,roadside:roadside?{token:roadside.token,used:false}:null,updated_at:iso()});
    });
    if(encounter?.kind==='person'&&!meetStreet&&!byId.get(nodeId).location_id)encounter.text+=' Itt elváltok.';
    for(const cid of companions)if(arrival)w.remember(cid,`Palor beszélgetés közben elhívott, és együtt átmentünk ide: ${byId.get(nodeId).path||byId.get(nodeId).name}.`,null,{reason:'Együtt átmentünk '+(companion.conversation_id||''),importance:3});
    if(from&&from!==nodeId)gameClock?.advance(minutes,'travel');
    if(from&&from!==nodeId)resolveArrival('travel');
    if(instant)return {...(await place(nodeId)),state:stateDelta(nodes),trip:{instant:true,from_id:from,
      minutes:from===nodeId?0:minutes,mode,via:[],scenes:[],companion_id:companion?.character_id||null,
      ...(companion?.character_ids?{companion_ids:companions,continued_id:continuedId}:{})}};
    // The street and stairwells walked through, with a picture each (shown for a moment).
    const travelSlot=clock().slot_index,exact=new Set(),images=placeImages(travelSlot,exact);
    // Only explicitly classified location footage, tied to this exact place and
    // subject to the same exclusions as a still. Preserve evening/night art.
    const travelClip=locationId=>travelSlot<2&&locationId?one(`SELECT m.id FROM locations l
      JOIN active_media m ON m.kind='video' AND (EXISTS(SELECT 1 FROM media_tags t WHERE t.tag_id=l.tag_id AND t.media_id=m.id)
        OR EXISTS(SELECT 1 FROM media_locations ml WHERE ml.location_id=l.id AND ml.media_id=m.id))
      JOIN media_roles r ON r.media_id=m.id AND r.role='location'
      WHERE l.id=? AND ${BACKDROP_OK} ORDER BY m.id LIMIT 1`,locationId)?.id:null;
    const travelView=async(n,passage)=>{
      const own=images.get(n.location_id)||null;
      const image=passage||exact.has(n.location_id)?own:timedImage(n.location_id,travelSlot>=2)||own;
      const night=travelSlot===3?await nightUrl(image?await backgroundHash(image):'place-'+n.location_id):null;
      const video=travelClip(n.location_id);
      return {...(passage?{id:n.id}:{}),name:n.short_name||n.name,image_id:image,...(video?{video_id:video}:{}),...(night?{night_image:night}:{})};
    };
    // Resolve from the actual stop after any interruption. Never cross the
    // intended destination's threshold before a street meeting.
    const {path,departureCount}=(network||doorNetwork(nodes)).journey(from,nodeId,actual?.steps);
    const via=await Promise.all(path.map(n=>travelView(n,true)));
    if(meetStreet){
      const street=townStreet(meetStreet.id);
      if(street)encounter.street_meet.view=via.find(v=>v.id===street.id)||await travelView(street,true);
    }
    const line=mode==='train'?trainBetween(townA,townB)?.name||null:null;
    // Real pictures on the way between towns (owner, 2026-11-14): station and train, the friend's
    // car, a petrol station on a fuel stop; the time-of-day shot when there is one.
    const sceneNodes=from&&from!==nodeId?tripScenePlaces({mode,crossTown,rideNodeId:ride?.node_id||null,encounterText:encounter?.kind==='event'?encounter.text:null})
      .map(x=>x.node_id?byId.get(x.node_id):transportPlace(nodes,x.name)).filter(Boolean):[];
    const scenes=(await Promise.all(sceneNodes.map(n=>travelView(n,false)))).filter(x=>x.image_id||x.night_image||x.video_id);
    return {...(await place(nodeId)),state:stateDelta(nodes),trip:{from_id:from,departure_count:departureCount,companion_id:companion?.character_id||null,...(companion?.character_ids?{companion_ids:companions,continued_id:continuedId}:{}),arrival_video:travelClip(arrival)||null,minutes,mode,line,vehicle:vehicle?.name||null,ride_with:ride?{id:ride.id,name:ride.name,vehicle:ride.vehicle,...(arrival?{}:{parted:true})}:null,encounter,via,road:crossTown?{from_town:townA.short_name||townA.name,to_town:townB.short_name||townB.name}:null,story,scenes,roadside}};
  }
  // Who can drive Palor in his own car now (owner, 2026-11-14): an owner of a car place who is at
  // Palor's place, or, when Palor just stepped out onto the street, at the place he left.
  function ridesAt(nodes,fromId){
    const byId=new Map(nodes.map(n=>[n.id,n])),here=fromId?byId.get(fromId):null;if(!here)return [];
    const ids=presentAt(here),prev=playState().previous_id?byId.get(playState().previous_id):null;
    if(townOf(byId,here.id)?.id===here.id&&prev&&townOf(byId,prev.id)?.id===here.id)ids.push(...presentAt(prev));
    return ridesWith(nodes,w.meetable(),ids);
  }
  // The ways to reach another town from where Palor is (bike, car, a direct train, a friend's car).
  async function travelChoices(toId){
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n]));if(!byId.has(toId))throw fail('Place not found',404);
    const from=currentNode(nodes)?.id||null,car=itemsView(nodes,from).find(i=>i.kind==='vehicle'&&i.here)||null;
    return {from_town:from?townOf(byId,from)?.short_name||null:null,to_town:townOf(byId,toId)?.short_name||null,options:travelOptions(byId,from,toId,{car:car?{id:car.id,name:car.name}:null,hour:clockHour(),rides:ridesAt(nodes,from).map(({id,name,vehicle})=>({id,name,vehicle}))})};
  }
  // Palor stops for the figure by the road (owner, 2026-11-14): once per trip, a car road story
  // even if the story rate would not bring one. {story:null} when none fits.
  function roadsideStop(body={}){
    const s=playState(),r=s.roadside;
    if(!r||typeof body.token!=='string'||body.token!==r.token)throw fail('Nobody is waiting by the road now.',409);
    if(r.used)throw fail('You already stopped on this trip.',409);
    savePlayState({...s,roadside:{...r,used:true}});
    // Stories switched off since the trip: nobody is there (2026-11-14).
    if((playSettings().story_rate||'normal')==='off')return {story:null};
    const k=clock();
    return {story:stories.pick({setting:'road',slotId:SLOTS[k.slot_index].id,mode:'car',worldDay:k.day,force:true})};
  }

  // ---- conversations ----------------------------------------------------------------
  const lines=cid=>{const adult=playSettings().adult;return all(`SELECT l.id,l.speaker,l.text,l.created_at,pm.media_id,pm.kind media_kind,pm.level media_level,ls.character_id speaker_id,COALESCE((SELECT name FROM characters WHERE id=ls.character_id),(SELECT name FROM play_guests WHERE 'guest:'||id=ls.character_id)) speaker_name,
        json_extract(frame.state_json,'$.turn_start') turn_start,mt.beat,mt.spark,mt.sex_active,sc.media_id scene_id,sc.kind scene_kind,COALESCE(pc.level,sc.level) scene_level,sc.start_at scene_start,sc.display_json scene_display
      FROM active_play_lines l LEFT JOIN play_line_media pm ON pm.line_id=l.id LEFT JOIN play_line_speaker ls ON ls.line_id=l.id LEFT JOIN play_line_meta mt ON mt.line_id=l.id
      LEFT JOIN play_line_frames frame ON frame.line_id=l.id
      LEFT JOIN play_line_scene sc ON sc.line_id=l.id AND EXISTS(SELECT 1 FROM active_media WHERE id=sc.media_id)
      LEFT JOIN play_content pc ON pc.media_id=sc.media_id WHERE l.conversation_id=? ORDER BY l.rowid`,cid)
    .map(({media_id,media_kind,media_level,speaker_id,speaker_name,turn_start,beat,spark,sex_active,scene_id,scene_kind,scene_level,scene_start,scene_display,...l})=>{let shown={};try{shown=JSON.parse(scene_display||'{}');}catch{}
      return {...l,...(turn_start?{turn_start:true}:{}),...(speaker_id?{speaker_id,speaker_name}:{}),...(beat?{beat}:{}),...(sex_active!=null?{sex_active:Boolean(sex_active)}:{}),...(Number.isInteger(spark)?{spark}:{}),
        ...(media_id&&(adult||media_level==='non_intimate')?{media:{media_id,kind:media_kind,level:media_level,blur:false}}:{}),
        ...(scene_id&&(adult||scene_level==='non_intimate')?{scene:{media_id:scene_id,kind:scene_kind,level:scene_level,start_at:scene_start,...shown}}:{})};});};
  const participantsOf=c=>{
    try{const ids=JSON.parse(c?.participants_json||'[]');return Array.isArray(ids)?ids:[];}
    catch{return [];}
  };
  const sceneLabelField=',"scene_label":"rövid magyar címke a kör végén történtekről; szabad megfogalmazás"';
  const sceneLabel=out=>typeof out?.scene_label==='string'?clip(plainText(out.scene_label),64)||null:null;
  function turnSexState(history,memo,label,beat,stopped,reply){
    const change=sexActivityChange(label,beat,stopped,reply);
    if(change!==null)return Number(change);
    return sexSceneState(history,memo?.scene_label,memo?.moved_at)===true?1:null;
  }
  function conversationAt(c,node){
    node=sceneNode(node);
    if(c?.status!=='open'||c.channel!=='in_person'||c.mode==='group'||c.rewound_at||
      !node||c.location_id===(node.location_id||null)||!atScene(positions(),c.character_id,node.id,node.location_id))return c;
    let memo;
    try{memo=JSON.parse(c.memo_json||'{}');}catch{memo={};}
    return {...c,location_id:node.location_id||null,memo_json:JSON.stringify({...memo,moved_at:playState().updated_at,entry_pose:null,visit_plans:null,body:null,scene_roles:null,scene_state:null,visual:null,intimacy_arc:null,intimate_presence:null,scene_control:null,scene_label:null,
      scene:`Palor és a beszélgetőtársa most itt vannak: ${node.path||node.name}.`})};
  }
  function poseOptions(c){
    if(!c||c.status!=='open'||c.channel!=='in_person'||c.mode==='group'||guestsOf(c.id).length)throw fail('A póztár kétszereplős, nyitott jelenethez használható.',409);
    const cast=[w.palor(),one('SELECT id,name FROM characters WHERE id=?',c.character_id)];
    if(cast.some(x=>!x))throw fail('Hiányzó szereplő.',409);
    const memo=JSON.parse(c.memo_json||'{}')||{};
    const pair=posePair(memo.body,cast.map(x=>x.id));
    const measures=(pair?.ids||cast.map(x=>x.id)).map(id=>poseMeasures(one,id));
    const revision=createHash('sha256').update(JSON.stringify([c.id,c.location_id,memo.body,measures,one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',c.id)])).digest('hex');
    return {cast,memo,pair,revision,measures};
  }
  function poseGallery(id,query){
    const {cast,memo,pair,revision,measures}=poseOptions(one('SELECT * FROM play_conversations WHERE id=? AND rewound_at IS NULL',id));
    if(query.has('motion')){
      const key=query.get('motion'),from=query.get('transition')==='1'?memo.body?.template:null;
      if(query.get('revision')!==revision||!poses.some(p=>p.key===key)||from&&!poses.some(p=>p.key===from))throw fail('Frissítsd a póztárat.',409);
      if(!from&&['penetration','oral','mutual'].includes(poses.find(p=>p.key===key).kind))return sequencePreview(key,measures);
      return motionPreview(key,measures,from);
    }
    return {revision,phase:memo.body?.phase??null,dimensions:measures.map(dimensions),details:detailViews(measures),names:(pair?.ids||cast.map(c=>c.id)).map(id=>cast.find(c=>c.id===id).name),
      items:poses.map(p=>({key:p.key,name:p.name,available:compatible(p,pair),selected:memo.body?.template===p.key,note:fitNote(p.key,measures),svg:poseSVG(p.key,[],measures,memo.body?.template===p.key?memo.body.phase??null:null)}))};
  }
  async function arrivalPose(node,ids){
    if(!node?.location_id||!ids.some(id=>shownActivityOf(id,node.location_id)||postureOf(id,node.location_id)))return null;
    const scene=await place(node.id);
    const room=calibratedRoom(scene);
    const poses=new Map(scene.people.map(p=>[p.id,roomPoseSprite(p,null,room,null,visibleOutfit(p,scene.node,null))]));
    const places=assignActivitySlots(scene.people,poses,{room});
    const people=scene.people.filter(p=>ids.includes(p.id)).map(p=>{
      const outfit=visibleOutfit(p,scene.node,null),pose=poses.get(p.id);
      if(!pose?.placement?.markers&&!pose?.placement?.routine&&!activitySlotPose(pose))return p;
      const state=pose.placement?.state||(/^ulo-/.test(pose.expression)?'seated':/^fekvo-/.test(pose.expression)?'lying':/^seta-/.test(pose.expression)?'standing':'rest');
      return {...p,visible_cut:{expression:pose.expression,outfit,state,slot_index:places.get(p.id)?.slot_index}};
    });
    return entryPose({...scene,location_id:node.location_id,people});
  }
  function visualView(c,members=null,node=treeCache?.byLocation?.get(c.location_id),through=null){
    const people=(members||(c.mode==='group'?listeningGroup(c,participantsOf(c)):[c.character_id])).map(id=>one('SELECT id,name FROM characters WHERE id=?',id)).filter(Boolean);
    const cast=clothingCast(c.status==='open'?visitSettingAt(node):null,people,guestsOf(c.id),c,c.status==='open'&&c.channel==='in_person'?node?.location_id:null,through);
    const clothing=clothingView(c.memo_json,cast);
    let memo={};try{memo=JSON.parse(c.memo_json)||{};}catch{}
    return {clothing,...(memo.entry_pose&&memo.entry_pose.location_id===c.location_id?{entry_pose:memo.entry_pose}:{}),...(memo.expressions?{expressions:memo.expressions}:{}),picture_description:currentPicture({place:node?.path||node?.name,cast,clothing,memo})};
  }
  function rememberTurnPictures(id,{members,here,priorHere=here,k,priorMemo,priorRowid,silent=false,initiative}){
    const c=one('SELECT * FROM play_conversations WHERE id=?',id);
    const rows=all('SELECT id FROM active_play_lines WHERE conversation_id=? AND rowid>? ORDER BY rowid',id,priorRowid);
    const guests=guestsOf(id).map(g=>'guest:'+g.id);
    // The tracker describes the last visible moment of the turn. Earlier
    // utterances use the incoming pose, never an action spoken afterwards.
    for(const row of rows){
      const partial=row!==rows.at(-1),memo=partial?priorMemo:JSON.parse(c.memo_json||'null');
      const location=partial?priorHere:here;
      const visual=visualView(partial?{...c,location_id:location?.location_id,memo_json:JSON.stringify(memo||{})}:c,members,location,partial?priorRowid:null);
      saveLineFrame(run,row.id,{members,palor_id:w.palor()?.id,guests,here:location,k,visual,partial,body:memo?.body,scene_state:memo?.scene_state,turn_start:silent&&row===rows[0],initiative});
    }
  }
  function rememberPicture(id,anchor=null){
    const c=one("SELECT * FROM play_conversations WHERE id=? AND channel='in_person'",id);
    if(!c)return;
    const latest=one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',id)?.id;
    if(!latest||anchor&&anchor!==latest)return;
    const frame=readLineFrame(one,latest);
    if(!frame){run('INSERT OR REPLACE INTO play_line_picture(line_id,description) VALUES(?,?)',latest,visualView(c).picture_description);return;}
    if(frame.location_id!==c.location_id)return;
    const here=treeCache?.byLocation?.get(frame.location_id)||frame;
    const memo=JSON.parse(c.memo_json||'null');
    saveLineFrame(run,latest,{...frame,here,k:frame,visual:visualView(c,frame.members,here),body:memo?.body,scene_state:memo?.scene_state});
  }
  function conversationView(id,mood=null){const c=conversationAt(one('SELECT * FROM play_conversations WHERE id=?',id),currentNode(treeCache.nodes));if(!c)throw fail('Conversation not found',404);const ch=one('SELECT id,name,cover_id FROM characters WHERE id=?',c.character_id);
    const visibleLines=lines(c.id);
    projectSnapshot(c,visibleLines);
    const group=c.mode==='group'?listeningGroup(c,participantsOf(c)).map(pid=>one('SELECT id,name,cover_id FROM characters WHERE id=?',pid)).filter(Boolean):null;
    const visitSetting=c.status==='open'&&c.channel==='in_person'?visitSettingAt(treeCache.byLocation?.get(c.location_id)):null;
    // Owner 2026-12-01: Palor's own lying figure, drawn beside his partner during sex on the bed.
    const palorPose=c.channel==='in_person'&&c.mode==='intimate'&&w.palor()?.id?(sprites?.forCharacter(w.palor().id,{outfit:'room_pose'})||[]).find(s=>s.expression==='fekvo-egyuttlet')||null:null;
    return {...controlView(c,group?.map(p=>p.id)),id:c.id,status:c.status,channel:c.channel,location_id:c.location_id,mode:c.mode||'normal',...(palorPose?{palor_pose:palorPose}:{}),character:{...ch,sprites:figures(ch.id),sprites_shirtless:shirtless(ch.id),sprites_intimate:intimateFigures(ch.id),sprites_nude:sprites?.forCharacter(ch.id,{outfit:'nude'})||[],sprites_underwear:underwearFigures(ch.id),sprites_swimwear:swimwearFigures(ch.id)},...(group?{participants:group}:{}),guests:guestsOf(c.id).map(guestView),...(c.mode!=='group'&&guestsOf(c.id).length?{intimate_now:intimateNow(c.id)}:{}),lines:visibleLines,...(c.channel==='in_person'?visualView(c):{}),...(()=>{try{const m=JSON.parse(c.memo_json||'{}');return {...(m?.moved_at?{moved_at:m.moved_at}:{}),...(c.channel==='in_person'&&m&&Object.hasOwn(m,'scene_label')?{scene_label:m.scene_label}:{}),...(c.channel==='in_person'&&m?.body?{body:bodyView(m.body)}:{}),...(c.channel==='in_person'&&!m?.body&&typeof m?.scene==='string'&&m.scene.trim()?{body_scene:clip(m.scene.trim(),300)}:{})};}catch{return {};}})(),revised_turns:turnRevisions.history(c.id),last_turn:c.status==='open'?turnRevisions.available(c.id):null,mood,summary:c.summary_json?JSON.parse(c.summary_json):null,...conversationExtras(c,visibleLines)};}
  const weekend=installShoreWeekend({db,one,all,run,clock,fail,
    style:id=>venueStyle(treeCache.byLocation?.get(id)),
    participants:c=>{
      if(guestsOf(c.id).length)return [];
      const ids=c.mode==='group'?listeningGroup(c,participantsOf(c)):[c.character_id];
      if(c.channel==='phone')return ids;
      const node=treeCache.byLocation?.get(c.location_id);
      return node&&node.location_id===currentNode(treeCache.nodes)?.location_id&&ids.every(id=>isHere(id,node))?ids:[];
    }});
  const closeness=installCloseness({one,all,participantsOf,fail});
  const sceneLearning=installSceneLearning({db,one,all,run});
  // The last reply's suggested next lines for Palor and the running chemistry (sum of sparks).
  function conversationExtras(c,visibleLines){
    if(c.status!=='open'){
      const trial=venueTrial(c.id);
      return {chemistry:one('SELECT coalesce(sum(m.spark),0) n FROM play_line_meta m JOIN active_play_lines l ON l.id=m.line_id WHERE l.conversation_id=?',c.id).n,
        ...(trial?{venue_trial:{note:one("SELECT json_extract(value,'$.note') note FROM application_settings WHERE key=?",'dev:venue-trial:'+c.id)?.note||''}}:{})};
    }
    const memo=groupMemoOf(c),gestures=closeness.view(c,memo);
    const offer=memo.room_offer&&c.channel==='in_person'&&c.mode!=='group'&&!guestsOf(c.id).length&&
      pendingRoom(memo,currentNode(treeCache.nodes),visibleLines?.at(-1),{day:clock().day,ms:+now()});
    const privateLines=c.mode==='group'?listeningGroup(c,participantsOf(c)).flatMap(recipient=>
      asides.recent(recipient,c.id).map(item=>({...item,recipient}))):[];
    const chapter=weekend.options(c);
    return {...choicePages(c,visibleLines),...(offer?{room_offer:roomCard(offer)}:{}),...dialogueMeetings.view(c),...(chapter?{weekend:chapter}:{}),chemistry:one('SELECT coalesce(sum(m.spark),0) n FROM play_line_meta m JOIN active_play_lines l ON l.id=m.line_id WHERE l.conversation_id=?',c.id).n,
      ...(c.mode==='group'?{intimate_now:groupIsIntimate(memo,one('SELECT m.beat FROM play_line_meta m JOIN active_play_lines l ON l.id=m.line_id WHERE l.conversation_id=? AND l.created_at>? ORDER BY l.rowid DESC LIMIT 1',c.id,memo.moved_at||'')?.beat)}:{}),
      ...(privateLines.length?{asides:privateLines}:{}),
      ...(memo.from_group?{from_group:memo.from_group}:{}),
      ...(gestures?{closeness:gestures}:{}),
      ...encounterOptions(c,memo),
      ...sideGameView(c,memo),
      ...(agreementOpportunity(c.character_id,c)?{agreements:agreements.view(c.character_id)}:{})};
  }
  function sideGameAt(c,memo,node,people){
    if(!c||!node||c.channel!=='in_person'||c.status!=='open'||node.location_id!==c.location_id||!playSettings().adult)return null;
    const venue=sideGameVenue(node,treeCache.byId,venueStyle(node));
    if(!venue)return null;
    // A real nearby child is the only destination we can offer. The game
    // itself cannot relocate Palor or his partners, or reserve an appointment.
    const next=venue==='reeds'?treeCache.nodes.find(n=>n.parent_id===node.id&&n.location_id&&!n.archived&&n.placed!==false&&
      (venueStyle(n)==='hideout'||/rejtett zug|rejtekhely/iu.test(n.short_name||n.name)))?.id:null;
    return sideGame({venue,locationId:c.location_id,conversationId:c.id,people,saved:memo?.side_game,next});
  }
  function sideGameView(c,memo){
    if(c.channel!=='in_person'||guestsOf(c.id).length)return {};
    const node=treeCache.byLocation?.get(c.location_id);
    if(!node||node.location_id!==currentNode(treeCache.nodes)?.location_id)return {};
    const ids=c.mode==='group'?listeningGroup(c,participantsOf(c)):[c.character_id];
    if(!ids.every(id=>isHere(id,node)))return {};
    const people=ids.map(id=>one('SELECT id,name FROM characters WHERE id=?',id));
    if(people.some(p=>!p))return {};
    const side=sideGameAt(c,memo,node,people);
    if(side?.card.date_winner&&c.mode!=='group')side.card.date=wagerDates.offer(c);
    return side?{side_game:side.card}:{};
  }
  function encounterOptions(c,memo){
    if(c.channel!=='in_person'||c.mode!=='normal'||guestsOf(c.id).length)return {};
    const node=treeCache.byLocation?.get(c.location_id),cid=c.character_id;
    if(!node)return {};
    const episode=venueEpisode(node,[cid]),offer=memo.activity_invitation;
    if(!episode&&!offer&&!memo.breakfast_invite)return {};
    if(node.location_id!==currentNode(treeCache.nodes)?.location_id||!isHere(cid,node))return {};
    const card={},k=clock();
    if(episode){
      const game=episode.gameView(c.id);
      if(game)card.game=game;
      const last=one("SELECT id FROM active_play_lines WHERE conversation_id=? AND speaker='palor' LIMIT 1",c.id);
      if(!last&&episode.walkReturn(c.id)){
        const targetStyle=venueStyle(node)==='shore'?'reeds':'shore';
        const site=townOf(treeCache.byId,node.id)?.id;
        const target=treeCache.nodes.find(n=>n.location_id&&n.placed!==false&&!n.archived&&townOf(treeCache.byId,n.id)?.id===site&&
           venueStyle(n)===targetStyle&&schedules.locationAllowed(cid,n.location_id));
        if(target)card.walk={id:target.id,label:target.short_name||target.name,invited:memo.walk_offer===true};
      }
      if(venueStyle(node)==='sauna_corridor'&&!['guess','pick','reverse'].includes(game?.phase)){
        const joint=encounters.joint(cid,node.location_id,episode,presentAt(node));
        if(joint)card.joint=joint;
      }
    }
    if(offer?.location===node.location_id&&offer.day===k.day&&offer.slot===k.slot_index){
      const activity=activitiesHere(cid,node,treeCache.byId,w.palor()?.id).activities.find(a=>a.id===offer.id);
      if(activity)card.activity={...activity,invited:true,breakfast:!!memo.breakfast_invite};
    }else if(memo.breakfast_invite&&k.slot_index===0&&encounters.morning(cid,k)){
      const breakfast=activitiesHere(cid,node,treeCache.byId,w.palor()?.id).activities.find(a=>a.id===memo.breakfast_invite);
      if(breakfast)card.activity={...breakfast,breakfast:true};
    }
    return Object.keys(card).length?{encounter:card}:{};
  }
  // Reads never edit older saves. Only a pre-registry scene needs a
  // reconstruction, which is stored at the next accepted turn or correction.
  function currentPair(c,memo=groupMemoOf(c)){
    if(c?.status!=='open'||c.channel!=='in_person'||c.mode==='group'||memo.intimacy_arc?.phase==='closed')return null;
    if(c.mode!=='intimate'&&!memo.scene_roles&&!memo.body?.owner&&!memo.body?.acts?.some(a=>a.act==='behatol')&&
       !one('SELECT sex_active FROM active_play_lines l JOIN play_line_meta m ON m.line_id=l.id WHERE l.conversation_id=? ORDER BY l.rowid DESC LIMIT 1',c.id)?.sex_active)return null;
    if(guestsOf(c.id).length)return null;
    const ids=[w.palor()?.id,c.character_id],partner=one('SELECT name FROM characters WHERE id=?',c.character_id)?.name;
    if(!ids[0]||ids[0]===ids[1]||!partner)return null;
    if(Object.hasOwn(memo,'scene_roles'))return {ids,partner,role:savedRole(memo.scene_roles,ids)};
    const recent=all(`SELECT l.id,l.speaker,l.text,l.created_at,m.beat,m.sex_active,s.character_id speaker_id
      FROM active_play_lines l LEFT JOIN play_line_meta m ON m.line_id=l.id LEFT JOIN play_line_speaker s ON s.line_id=l.id
      WHERE l.conversation_id=? ORDER BY l.rowid DESC LIMIT ?`,c.id,ROLE_WINDOW).reverse();
    return {ids,partner,role:suggestionRole(recent,{body:memo.body,ids,partner,movedAt:memo.moved_at})};
  }
  function sceneParticipants(c){
    const ids=c.mode==='group'?listeningGroup(c,participantsOf(c)):[c.character_id];
    return sceneCast([{id:w.palor()?.id,name:'Palor'},
      ...ids.map(id=>one('SELECT id,name FROM characters WHERE id=?',id)),
      ...guestsOf(c.id).map(g=>({id:'guest:'+g.id,name:g.name}))]);
  }
  function savedChoices(c,role,guard){
    if(!c)return [];
    const last=one("SELECT m.choices_json FROM active_play_lines l JOIN play_line_meta m ON m.line_id=l.id WHERE l.conversation_id=? AND l.speaker='character' ORDER BY l.rowid DESC LIMIT 1",c.id);
    if(!last?.choices_json)return [];
    if(role===undefined)role=currentPair(c)?.role;
    if(!role&&c.mode==='intimate'&&guestsOf(c.id).length){
      const recent=all('SELECT speaker,text FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 10',c.id).reverse();
      if(palorReceiving(recent))role='passive';
    }
    try{return choiceList(JSON.parse(last.choices_json),{role,guard});}catch{return [];}
  }
  // Keep the full set for speech attribution. Both the normal response and
  // the streamed tail expose the same three-button pages as plain strings.
  function choicePages(c,visibleLines){
    const memo=groupMemoOf(c),pair=currentPair(c,memo);
    const live=c.channel==='in_person'&&c.status==='open'&&
      (memo.scene_state||memo.intimacy_arc?.phase!=='closed'&&memo.scene_state!==null);
    const cast=live?sceneParticipants(c):[];
    const state=live?readScene(memo,cast,visibleLines||(memo.scene_state?.v!==2?lines(c.id):[])):null;
    const guard=choicePlan(state,{cast,body:memo.body,role:pair?.role})?.guard;
    const all=openingChoices(c,pair?.role||null,guard);
    const scene_roles=pair?.role?{...roleIds(pair.ids,pair.role),
      active_name:pair.role==='active'?'Palor':pair.partner,passive_name:pair.role==='passive'?'Palor':pair.partner}:null;
    const pages={choices:all.slice(0,3),more_choices:all.slice(3,6),scene_roles,scene_state:sceneView(state,cast)};
    if(guard){
      // Local fallbacks are authored in the client module. Test exactly the
      // same candidates on the server, without shipping the action history.
      const blocked=[];
      replyPages({...pages,lines:visibleLines||lines(c.id),mode:c.mode},{group:c.mode==='group',allowLocal:text=>{
        if(!guard(text)&&!conflictsWithRole(text,pair?.role))return true;
        blocked.push(text);return false;
      }});
      if(blocked.length)pages.scene_state.blocked=blocked;
    }
    return pages;
  }
  // Rebuild local buttons from the same public exchange as the client.
  // selected_offer is only a request to check, never proof of a selection.
  function speechOffers(c,history,body,options){
    if(!observer&&!body.edited_offer&&body.selected_offer!==true)return [];
    const view={lines:history,status:c?.status,...(c?choicePages(c,history):{})};
    if(body.selected_offer!==true&&!body.edited_offer)return [...(view.choices||[]),...(view.more_choices||[])];
    const offered=replyPages(view,options).flat();
    if(c&&c.mode==='normal'&&c.channel==='in_person'&&!offered.includes(body.text)){
      const guests=guestsOf(c.id);
      if(!guests.length){
        const preview=replyPages({status:'open',lines:history})[0]||[];
        if(preview.includes(body.text))return [...new Set([...offered,...preview])];
      }
      const approaches=replyApproaches({...view,guests,...encounterOptions(c,groupMemoOf(c))});
      if(approaches.some(a=>a.text===body.text))return [...new Set([...offered,...approaches.map(a=>a.text)])];
    }
    return offered;
  }
  function openingChoices(c,role,guard){
    let choices=savedChoices(c,role,guard);
    if(c.channel==='in_person'&&playSettings().adult){
      const node=treeCache.byLocation?.get(c.location_id),venue=outdoorMeeting(node);
      if(venue){
        const lastLine=one("SELECT id,text FROM active_play_lines WHERE conversation_id=? AND speaker='palor' ORDER BY rowid DESC LIMIT 1",c.id);
        const group=c.mode==='group',audience=group?listeningGroup(c,participantsOf(c)):[c.character_id];
        const episode=guestsOf(c.id).length?null:venueEpisode(node,audience,group);
        const offers=episode?episode.choices(c,lastLine):lastLine?[]:group&&venue.groupOpeners?venue.groupOpeners:[venue.opener,...(venue.otherOpeners||[])];
        choices=choiceList(choices,{offers,role,guard});
      }
    }
    return choices;
  }
  function recordSpeech(lineId,at,context,options,text){
    observer?.record('megszólalás',at,{...context,offered:options.map(s=>s.slice(0,220)),matches_offer:options.includes(text)},lineId);
  }
  // One AI reply at a time per character: a double click never sends (and pays) twice.
  const inFlight=new Set(),pendingPairs=new Map();
  const pendingGroups=new Map();
  const asides=privateExchanges({pendingGroups,db,one,all,run,w,participantsOf,checkSilentScene,fail,iso,inFlight,
    current:()=>sceneNode(currentNode(treeCache.nodes))});
  const turnRevisions=installPlayTurnRevisions({db,one,all,run,transaction,fail,inFlight,conversationView,
    undoMeeting:dialogueMeetings.undo,undoRoomMove,replayRoomMove,reply:body=>talkOnce(body,null,{advanceTime:false,regenerated:true})});
  // Prompt window of a talk and when the running summary starts (memo_json).
  const MEMO_FROM=14;
  // IDs must be strings: an object or array reaching SQLite would be a 500 (audit 2026-11-10).
  const checkIds=(body,keys)=>{for(const k of keys)if(body[k]!==undefined&&body[k]!==null&&typeof body[k]!=='string')throw fail('Invalid request.');};
  // A silent turn is a single explicit in-person action. Validate it before
  // parsing narration, interrupting a pending reply or processing other actions.
  function checkInitiative(body,group=false){
    if(body.weekend!==undefined&&(!body.conversation_id||typeof body.text!=='string'||
        Object.keys(body).some(k=>!['conversation_id','text','weekend','stream','defer_choices',...(group?['address_id']:[])].includes(k))))
      throw fail('A parti döntéshez külön mondat szükséges.',400);
    if(body.initiative===undefined&&body.leader_id===undefined&&body.scene_step===undefined)return;
    checkSequence(body,body.scene_step&&typeof body.conversation_id==='string'&&one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',body.conversation_id)?.id,fail);
    const opening=body.opener===true;
    const allowed=['initiative','stream','defer_choices','channel','scene_step',
      ...(opening?['opener',group?'character_ids':'character_id']:['conversation_id'])];
    if(group&&body.initiative==='lead')allowed.push('leader_id');
    if(!['observe','lead'].includes(body.initiative)||Object.keys(body).some(k=>!allowed.includes(k))||
        body.channel!==undefined&&body.channel!=='in_person'||
        body.leader_id!==undefined&&(typeof body.leader_id!=='string'||!body.leader_id)||
        (opening?body.initiative!=='observe'||!(group?body.character_ids:body.character_id):!body.conversation_id))
      throw fail('A megfigyelés és a kezdeményezés átadása külön, személyes kör.',400);
  }
  function initiativeAim(plan,id){
    const aim=flowAim(plan,id);
    return aim?'Saját szándék, ha illik a helyzethez: '+aim:'';
  }
  // Cached choices and an in-flight reply may both outlast a visit.
  function checkSilentScene(here,ids){
    const node=sceneNode(currentNode(treeCache.nodes));
    if(!node||node.id!==here?.id||node.location_id!==here.location_id)
      throw fail('Közben megváltozott a helyszín.',409);
    const present=presentAt(node);
    if(ids.some(id=>!present.includes(id)))throw fail('A kiválasztott szereplő már nincs itt.',409);
  }
  // Check before taking the turn lock or interpreting a narrator command.
  // Consume the precondition here so it never becomes a second game action.
  function currentPlayTurn(body){
    if(body.expected_line_id===undefined)return body;
    const {expected_line_id:expected,...turn}=body;
    if(typeof turn.conversation_id!=='string'||!turn.conversation_id||typeof expected!=='string'||!expected)
      throw fail('Hiányzik a beszélgetés vagy az utolsó sor azonosítója.',400);
    if(turn.pace==='stop'||!turn.pace&&typeof turn.text==='string'&&isIntimacyStop(turn.text))return turn;
    const last=one("SELECT l.id FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id WHERE c.id=? AND c.status='open' AND c.rewound_at IS NULL ORDER BY l.rowid DESC LIMIT 1",turn.conversation_id);
    if(last?.id!==expected)throw Object.assign(fail('Közben megváltozott a beszélgetés. Nézd meg az utolsó választ.',409),{code:'STALE_PLAY_LINE'});
    return turn;
  }
  // onReply (optional): receives the reply text as it is being written (streamed answers).
  async function talk(body,{onReply=null,deferChoices=null}={}){
    body=currentPlayTurn(body);
    if(body.wager_date!==undefined&&(typeof body.text!=='string'||!body.conversation_id||
      Object.keys(body).some(k=>!['conversation_id','text','wager_date','stream','defer_choices'].includes(k))))
      throw fail('A szkanderrandi időpontját külön egyeztessétek.');
    checkIds(body,['conversation_id','character_id','photo_id','channel','pace']);
    checkInitiative(body);
    if(body.agreement!==undefined&&body.text)throw fail('A megállapodásra külön válaszolj.',400);
    if(body.pace!==undefined&&!PACES.includes(body.pace))throw fail('Unknown pace.');
    // Locked by conversation and by character, so a reply, a new start and an end of the same
    // talk never run side by side (end() takes the same keys).
    const id=body.conversation_id;
    const existing=id?one('SELECT character_id,mode,channel,status,rewound_at FROM play_conversations WHERE id=?',id):null;
    const keys=[...new Set([id,body.character_id,existing?.character_id].filter(Boolean))];
    if(!keys.length)keys.push('');
    // Only the same active pair's direct stop can take over these two locks.
    // An obsolete request must never unlock a newer reply or write a late turn.
    const pending=id&&pendingPairs.get(id);
    const stopping=body.pace==='stop'||!body.pace&&typeof body.text==='string'&&isIntimacyStop(body.text);
    const interruptible=existing?.mode==='intimate'&&existing.channel==='in_person'&&existing.status==='open'&&!existing.rewound_at;
    if(keys.some(k=>inFlight.has(k))){
      if(!stopping||!interruptible||!pending||pending.stopping||keys.length!==pending.keys.length||
        keys.some(k=>!pending.keys.includes(k))||Object.keys(body).some(k=>!['conversation_id','pace','text','stream','defer_choices'].includes(k))||
        (body.text!==undefined&&(typeof body.text!=='string'||body.text.length>2000||body.pace==='stop'&&body.text.trim())))throw fail('He is still answering. Wait a moment.',409);
    }
    const token={keys,stopping,current:()=>!id||pendingPairs.get(id)===token};
    token.check=()=>{if(!token.current())throw fail('Palor megállította a jelenetet.',409);};
    if(id)pendingPairs.set(id,token);
    for(const k of keys)inFlight.add(k);
    try{
      const live=onReply?(...args)=>{if(token.current())onReply(...args);}:null;
      if(body.wager_date===undefined&&(!stopping||!interruptible)){
        const parsed=narratorInput(body.text);
        if(parsed.requests.length)return await narratorTurn(body,parsed,null,(next,steering)=>talkOnce(next,live,{steering,token}),token);
      }
      return await talkOnce(body,live,{deferChoices,token});
    }finally{if(token.current()){
      if(id)pendingPairs.delete(id);
      for(const k of keys)inFlight.delete(k);
    }}
  }
  // ---- the narrator ("Rendszer", 2026-11-15) ---------------------------------------------------
  db.exec('CREATE TABLE IF NOT EXISTS play_narrations(id TEXT PRIMARY KEY,conversation_id TEXT,character_id TEXT NOT NULL,question TEXT NOT NULL,answer TEXT NOT NULL,created_at TEXT NOT NULL)');
  const narrationColumns=all('PRAGMA table_info(play_narrations)').map(r=>r.name);
  if(!narrationColumns.includes('kind'))db.exec("ALTER TABLE play_narrations ADD COLUMN kind TEXT NOT NULL DEFAULT 'legacy'");
  if(!narrationColumns.includes('after_reply_id'))db.exec('ALTER TABLE play_narrations ADD COLUMN after_reply_id TEXT');
  function narratorAnchor(id){
    return one("SELECT id,created_at FROM active_play_lines WHERE conversation_id=? AND speaker='character' ORDER BY rowid DESC LIMIT 1",id);
  }
  function sceneDirection(id,steering){
    const last=id?narratorAnchor(id):null;
    const rows=id?all("SELECT answer FROM play_narrations WHERE conversation_id=? AND ((kind='system' AND after_reply_id IS ?) OR (kind='legacy' AND created_at>?)) ORDER BY rowid DESC LIMIT 2",id,last?.id||null,last?.created_at||'').reverse():[];
    const answers=[...new Set([...rows.map(r=>r.answer),steering].filter(Boolean))];
    return answers.length?'A JELENET LEÍRÁSA (a játékos rendszerutasítása alapján ez történik most, ebből folytasd):\n'+answers.map(a=>clip(a,1500)).join('\n'):'';
  }
  async function narratorTurn(body,{requests,rest},group,respond,token=null){
    if(body.text.length>2600)throw fail('Az üzenet túl hosszú.',400);
    const narrations=[];
    let steering='';
    for(const request of requests){
      const result=await narrate(body,request,rest,group,steering,token);
      narrations.push(result);
      if(result.kind==='system')steering=result.answer;
    }
    const view=rest?await respond({...body,text:rest},steering):
      {...(body.conversation_id?conversationView(body.conversation_id):{}),narration_only:true};
    return {...view,narration:narrations[0],...(narrations.length>1?{narrations}:{})};
  }
  async function narrate(body,{kind,question:directive},rest,group,steering,token){
    const conv=body.conversation_id?one('SELECT * FROM play_conversations WHERE id=?',body.conversation_id):null;
    if(body.conversation_id&&!conv)throw fail('Conversation not found',404);
    const cid=group?.[0]?.id||conv?.character_id||body.character_id;
    const c=group?.[0]||w.meetable().find(x=>x.id===cid);if(!c)throw fail('Only characters with a Szellemprofil can talk in Play mode for now.',409);
    const channel=conv?.channel||(body.channel==='phone'?'phone':'in_person'),stage=intimacyStage(cid);
    // Owner 2026-11-18: the narrator follows the scene that is actually running. In person, with
    // the adult switch on, explicit details are open (the character may already be in an intimate
    // scene in a normal-mode talk; the relationship level alone does not show that).
    const explicit=stage!=='none'&&channel!=='phone'&&(!group||group.every(p=>intimacyStage(p.id)!=='none'));
    const here=currentNode(await tree()),k=clock();
    const lookOf=id=>[one('SELECT appearance FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',id)?.appearance,one('SELECT appearance FROM characters WHERE id=?',id)?.appearance].filter(x=>String(x||'').trim()).map(x=>clip(x,2500));
    const look=lookOf(cid);
    // Palor is in the scene too: his profile and approved look, so the narrator can describe both.
    const pid=w.palor()?.id,palorLook=pid&&pid!==cid?lookOf(pid):[],palorProfile=pid&&pid!==cid?clip(w.profileText(w.profile(pid),{explicit}),3000):'';
    const recent=conv?lines(conv.id).slice(-10).map(l=>(l.speaker==='palor'?'Palor':l.speaker_name||c.name)+': '+l.text).join('\n'):'';
    const guests=conv?guestsOf(conv.id):[];
    const visitSetting=channel==='in_person'?visitSettingAt(here):null;
    const direction=sceneDirection(conv?.id,steering);
    let currentScene='';
    try{currentScene=JSON.parse(conversationAt(conv,here)?.memo_json||'{}')?.scene||'';}catch{}
    const description=kind==='description';
    const system='Te a játék Rendszere vagy (narrátor), nem szereplő. A játékos a játékon kívülről kérdez vagy utasít. Válaszolj magyarul. '
      +'Ha adatra kérdez, válaszolj tárgyilagosan, pontosan, 1–6 mondatban. '
      +(description?'A folyamatban lévő jelenetről adj leírást, harmadik személyben, a kért részletességgel. A meglévő mozdulatot vagy látványt bontsd ki. Az idő, az események és a szereplők döntései maradjanak a leírt pillanatban. ':'A játékos rendezői utasítását vidd át a jelenet következő pillanatába. Ha jelenetet kér, írd meg élénken, harmadik személyben. ')
      +'A szereplők külsejét, testét és viselkedését a profilokból, a jóváhagyott megjelenésből, az alkotó javításaiból és a beszélgetés soraiból vedd: ezekből szabadon megfogalmazhatod és kibonthatod a leírást, új szöveget írhatsz. '
      +'Új tényt a múltról, életrajzról, rokonokról ne találj ki, és ami a szereplő külsejéből sehol nincs megadva, azt ne állítsd biztosra. Mindenki felnőtt. '
      +(explicit?'Intim, testi és szexuális részletek nyíltan, nyers szavakkal is leírhatók.':'Intim, testi részletekről most nem adsz leírást; mondd meg, hogy ez most nem elérhető.')+(description?' Csak JSON: {"answer":"..."}.':' Csak JSON: {"answer":"...","proposed_facts":[]}. Ha tartós változtatást kér a játékos, csak javaslatot adj: {"type":"memory","character_id":"a megadott résztvevő ID-ja","text":"szubjektív emlék"} vagy {"type":"world_event","title":"cím","summary":"javasolt esemény","character_ids":["résztvevő ID"]}. Jóváhagyásig ez nem tény; canon, külső, életrajz és Palor érzése nem írható.');
    const user=[`SZEREPLŐ: ${c.name}`,`RÉSZTVEVŐ AZONOSÍTÓK: ${c.name} = ${cid}${pid?', Palor = '+pid:''}`,'PROFIL:\n'+w.profileText(c.profile,group?{use:'group',explicit,secrets:false}:{explicit}),...(look.length?['JÓVÁHAGYOTT MEGJELENÉS:\n'+look.join('\n')]:[]),...(directorText(cid)?[directorText(cid)]:[]),
      ...(group?['JELEN LÉVŐ SZEREPLŐK: '+group.map(p=>p.name).join(', '),...group.slice(1).map(p=>[p.name,
        w.profileText(p.profile,{use:'group',explicit,secrets:false}),...lookOf(p.id)].filter(Boolean).join('\n'))]:[]),
      ...(currentScene?['A JELENET JELENLEGI ÁLLAPOTA: '+clip(currentScene,360)]:[]),...(direction?[direction]:[]),
      ...(palorProfile||palorLook.length?['PALOR (a játékos szereplője):\n'+[palorProfile,...(palorLook.length?['JÓVÁHAGYOTT MEGJELENÉSE:\n'+palorLook.join('\n')]:[])].filter(Boolean).join('\n')]:[]),
      ...(visitSetting?[visitSetting.terrain,visitSetting.visitorIntent].filter(Boolean):[]),
      ...(visitSetting?.naturist?['JELENLEGI RUHÁZAT: '+JSON.stringify(clothingView(conv?.memo_json,clothingCast(visitSetting,conv?.mode==='group'?participantsOf(conv).map(id=>one('SELECT id,name FROM characters WHERE id=?',id)).filter(Boolean):[c],guests,conversationAt(conv,here))).people)]:[]),
      ...(guests.length?['A JELENETHEZ CSATLAKOZOTT ÚJ SZEREPLŐ(K) (felnőtt férfiak):\n'+guests.map(g=>`- ${g.name}: ${g.description}`).join('\n')]:[]),
      ...(()=>{const ev=w.hiddenEvents?.currentFor(cid,{day:k.day,slot:SLOTS[k.slot_index].id});return ev?['A JELENETBEN MOST KIBONTAKOZÓ FORDULAT (a szereplő ezt hozza elő; ne fedd fel előre, csak ami már elhangzott):\n'+ev.brief]:[];})(),
      ...(conv&&w.storyThreads?w.storyThreads.shownIn(conv.id,cid).map(x=>'A JELENETBEN FOLYÓ TÖRTÉNET (a szereplő hozza elő; ne fedd fel előre, csak ami már elhangzott):\n'+x.brief):[]),
      `JELENET: ${channel==='phone'?'telefonos beszélgetés':here?.path||here?.name||'ismeretlen hely'}, ${k.weekday} ${k.slot}.`,...(recent?['A BESZÉLGETÉS VÉGE:\n'+recent]:[]),
      ...(rest?['PALOR SZAVAI VAGY MOZDULATA UGYANEBBEN AZ ÜZENETBEN: '+rest]:[]),
      (description?'A KÉRT LEÍRÁS: ':'A JÁTÉKOS UTASÍTÁSA: ')+directive].join('\n\n');
    token?.check();
    let out=await w.ask(system+visitGrounding(visitSetting),user,900);
    token?.check();
    if(out?.__truncated)out={answer:partialJsonString(out.raw,'answer')||''};
    const answer=clip(String(out?.answer??'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,''),2000);
    if(!answer)throw fail('The narrator did not answer. Try again.',502);
    const narrationId=randomUUID();
    run('INSERT INTO play_narrations(id,conversation_id,character_id,question,answer,created_at,kind,after_reply_id) VALUES(?,?,?,?,?,?,?,?)',narrationId,conv?.id||null,cid,directive,answer,iso(),kind,conv?narratorAnchor(conv.id)?.id||null:null);
    if(!description&&Array.isArray(out?.proposed_facts))w.factGate.stage('narrator',narrationId,out.proposed_facts);
    return {kind,question:directive,answer};
  }
  // ---- scene guests (owner, 2026-11-18) ----------------------------------------------------
  // A brand-new man may join an in-person 1:1 scene (an intimate one too). He lives only in this
  // conversation: no character record, no folder, no canon. The owner may save him as a real
  // character with one click. Owner policy: every character is male; the invented guest is checked
  // like a new profile. His lines are stored as character lines with speaker "guest:<id>".
  // A profile picture is made at once with OpenAI (paid, one attempt, never retried), kept outside
  // OneDrive until the guest is saved.
  db.exec('CREATE TABLE IF NOT EXISTS play_guests(id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,name TEXT NOT NULL,description TEXT NOT NULL,image_file TEXT,image_status TEXT NOT NULL,image_note TEXT,saved_character_id TEXT,left_at TEXT,created_at TEXT NOT NULL)');
  // Three pictures (owner, 2026-11-24): dressed, shirtless and a lower-abdomen intimate crop; the
  // owner can decide whether to keep him; the play screen shows the intimate one when the scene
  // is intimate. Same face is the aim, not a guarantee.
  if(!all('PRAGMA table_info(play_guests)').some(c=>c.name==='bare_file'))db.exec('ALTER TABLE play_guests ADD COLUMN bare_file TEXT;ALTER TABLE play_guests ADD COLUMN bare_status TEXT;');
  if(!all('PRAGMA table_info(play_guests)').some(c=>c.name==='intimate_file'))db.exec('ALTER TABLE play_guests ADD COLUMN intimate_file TEXT;ALTER TABLE play_guests ADD COLUMN intimate_status TEXT;');
  if(!all('PRAGMA table_info(play_guests)').some(c=>c.name==='portrait_prompt'))db.exec('ALTER TABLE play_guests ADD COLUMN portrait_prompt TEXT');
  // Framing as the avatars' intimate figures (owner 2026-11-18): vertical 2:3, from just above the
  // head to just below the navel, nothing below the waist in the frame, natural pose, his setting
  // behind him. The dressed picture uses the same frame, so the shirtless edit lines up with it.
  const GUEST_FRAMING='Framing: vertical 2:3, from a small margin above the head down to the waist, just below the navel; the picture ends there and nothing below the waist is in the frame (no waistband, belt or trousers visible). Pose: natural and relaxed, upper body facing the viewer with a slight three-quarter turn, shoulders relaxed, arms relaxed. A real background of his setting behind him, softly out of focus. Camera at chest height, sharp focus.';
  const GUEST_INTIMATE_FRAMING='Framing: vertical 2:3 portrait, from a small margin above the entire head down to the lower abdomen, well below the navel, showing the natural lower belly and iliac creases. Keep the pelvis and genitals outside the bottom edge. No waistband, belt, trousers, underwear or other clothing edge visible; any clothing stays below the frame. Relaxed standing pose, arms at his sides, a real background of his setting softly out of focus.';
  const GUEST_IMAGE_MODEL='gpt-image-2',MAX_GUESTS=2;
  // Is the scene's generated text intimate right now? (owner 2026-11-18: the content decides, not
  // the conversation mode). The reply's own flag when it gave one, else the wording of the last
  // lines. Only switches the guest picture shown; nothing else depends on it.
  if(!all('PRAGMA table_info(play_line_meta)').some(c=>c.name==='intimate'))db.exec('ALTER TABLE play_line_meta ADD COLUMN intimate INTEGER');
  if(!all('PRAGMA table_info(play_line_meta)').some(c=>c.name==='sex_active'))db.exec('ALTER TABLE play_line_meta ADD COLUMN sex_active INTEGER');
  const INTIMATE_WORDS=/(fasz|vessz[őo]|farká|farok|dug(ok|om|ja|lak|ás)|basz|szop|kúr|kefél|meztelen|pucér|mellbimb|ánusz|segg|ondó|elélvez|nyög|lökés|merevedés|pénisz|herék|heréi|csikló|szex|ágyék|lágyék|levetk|vetkőz|naked|nude|cock|fuck)/iu;
  function intimateNow(convId){
    const flag=one("SELECT m.intimate FROM active_play_lines l JOIN play_line_meta m ON m.line_id=l.id WHERE l.conversation_id=? AND l.speaker='character' ORDER BY l.rowid DESC LIMIT 1",convId)?.intimate;
    if(flag===0||flag===1)return flag===1;
    return all('SELECT text FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 3',convId).some(l=>INTIMATE_WORDS.test(l.text));
  }
  function everydayOpenAI(conv,text,history,explicit){
    return w.everydayOpenAI()&&!explicit&&!INTIMATE_WORDS.test(text)
      &&!(conv&&intimateNow(conv.id))
      &&!history.some(line=>['undress','sex','after'].includes(line.beat)||['nudity','sexual_activity'].some(level=>level===line.media?.level||level===line.scene?.level)||INTIMATE_WORDS.test(line.text));
  }
  const guestsOf=convId=>all('SELECT id,name,description,image_status,image_note,bare_status,intimate_status,saved_character_id FROM play_guests WHERE conversation_id=? AND left_at IS NULL ORDER BY created_at,rowid',convId);
  const guestDir=()=>path.join(dataDir,'play-guests');
  const isGuestLine=l=>typeof l?.speaker_id==='string'&&l.speaker_id.startsWith('guest:');
  const plainText=s=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,'').replace(/\s+/g,' ').trim();
  const guestView=g=>({id:g.id,name:g.name,description:g.description,image:g.image_status,bare:g.bare_status||'off',intimate:g.intimate_status||'off',...(g.image_note&&(g.image_status==='failed'||g.bare_status==='failed'||g.intimate_status==='failed')?{image_note:g.image_note}:{}),saved:!!g.saved_character_id});
  async function addGuest(body){
    checkIds(body,['conversation_id']);
    const hint=body.hint===undefined||body.hint===null?'':plainText(body.hint);if(hint.length>300)throw fail('A leírás legfeljebb 300 karakteres lehet.');
    const conv=one('SELECT * FROM play_conversations WHERE id=?',body.conversation_id||'');if(!conv)throw fail('Conversation not found',404);
    if(conv.status!=='open')throw fail('This conversation has ended.',409);
    if(conv.channel!=='in_person'||conv.mode==='group')throw fail('Új szereplő csak személyes, kettes jelenethez csatlakozhat.',409);
    if(guestsOf(conv.id).length>=MAX_GUESTS)throw fail('Egy jelenetben legfeljebb két új szereplő lehet.',409);
    const lock='guest:'+conv.id;if(inFlight.has(lock)||inFlight.has(conv.id))throw fail('Épp történik valami a jelenetben. Várj egy kicsit.',409);
    inFlight.add(lock);
    try{
      const c=one('SELECT id,name FROM characters WHERE id=?',conv.character_id),here=currentNode(await tree()),k=clock();
      const recent=lines(conv.id).slice(-8).map(l=>(l.speaker==='palor'?'Palor':l.speaker_name||c.name)+': '+l.text).join('\n');
      // Existing characters' names are taken too: a guest must never pass for one of them.
      const taken=[...new Set(['Palor',c.name,...guestsOf(conv.id).map(g=>g.name),...all('SELECT name FROM characters').map(r=>r.name)])];
      const system='Egy élő világban játszódó játék folyamatban lévő jelenetéhez kitalálsz egy új, ideiglenes mellékszereplőt, aki most csatlakozik. Mindig felnőtt férfi (hím), soha nem nő. Magyar környezet, hihető, konkrét figura, a jelenethez és a helyszínhez illik. Válaszolj magyarul. '
        +'Csak JSON: {"name":"keresztnév vagy rövid megnevezés (pl. Bence vagy Idegen vadász)","description":"3–5 mondat: kora, testalkata, arca, haja, ruházata, kisugárzása, és miért van itt most","portrait":"angol nyelvű, részletes leírás a profilképéhez: a külseje (arc, haj, testalkat, ruházat) és a mögötte lévő, a helyszínhez illő háttér; a képkivágást a program adja meg"}';
      const user=[`HELYSZÍN: ${here?.path||here?.name||'ismeretlen hely'}, ${k.weekday} ${k.slot}.`,`A JELENETBEN MÁR OTT VAN: Palor és ${c.name}.`,...(recent?['A BESZÉLGETÉS VÉGE:\n'+recent]:[]),...(hint?['A JÁTÉKOS KÉRÉSE AZ ÚJ SZEREPLŐRŐL: '+hint]:[]),'Ezeket a neveket ne használd: '+taken.join(', ')+'.'].join('\n\n');
      const venue=visitSettingAt(here);
      const guestOutfit=venue?.naturist?' Az új vendég rövid fürdőnadrágban, fedetlen felsőtesttel érkezik.':'';
      let out=await w.ask(system+visitGrounding(venue)+guestOutfit,user,700);if(out?.__truncated)out={};
      const name=clip(plainText(out?.name),60),description=clip(plainText(out?.description),1200),portrait=clip(plainText(out?.portrait),1500);
      if(!name||!description)throw fail('Nem sikerült új szereplőt kitalálni. Próbáld újra.',502);
      if(taken.some(n=>n.toLocaleLowerCase('hu')===name.toLocaleLowerCase('hu')))throw fail('A kitalált név foglalt. Próbáld újra.',409);
      try{characterPolicy?.assertProfile?.({name,biography:'Nem: férfi. '+description,appearance:description},{create:true});}catch{throw fail('A kitalált szereplő nem felelt meg a szereplő-szabálynak (csak férfi lehet). Próbáld újra.',409);}
      const gid=randomUUID(),wantImage=body.portrait===true&&playSettings().guest_image_provider!=='sogni';
      run('INSERT INTO play_guests(id,conversation_id,name,description,image_status,bare_status,intimate_status,portrait_prompt,created_at) VALUES(?,?,?,?,?,?,?,?,?)',gid,conv.id,name,description,wantImage?'pending':'off',wantImage?'pending':'off',wantImage?'pending':'off',portrait||null,iso());
      if(wantImage)guestPortrait(gid,portrait||description).catch(()=>failPendingGuestPictures(gid));
      return conversationView(conv.id);
    }finally{inFlight.delete(lock);}
  }
  // One OpenAI picture call: never retried (it may have been billed). Returns {bytes,tokens} or
  // {error:'Hungarian reason'}.
  async function openaiPicture(url,payload){
    const key=process.env.OPENAI_API_KEY;if(!key)return {error:'Nincs beállítva OpenAI-kulcs.'};
    try{characterPolicy?.assertPrompt?.(payload.prompt);}catch{return {error:'A képleírás nem felelt meg a szereplő-szabálynak.'};}
    let response;
    try{response=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload)});}
    catch{return {error:'A kapcsolat megszakadt; lehet, hogy a próbálkozás díjat számolt fel. Nem próbálom újra.'};}
    if(!response.ok){await response.body?.cancel?.().catch(()=>{});return {error:'Az OpenAI elutasította (HTTP '+response.status+'). Nem próbálom újra.'};}
    try{
      const raw=await response.json(),b64=raw?.data?.[0]?.b64_json;
      if(typeof b64!=='string'||!b64.length||b64.length>20*1024*1024||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))throw Error();
      const bytes=Buffer.from(b64,'base64');if(!(bytes[0]===0xff&&bytes[1]===0xd8)&&!(bytes[0]===0x89&&bytes[1]===0x50))throw Error();
      return {bytes,tokens:Number.isSafeInteger(raw.usage?.total_tokens)?raw.usage.total_tokens:null};
    }catch{return {error:'A kapott kép nem volt olvasható.'};}
  }
  async function keepPicture(gid,suffix,bytes){
    await fs.mkdir(guestDir(),{recursive:true});const file=gid+suffix+(bytes[0]===0xff?'.jpg':'.png');
    await fs.writeFile(path.join(guestDir(),file),bytes,{flag:'wx'});return file;
  }
  async function guestPortrait(gid,prompt){
    const note=[];const set=(sql,...args)=>run(sql,...args,gid);
    const dressed=await openaiPicture('https://api.openai.com/v1/images/generations',{model:GUEST_IMAGE_MODEL,prompt:'Photorealistic photograph of one adult man, fully clothed in his everyday clothes. '+GUEST_FRAMING+' '+prompt,n:1,size:'1024x1536',quality:'medium',output_format:'jpeg'});
    if(dressed.error)return set("UPDATE play_guests SET image_status='failed',bare_status='failed',intimate_status='failed',image_note=? WHERE id=?",dressed.error);
    const file=await keepPicture(gid,'-'+Date.now(),dressed.bytes);note.push('felöltözött: OpenAI '+GUEST_IMAGE_MODEL+(dressed.tokens?', '+dressed.tokens+' token':''));
    set("UPDATE play_guests SET image_status='done',image_file=?,image_note=? WHERE id=?",file,note.join('; '));
    const bareBytes=await guestShirtless(gid,dressed.bytes,note);
    if(bareBytes)await guestIntimate(gid,bareBytes,note);
    else set("UPDATE play_guests SET intimate_status='failed' WHERE id=?");
  }
  // The shirtless version is an edit of the dressed picture, so it stays the same man.
  async function guestShirtless(gid,dressedBytes,note=[]){
    const set=(sql,...args)=>run(sql,...args,gid);
    const bare=await openaiPicture('https://api.openai.com/v1/images/edits',{model:GUEST_IMAGE_MODEL,prompt:'Edit this photo: the same adult man with the same face, hair, skin, body build, expression and the same background, now shirtless (bare upper body, no shirt). '+GUEST_FRAMING+' Calm, natural and non-sexual. Photorealistic.',images:[{image_url:'data:'+(dressedBytes[0]===0xff?'image/jpeg':'image/png')+';base64,'+dressedBytes.toString('base64')}],n:1,size:'1024x1536',quality:'medium',output_format:'jpeg'});
    if(bare.error){note.push('félmeztelen: '+bare.error);set("UPDATE play_guests SET bare_status='failed',image_note=? WHERE id=?",note.join('; '));return null;}
    const bareFile=await keepPicture(gid,'-felmeztelen-'+Date.now(),bare.bytes);note.push('félmeztelen: OpenAI '+GUEST_IMAGE_MODEL+(bare.tokens?', '+bare.tokens+' token':''));
    set("UPDATE play_guests SET bare_status='done',bare_file=?,image_note=? WHERE id=?",bareFile,note.join('; '));
    return bare.bytes;
  }
  async function guestIntimate(gid,sourceBytes,note=[]){
    const picture=await openaiPicture('https://api.openai.com/v1/images/edits',{model:GUEST_IMAGE_MODEL,prompt:'Edit this photo: preserve the same adult man, facial identity, age, hair, skin, body proportions, body hair, expression and background. Bare upper body, natural non-sexual portrait. Extend the framing to show his lower abdomen without changing his build or adding muscles. '+GUEST_INTIMATE_FRAMING,images:[{image_url:'data:'+(sourceBytes[0]===0xff?'image/jpeg':'image/png')+';base64,'+sourceBytes.toString('base64')}],n:1,size:'1024x1536',quality:'medium',output_format:'jpeg'});
    if(picture.error){note.push('intim: '+picture.error);run("UPDATE play_guests SET intimate_status='failed',image_note=? WHERE id=?",note.join('; '),gid);return;}
    const file=await keepPicture(gid,'-intim-'+Date.now(),picture.bytes);note.push('intim: OpenAI '+GUEST_IMAGE_MODEL+(picture.tokens?', '+picture.tokens+' token':''));
    run("UPDATE play_guests SET intimate_status='done',intimate_file=?,image_note=? WHERE id=?",file,note.join('; '),gid);
  }
  function failPendingGuestPictures(gid){run("UPDATE play_guests SET image_status=CASE WHEN image_status='pending' THEN 'failed' ELSE image_status END,bare_status=CASE WHEN bare_status='pending' THEN 'failed' ELSE bare_status END,intimate_status=CASE WHEN intimate_status='pending' THEN 'failed' ELSE intimate_status END WHERE id=?",gid);}
  // The owner's click: new dressed, shirtless and intimate pictures (e.g. after the framing changed).
  // Three paid calls; the earlier files stay in the guest folder, the new ones are shown.
  function renewPictures(gid){
    if(playSettings().guest_image_provider==='sogni')throw fail('A Sogni-portréhoz nyisd meg a külön képkérést és hagyd jóvá a becslést.',409);
    const g=guestRow(gid);if(g.left_at)throw fail('Ez a vendégszereplő már elment.',409);
    if(g.image_status==='pending'||g.bare_status==='pending'||g.intimate_status==='pending')return conversationView(g.conversation_id);
    run("UPDATE play_guests SET image_status='pending',bare_status='pending',intimate_status='pending' WHERE id=?",g.id);
    guestPortrait(g.id,g.portrait_prompt||g.description).catch(()=>failPendingGuestPictures(g.id));
    return conversationView(g.conversation_id);
  }
  // The owner's click (2026-11-18): a guest who has a dressed picture but no shirtless one (made
  // before that feature, or the edit failed) gets one now. One paid call, never automatic.
  async function addShirtless(gid){
    if(playSettings().guest_image_provider==='sogni')throw fail('A Sogni-portréhoz nem indul automatikus OpenAI-szerkesztés. Válassz külön szolgáltatót ehhez a képhez.',409);
    const g=guestRow(gid);if(g.left_at)throw fail('Ez a vendégszereplő már elment.',409);
    if(g.image_status!=='done'||!g.image_file)throw fail('Előbb felöltözött profilkép kell.',409);
    if(g.bare_status==='done'||g.bare_status==='pending')return conversationView(g.conversation_id);
    const bytes=await fs.readFile(path.join(guestDir(),path.basename(g.image_file)));
    run("UPDATE play_guests SET bare_status='pending' WHERE id=?",g.id);
    guestShirtless(g.id,bytes,g.image_note?[g.image_note]:[]).catch(()=>run("UPDATE play_guests SET bare_status='failed' WHERE id=? AND bare_status='pending'",g.id));
    return conversationView(g.conversation_id);
  }
  async function addIntimate(gid){
    if(playSettings().guest_image_provider==='sogni')throw fail('A Sogni-portréhoz nem indul automatikus OpenAI-szerkesztés.',409);
    const g=guestRow(gid);if(g.left_at)throw fail('Ez a vendégszereplő már elment.',409);
    if(g.image_status==='pending'||g.bare_status==='pending'||g.intimate_status==='pending'||g.intimate_status==='done')return conversationView(g.conversation_id);
    if(g.bare_status!=='done'||!g.bare_file)throw fail('Előbb félmeztelen kép kell.',409);
    const bytes=await fs.readFile(path.join(guestDir(),path.basename(g.bare_file)));
    run("UPDATE play_guests SET intimate_status='pending' WHERE id=?",gid);
    guestIntimate(gid,bytes,g.image_note?[g.image_note]:[]).catch(()=>failPendingGuestPictures(gid));
    return conversationView(g.conversation_id);
  }
  function guestRow(gid){const g=one('SELECT * FROM play_guests WHERE id=?',gid);if(!g)throw fail('Nincs ilyen vendégszereplő.',404);return g;}
  function leaveGuest(gid){
    const g=guestRow(gid);
    run('UPDATE play_guests SET left_at=COALESCE(left_at,?) WHERE id=?',iso(),g.id);
    const c=one('SELECT memo_json FROM play_conversations WHERE id=?',g.conversation_id);
    const memo=JSON.parse(c?.memo_json||'{}'),id='guest:'+gid;
    const b=memo.body;
    if(b)memo.body={...b,position:'',owner:null,people:b.people.filter(p=>p.id!==id).map(p=>({...p,relative:'',distance:'',facing:''})),acts:b.acts.filter(a=>a.by!==id&&a.to!==id)};
    run('UPDATE play_conversations SET memo_json=? WHERE id=?',JSON.stringify({...memo,visual:null,scene_label:null}),g.conversation_id);
    return conversationView(g.conversation_id);
  }
  // Saved by the owner's click: a real character (male by policy), with the guest's description as
  // working appearance text (not canon). The portrait is copied into his new character folder and
  // shows up in the gallery after the next library scan.
  async function saveGuest(gid){
    const g=guestRow(gid);if(g.saved_character_id)return conversationView(g.conversation_id);
    if([g.image_status,g.bare_status,g.intimate_status].includes('pending'))throw fail('Várd meg, amíg elkészülnek a képei.',409);
    if(one('SELECT 1 FROM characters WHERE lower(trim(name))=lower(trim(?))',g.name))throw fail('Már van ilyen nevű szereplő: '+g.name+'.',409);
    const cid=randomUUID();
    transaction(()=>{run('INSERT INTO characters(id,name,biography,appearance,created_at) VALUES(?,?,?,?,?)',cid,g.name,'Nem: férfi.',g.description,iso());run('UPDATE play_guests SET saved_character_id=? WHERE id=?',cid,g.id);});
    const pictures=[];
    const files=[[g.image_file,'profilkép',g.image_status],[g.bare_file,'félmeztelen',g.bare_status],[g.intimate_file,'intim',g.intimate_status]].filter(([f,,status])=>f&&status==='done');
    if(root&&files.length&&!/[\\/:*?"<>|\u0000-\u001f]|^[. ]|[. ]$/.test(g.name)){
      try{const dir=path.join(root,'10_CHARACTERS',g.name),realRoot=await fs.realpath(root);await fs.mkdir(dir,{recursive:true});const realDir=await fs.realpath(dir);
        if(realDir.startsWith(realRoot+path.sep)){
          for(const [f,label] of files){const target=path.join(realDir,g.name+' - '+label+' - '+localDay(now())+path.extname(f));
            try{await fs.copyFile(path.join(guestDir(),f),target,fs.constants?.COPYFILE_EXCL??1);pictures.push(path.basename(target));}catch{}}
          run('INSERT INTO sorted_folders VALUES(?,?) ON CONFLICT(folder) DO NOTHING',path.join('10_CHARACTERS',g.name),cid);}}catch{}
    }
    return {...conversationView(g.conversation_id),saved:{character_id:cid,name:g.name,picture:pictures[0]||null,pictures}};
  }
  // An early local draft is safe only when the leading JSON reply has
  // actually closed. A trailing escape or a quote in dialogue is not a close.
  function replyWatcher(onReply,preview=false){
    if(!onReply)return {};
    let shown=0;
    return {onText:raw=>{
      if(preview&&/^\s*\{\s*"reply"\s*:\s*"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/.test(raw)){
        const r=partialJsonString(raw,'reply');
        preview=false;
        if(r?.trim()&&r.length<=1500){
          shown=r.length;
          onReply(plainText(r),null,null,null,true);
          return;
        }
      }
      const r=partialJsonString(raw,'reply');
      if(r&&r.length>shown){shown=r.length;onReply(r.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ').slice(0,1500));}
    }};
  }
  // The order the reply's lines were stored in: the addressed guest answers first.
  const guestFirst2=(guestLines,addressed)=>guestLines.length>0&&addressed.length>0;
  function lastIntimacyDirections(cid,groupIds=null){
    const row=one(`SELECT json_extract(memo_json,'$.intimacy_arc.directions') cues FROM play_conversations c
      WHERE status='closed' AND rewound_at IS NULL AND channel='in_person'
        AND CASE WHEN json_valid(memo_json) THEN json_type(memo_json,'$.intimacy_arc.directions') END='array'
        AND ${groupIds?`mode='group' AND json_array_length(participants_json)=? AND NOT EXISTS(
          SELECT 1 FROM json_each(c.participants_json) WHERE value NOT IN (SELECT value FROM json_each(?)))`:`mode<>'group' AND character_id=?
          AND NOT EXISTS(SELECT 1 FROM play_guests WHERE conversation_id=c.id)`}
      ORDER BY closed_at DESC,rowid DESC LIMIT 1`,...(groupIds?[groupIds.length,JSON.stringify(groupIds)]:[cid]));
    return row?.cues?JSON.parse(row.cues):[];
  }
  function nearbyRooms(here,actor){
    const nodes=treeCache.nodes;
    return roomTargets({here,nodes,byId:treeCache.byId,network:()=>doorNetwork(nodes),
      allowed:node=>schedules.locationAllowed(actor.id,node.location_id)&&keepInWardrobe(actor,node.location_id)===node.location_id});
  }
  // The pending answer was generated against a projected arrival. Publish
  // the trip only in the same transaction as the successful reply.
  function moveOnAnswer(room,source,actor,conv,at,advanceTime){
    const state=playState(),current=currentNode(treeCache.nodes);
    const last=one('SELECT id,speaker FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',conv.id);
    if(current?.id!==source.id||!pendingRoom({room_offer:room},current,last,{day:clock().day,ms:+now()})||
        !isHere(actor.id,current)||guestsOf(conv.id).length||
        !nearbyRooms(current,actor).some(r=>r.id===room.id&&r.location_id===room.location_id&&r.label===room.label))
      throw fail('Közben megváltozott a meghívás vagy a helyszín. Maradtatok az eredeti helyen.',409);
    const visits=roomLife.depart(state,current,room.location_id,positions(),[actor.id]);
    const aid=randomUUID(),when=new Date(+now()+(advanceTime?room.minutes:0)*60000);
    run("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)",
      aid,actor.id,room.location_id,worldDayAt(when),SLOTS[slotIndexAt(when)].id,at);
    run('INSERT INTO play_appointment_sources VALUES(?,?,?)',aid,'together',at);
    const recent=[room.id,...(state.recent||[]).filter(id=>id!==room.id)].slice(0,6);
    savePlayState({...state,room_visits:visits,companion:null,discovery:null,node_id:room.id,previous_id:current.id,
      street_meet:null,street_chats:null,roadside:null,recent,updated_at:at});
    return {aid,source:current.id,destination:room.id,source_location:current.location_id,destination_location:room.location_id,shower:!!room.shower,
      previous_id:state.previous_id,recent:state.recent,visits:state.room_visits,at};
  }
  function replayRoomMove(move,view){
    const node=currentNode(treeCache.nodes);
    if(!node||node.location_id!==view.location_id)return null;
    const undo=node.id===move.source&&node.location_id===move.source_location;
    if(!undo&&(node.id!==move.destination||node.location_id!==move.destination_location))return null;
    return {node_id:node.id,from_id:undo?move.destination:move.source,label:node.short_name||node.name,
      shower:!undo&&move.shower,...(undo?{undo:true}:{})};
  }
  function undoRoomMove(move,conv){
    const s=playState(),origin=treeCache.byId.get(move.source);
    if(s.node_id!==move.destination||s.updated_at!==move.at||conv.location_id!==move.destination_location||
       !origin||origin.location_id!==move.source_location||origin.archived||origin.placed===false)
      throw fail('Azóta megváltozott a helyszín. A közös átmenetel már nem vonható vissza.',409);
    run("UPDATE play_appointments SET status='withdrawn' WHERE id=? AND character_id=? AND status='accepted'",move.aid,conv.character_id);
    run('UPDATE play_conversations SET location_id=? WHERE id=?',origin.location_id,conv.id);
    savePlayState({...s,node_id:origin.id,previous_id:move.previous_id,recent:move.recent,room_visits:move.visits,updated_at:iso()});
    return {node_id:origin.id,from_id:move.destination,label:origin.short_name||origin.name,shower:false,undo:true};
  }
  async function talkOnce(body,onReply=null,{advanceTime=true,summonNote='',chooseTogether=false,steering='',deferChoices=null,token=null,regenerated=false}={}){
    // opener: Palor just walked up, so the character speaks first (no Palor line).
    const opener=body.opener===true&&!body.conversation_id;
    const silent=!!body.initiative,playerTurn=!opener&&!silent,observing=body.initiative==='observe';
    let text=typeof body.text==='string'?body.text.trim():'';
    // Pace controls inside an intimate scene (2026-11-11): a stage direction from Palor; "stop"
    // also ends the intimate scene, and the character must respect it.
    if(body.pace&&!text)text=PACE_TEXT[body.pace];
    // Palor may show a photo of the two of them; the character sees its description.
    if(body.photo_id!==undefined){
      const shared=(await sharedPhotos(body.character_id||one('SELECT character_id FROM play_conversations WHERE id=?',body.conversation_id??'')?.character_id,200)).find(p=>p.media_id===body.photo_id);
      if(!shared)throw fail('This photo does not show the two of them.',400);
      text=`*Megmutat neked a telefonján egy közös fotót rólatok${shared.description?': '+shared.description:''}*`+(text?' '+text:'');
    }
    // Shared activity (NEXT_GEN 3.7, A2): Palor suggests one; his line is written below once it is checked.
    const activityId=typeof body.activity_id==='string'&&body.activity_id?body.activity_id:null;
    if(activityId&&!text)text='*…*';
    const playerAgreement=body.agreement;
    if(playerTurn&&playerAgreement===undefined&&(!text||text.length>2600))throw fail('Write what Palor says (at most 2000 characters).');
    const pid=w.palor()?.id;if(!pid)throw fail('No character named Palor exists.',409);
    let conv=body.conversation_id?one('SELECT * FROM play_conversations WHERE id=?',body.conversation_id):null;
    if(body.conversation_id&&!conv)throw fail('Conversation not found',404);
    if(conv&&(conv.status!=='open'||conv.rewound_at))throw fail('This conversation has ended.',409);
    if(silent&&conv&&(conv.mode==='group'||conv.channel!=='in_person'))throw fail('Ehhez személyes, kétszemélyes jelenet kell.',409);
    // One open conversation per character and channel (two tabs, or phone and in person):
    // a new start continues the open one instead of opening a second.
    const nodes=await tree(),sourceRoom=sceneNode(currentNode(nodes));
    let here=sourceRoom;
    token?.check();
    if(silent)checkSilentScene(here,[conv?.character_id||body.character_id]);
    if(!conv&&body.character_id){
      const existing=one("SELECT * FROM play_conversations WHERE character_id=? AND channel=? AND status='open' AND rewound_at IS NULL AND mode<>'group' ORDER BY rowid DESC LIMIT 1",body.character_id,body.channel==='phone'?'phone':'in_person');
      if(existing){if(opener)return conversationView(existing.id);conv=existing;}
    }
    const savedConversation=conv;
    conv=conversationAt(conv,here);
    const cid=conv?.character_id||body.character_id;
    const c=w.meetable().find(x=>x.id===cid);if(!c)throw fail('Only characters with a Szellemprofil can talk in Play mode for now.',409);
    const chapter=weekend.prepare(body,savedConversation);
    const gesture=closeness.select(body,savedConversation,[cid],here?.location_id);
    const wagerDate=body.wager_date===undefined?null:wagerDates.prepare(body,conv,
      savedConversation&&savedConversation.mode!=='group'&&sideGameView(savedConversation,groupMemoOf(savedConversation)).side_game,nodes);
    const canDiscussAgreement=!silent&&!body.pace&&!body.intimate&&!activityId&&!body.photo_id&&agreementOpportunity(cid,conv);
    if(playerAgreement!==undefined){
      if(!conv||opener||!canDiscussAgreement)throw fail('Ezt most kettesben, egy intim alkalom után tudjátok megbeszélni.',409);
      text=playerAgreementLine(agreements.view(cid),playerAgreement);
      if(['accept','decline','end'].includes(playerAgreement.action)){
        transaction(()=>{
          const lineId=randomUUID(),at=iso();
          run('INSERT INTO play_lines VALUES(?,?,?,?,?)',lineId,conv.id,'palor',text,at);
          if(conv.channel==='in_person'){
            const memo=JSON.parse(conv.memo_json||'null');
            saveLineFrame(run,lineId,{
              members:[cid],palor_id:w.palor()?.id,guests:guestsOf(conv.id).map(g=>'guest:'+g.id),
              here,k:clock(),visual:visualView(conv,[cid],here),body:memo?.body,scene_state:memo?.scene_state
            });
          }
          recordSpeech(lineId,at,{partner:c.name,partner_id:cid,channel:conv.channel,agreement:playerAgreement.action},[],text);
          agreements.recordTurn({cid,conversationId:conv.id,playerAction:playerAgreement,playerLineId:lineId,at});
          const hadIntimateFlag=!!one('SELECT 1 FROM play_conversation_flags WHERE conversation_id=?',conv.id);
          turnRevisions.record(lineId,conv.id,{palor_text:null,memo_json:conv.memo_json,mode:conv.mode,had_intimate_flag:hadIntimateFlag,line_ids:[lineId]});
        });
        return conversationView(conv.id);
      }
    }
    // Intimate mode: only in person, only when the owner switch and the relationship allow
    // it. It routes the explicit profile fields into this one conversation.
    const stage=(conv?.channel||body.channel)==='phone'?intimacyStage(cid):dialogueStage();
    if(body.pace&&conv?.mode!=='intimate')throw fail('Pace controls work inside an intimate scene.',409);
    const channel=conv?.channel||(body.channel==='phone'?'phone':'in_person');
    const guests=conv&&channel==='in_person'?guestsOf(conv.id):[];
    const sourceMemo=(()=>{try{return JSON.parse(conv?.memo_json||'null');}catch{return null;}})();
    const roomEligible=channel==='in_person'&&conv?.mode!=='group'&&!guests.length&&!summonNote&&!chooseTogether&&
      !chapter&&!gesture&&!wagerDate&&!activityId&&!playerAgreement&&!body.photo_id&&!body.pace&&!steering&&
      !observing&&!sourceMemo?.side_game&&!isIntimacyStop(text);
    const history=conv?lines(conv.id):[];
    const pending=roomEligible&&playerTurn&&conv&&conv===savedConversation&&pendingRoom(sourceMemo,here,history.at(-1),{day:clock().day,ms:+now()});
    const targets=roomEligible?nearbyRooms(here,c):[];
    const room=pending&&isHere(cid,here)?acceptedRoom(pending,text,targets):null;
    const roomIntimacy=!!room&&(room.shower||room.intimate)&&stage==='intimate'&&adultCastMember(cid,c.profile,clock().day);
    if(room){
      here=treeCache.byId.get(room.id);
      const arrived=arrivalMemo(sourceMemo,room,here,[{id:pid,name:'Palor'},c],iso());
      conv={...conv,location_id:here.location_id,memo_json:JSON.stringify(arrived)};
    }
    const memo=room?groupMemoOf(conv):sourceMemo;
    const visibleSignal=opener&&channel==='in_person'&&!guests.length?initiatives.visible(here):null;
    const localEvent=visibleSignal?.kind==='signal_partner'&&visibleSignal.actor_id===cid?
      {id:visibleSignal.id,kind:visibleSignal.kind,current:true,state:'observed',
        hint:'Palor ezt látta az imént. '+visibleSignal.text+' Az intés okát és a privát előzményeket ne fedd fel, és ne találj ki magyarázatot.'}:
      !room&&channel==='in_person'&&!guests.length?initiatives.forTalk(cid,here?.location_id,[cid],memo?.visit_plans?.[cid]?.initiative_id,playerTurn?text:null):null;
    const desire=localEvent?.kind==='intimacy';
    const quiet=gesture?.action?.kind==='quiet';
    const stopping=quiet||body.pace==='stop'||(conv?.mode==='intimate'||desire)&&isIntimacyStop(text)||
      desire&&['offered','accepted'].includes(localEvent.state)&&desireRefusal(text);
    const intimate=!stopping&&(conv?.mode==='intimate'||body.intimate===true||roomIntimacy);
    if(intimate&&(stage!=='intimate'||(conv?.channel||body.channel)==='phone'))throw fail('This closeness is not open between them yet.',409);
    const k=clock();
    const visitSetting=channel==='in_person'?visitSettingAt(here):null;
    // Light presence check (positions only): the full place view also loads figures and
    // stand-in pictures for everyone there, which a talk never needs.
    if(channel==='in_person'&&!conv&&!silent&&!isHere(cid,here))throw fail('He is not here right now.',409);
    // A2: only in person, in an ordinary talk, and only an activity that fits here and now (A1).
    let activity=null;
    if(activityId){
      if(channel!=='in_person'||opener||body.pace||intimate)throw fail('Közös tevékenységet csak személyesen, hétköznapi beszélgetésben lehet javasolni.',409);
      const a=(await availableActivities(cid)).activities.find(x=>x.id===activityId);if(!a)throw fail('Ez a tevékenység itt és most nem érhető el.',409);
      const invited=body.accept_activity===true;
      if(invited){
        const active=conv&&encounterOptions(conv,groupMemoOf(conv)).encounter?.activity;
        if(!active?.invited||active.id!==a.id)throw fail('Ez a meghívás már nem aktuális.',409);
      }
      activity={...a,invited,hint:activityCatalogue.read().activities.find(x=>x.id===a.id)?.hint||''};
      text=invited?'Benne vagyok, csináljuk!':`*${a.label}?*`+(typeof body.text==='string'&&body.text.trim()?' '+body.text.trim().slice(0,400):'');
    }
    const offered=playerTurn?speechOffers(conv,history,body,{phone:channel==='phone'}):[];
    const useOpenAI=everydayOpenAI(conv,text,history,intimate||stopping||body.photo_id||canDiscussAgreement);
    const purpose=useOpenAI?'openai-dialogue':'play';
    const note=one('SELECT description FROM relationships WHERE source_id=? AND target_id=?',cid,pid)?.description||'';
    const level=w.levelOf(cid,pid);
    const today=all(`SELECT title,summary,payload_json,${EVENT_CORRECTION} FROM world_events
      WHERE json_type(payload_json,'$.private_life') IS NULL AND rewound_at IS NULL AND world_day=? AND status IN ('applied','accepted')
      AND EXISTS(SELECT 1 FROM json_each(payload_json,'$.character_ids') WHERE value=?) ORDER BY rowid`,k.day,cid)
      .filter(row=>!eventPositions(row).separate).map(({title,summary})=>({title,summary}));
    // Scene beats the reply may reach: everyday talk, flirt and a kiss in an ordinary
    // conversation (not when the stage is closed); undressing, sex and afterwards only once the
    // conversation became an intimate scene.
    const beats=stage==='none'?['talk']:intimate?BEATS:BEATS.slice(0,3);
    const where=channel==='phone'?'telefonon (üzenetváltás)':`itt: ${here?.path||here?.name||'ismeretlen hely'}${here?` (${KIND_LABEL[kindOf(here)]})`:''}`;
    // Long talk: ask the reply to refresh a short running summary every few turns (no extra call).
    // memo_json also carries the scene state ({scene}) since 2026-11-15, so a memo without text
    // is not yet a summary.
    const delegated=channel==='in_person'&&!guests.length&&!stopping&&!observing&&
      (body.initiative==='lead'||memo?.scene_control?.mode==='partner');
    const coveredIntimacy=!!memo?.intimacy_arc?.continuity?.packs?.length&&intimate;
    const recentDialogue=dialogueWindow(history,memo,coveredIntimacy);
    const omitted=history.length-recentDialogue.length;
    // The limit is measured in exchanges and characters. Silent exchanges
    // may contain just one line, guests may speak several times per turn.
    const nearLimit=history.length>=MEMO_FROM||history.filter(l=>l.speaker==='palor'||l.turn_start).length>=9||
      history.reduce((n,l)=>n+l.text.length,0)>=14500;
    const covered=memo?.text&&Number.isInteger(memo.lines)?memo.lines:0;
    const wantMemo=!coveredIntimacy&&(omitted>covered||nearLimit&&(!covered||history.length-covered>=6));
    const dialogueLine=l=>(l.speaker==='palor'?'Palor':isGuestLine(l)?l.speaker_name:c.name)+': '+l.text;
    // Anti-repeat (2026-11-15): his own last replies, quoted back as phrases not to reuse; a long
    // monotonous scene otherwise makes the model rotate the same few sentences.
    const ownLast=history.filter(l=>l.speaker!=='palor'&&!isGuestLine(l)).slice(-4);
    // Keep short catchphrases together as explicit examples. Longer replies
    // are already present verbatim in the transcript unless the window moved.
    const echoes=delegated?[]:ownLast.filter(l=>l.text.length<=60||!recentDialogue.includes(l)).map(l=>'- '+clip(l.text,180));
    // Talk-wide tics (2026-11-24): his and each guest's formulas across this whole scene.
    const ownReplies=history.filter(l=>l.speaker!=='palor'&&!isGuestLine(l)).map(l=>l.text);
    const rhythm=speechHint(ownReplies);
    const ownTics=[!delegated&&talkTicLine(ownReplies,{min:intimate?2:4}),
      cadenceHint(ownReplies,'',{action:silent||speechMode(c.profile)==='gesture'||memo?.scene_control?.mode==='partner'}),rhythm].filter(Boolean).join('\n');
    const guestVoices=new Map(guests.map(g=>['guest:'+g.id,{name:g.name,own:history.filter(l=>l.speaker_id==='guest:'+g.id).map(l=>l.text)}]));
    // Clarify recent objections regardless of personality.
    const physicalNow=channel==='in_person'&&stage!=='none'&&INTIMATE_WORDS.test([...history.slice(-4).map(l=>l.text),text].join(' '));
    const player=playerTurn&&!body.photo_id?text:'';
    const speech=speechMode(c.profile);
    const wantsSilence=channel==='in_person'&&!stopping&&!guests.length&&
      quietObservation(history,player,observing);
    const restingPair=channel==='in_person'&&!guests.length&&!stopping&&intimate&&
      requestedPause(silent?history.findLast(l=>l.speaker==='palor')?.text:player);
    const gesturesOnly=wantsSilence||speech==='gesture'&&channel==='in_person'&&!guests.length;
    const roommateId=cid===JIWAN?KORNEL:cid===KORNEL?JIWAN:null;
    const topic=channel==='in_person'&&!guests.length&&player&&!useOpenAI&&!room&&!body.pace&&!gesture&&!silent&&!stopping&&!gesturesOnly&&
      !restingPair&&memo?.scene_state?.motives?.[cid]?.kind!=='space'&&(intimate||physicalNow||stage==='intimate')&&adultCastMember(cid,c.profile,k.day)?
      intimateTopic(c.profile,{player,history,roommateName:roommateId?one('SELECT name FROM characters WHERE id=?',roommateId)?.name:null}):'';
    // An imagined encounter or a spoken yes to a move isn't a physical action.
    const actionsOnly=line=>[...line.matchAll(/\*[^*]+\*/gu)].map(m=>m[0]).join(' ');
    const playerMotion=room||topic?actionsOnly(player):player;
    const resistanceNote=physicalNow?yieldingNote(resistanceState(ownReplies)):'';
    // Opening guard (2026-11-23): his last five reply openings across conversations. If one keeps
    // coming back, or is a sentence from his card's typical lines, the prompt says not to open with it.
    // The primary group ID is not a speaker. Even a short repeated phrase can
    // expose another man's private turn after the first participant has left.
    const openerNote=!delegated&&(()=>{try{return openerLine(all(`SELECT l.text FROM active_play_lines l
      JOIN play_conversations c ON c.id=l.conversation_id LEFT JOIN play_line_speaker s ON s.line_id=l.id
      WHERE c.rewound_at IS NULL AND l.speaker='character'
        AND (s.character_id=? OR (s.character_id IS NULL AND c.mode<>'group' AND c.character_id=?))
        AND (?=0 OR c.id=?) ORDER BY l.rowid DESC LIMIT 5`,cid,cid,guests.length,conv?.id||'')
      .map(r=>r.text).reverse(),c.profile?.values?.play_lines?.value,{playerTurn,topic:history.filter(l=>l.speaker==='palor').slice(-4).map(l=>l.text).join(' ')+' '+text});}catch{return '';}})();
    // Guests who joined this scene (owner, 2026-11-18): this reply also writes their lines.
    const threads=w.openThreadsFor(cid,k.day);
    const flowPlan=prepareFlow({memo,initiative:body.initiative||opener,cast:[{id:cid,name:c.name,profile:c.profile,inner:w.inner?.current(cid),lapsed:threads.lapsed,want:w.wants?.aim(cid)},...guests.map(g=>({id:'guest:'+g.id,name:g.name}))],playerText:opener?'':text,history,day:k.day,pace:body.pace||'',channel});
    const visibleCast=clothingCast(visitSetting,[c],guests,conv,channel==='in_person'?here?.location_id:null);
    // prepareClothing knows the actual garments, including venue defaults.
    const arrivingToShower=room?.shower&&roomIntimacy;
    const undressing=arrivingToShower?visibleCast.map(p=>p.id):[];
    const clothingPlan=prepareClothing({memo,cast:visibleCast,playerId:pid,playerText:topic?playerMotion:opener?'':text,channel,undressing});
    const moods=expressionMenu({cast:visibleCast,here,history,memo,channel})(cid);
    // Whom Palor's line names (owner 2026-11-19: the one he speaks to must answer). A name counts
    // with Hungarian endings too ("Feri", "Ferit", "Ferinek").
    // Any part of a name counts (Hungarian names put the family name first), except a part that
    // several people here share.
    const parts=n=>String(n||'').trim().toLocaleLowerCase('hu').split(/[\s-]+/).filter(w=>w.length>=2);
    const sharedParts=(()=>{const seen=new Map();for(const n of [c.name,...guests.map(g=>g.name)])for(const w of new Set(parts(n)))seen.set(w,(seen.get(w)||0)+1);return new Set([...seen].filter(([,k])=>k>1).map(([w])=>w));})();
    const named=n=>!!text&&parts(n).filter(w=>!sharedParts.has(w)).some(w=>new RegExp('(^|[^\\p{L}])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu').test(text));
    const addressed=guests.length&&!opener?guests.filter(g=>named(g.name)):[],mainAddressed=guests.length&&!opener&&named(c.name);
    // Scene state (2026-11-15): one line on where the scene stands, rewritten by every reply so the
    // scene has an arc instead of standing still.
    const sceneNow=typeof memo?.scene==='string'?memo.scene:'';
    // Owner 2026-11-18: what the narrator ("Rendszer") described since his last reply is part of
    // the scene; he continues from it.
    const direction=sceneDirection(conv?.id,steering);
    // Suggested lines (2026-11-15): last round's suggestions and Palor's own last lines are quoted
    // back so the suggestions do not rotate either.
    const palorLast=history.filter(l=>l.speaker==='palor').slice(-3).map(l=>clip(l.text,200));
    // Suggestions (2026-11-24): the player's own typed lines are their style model, and the scene's
    // heat picks the slot examples (Dani's scene stayed in normal mode while it was fully sexual).
    // Voice examples are also visible to the speaker. Never quote a private
    // exchange with somebody else or use an authored venue action as a sample.
    const playerOwn=guests.length?[]:(()=>{try{return playerLines(all(`SELECT l.speaker,l.text,m.choices_json,
      EXISTS (SELECT 1 FROM palor_observations o WHERE o.line_id=l.id AND o.rewound_at IS NULL
        AND json_extract(o.details,'$.selected')=1 AND json_extract(o.details,'$.matches_offer')=1
        AND EXISTS (SELECT 1 FROM json_each(o.details,'$.offered') WHERE value=l.text)) verified_choice
      FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id LEFT JOIN play_line_meta m ON m.line_id=l.id WHERE c.rewound_at IS NULL AND (l.speaker='palor' OR m.line_id IS NOT NULL)
      AND c.character_id=? AND c.mode<>'group' AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
      AND (?=0 OR c.id=?)
      AND NOT EXISTS (SELECT 1 FROM play_venue_lines v WHERE v.line_id=l.id)
      AND NOT EXISTS (SELECT 1 FROM play_agreement_events a WHERE a.line_id=l.id) ORDER BY l.rowid DESC LIMIT 60`,cid,useOpenAI?1:0,conv?.id||null).reverse());}catch{return [];}})();
    const recentLines=history.slice(-6).map(l=>l.text);
    // Auto intimate mode (owner 2026-11-24): the reviewed scene was fully sexual but stayed in normal
    // mode (beats capped at kiss, no pace buttons). When closeness allows it, the reply says whether the
    // scene became sexual, and the talk switches. A talk the player already stopped never re-enters by itself.
    const hadIntimate=!!conv&&!!one('SELECT 1 FROM play_conversation_flags WHERE conversation_id=?',conv.id);
    // Asking him to name a wish is not acting on it. Keep explicit player
    // gestures, narration and an already active intimate scene on their path.
    const askingWish=desire&&playerTurn&&!gesture&&!body.pace&&!text.includes('*')&&
      /(?:^|\s)(?:mit (?:szeretnél|akarsz|kívánsz)|mire vágysz|mi az,? amit (?:tényleg |most )?(?:szeretnél|akarsz)|miért (?:pont |éppen )?most)[^.!?]*\?\s*$/iu.test(text);
    const approach=!room&&channel==='in_person'&&!guests.length&&!stopping&&!intimate&&!activity&&!gesture
      ?approachTurn({event:localEvent,history,text,playerTurn,askingWish,priorPace:memo?.approach_pace}):null;
    const mayAutoIntimate=!useOpenAI&&channel==='in_person'&&stage==='intimate'&&!intimate&&!stopping&&!hadIntimate&&!activity&&!approach&&
      (!desire||localEvent.state==='accepted'&&localEvent.answer==='accepted'&&playerTurn&&!!conv&&!askingWish&&!localEvent.interrupted);
    const newIntimate=intimate&&conv?.mode!=='intimate';
    const fullProfile=!useOpenAI&&channel==='in_person'&&!stopping&&
      (intimate||physicalNow||!approach&&intimacyStage(cid)==='intimate');
    const flirtProfile=!useOpenAI&&channel==='in_person'&&!stopping&&!fullProfile&&stage!=='none';
    const arcPlan=prepareIntimacyArc({enabled:intimate||stopping||mayAutoIntimate,active:intimate||stopping,
      playerText:playerMotion,
      memo:newIntimate?null:memo,history:newIntimate||room?[]:history,playerId:pid,pace:stopping?'stop':gesture?.hold?'slower':body.pace,
      cast:[{id:pid,name:'Palor'},{id:cid,name:c.name,profile:fullProfile?c.profile:null},...guests.map(g=>({id:'guest:'+g.id,name:g.name,profile:fullProfile&&g.saved_character_id?w.profile(g.saved_character_id):null}))]});
    const beforeArcPhase=arcPlan?.state?.phase||memo?.intimacy_arc?.phase;
    const hot=!stopping&&!['settling','closed'].includes(beforeArcPhase)&&(intimate||['undress','sex'].includes(history.findLast(l=>l.beat)?.beat)||!!(conv&&guests.length>0&&intimateNow(conv.id)));
    const pair=channel==='in_person'&&!guests.length?{ids:[pid,cid],partner:c.name}:null;
    const storedRole=pair&&conv&&!room&&!newIntimate&&!stopping?currentPair(conv,memo||{})?.role:null;
    const priorRole=pair&&!stopping&&!arcPlan?.afterNow&&(storedRole||hot||physicalNow)?sceneRole(storedRole,{player:playerMotion,partner:c.name}):null;
    const priorBody=consistentBody(memo?.body,priorRole,pair);
    const participants=channel==='in_person'?sceneCast([{id:pid,name:'Palor'},c,...guests.map(g=>({id:'guest:'+g.id,name:g.name}))]):[];
    const beforeScene=readScene(memo,participants,history);
    const learningScope=pair&&!stopping?{playerId:pid,partnerId:cid,locationId:here?.location_id||null,
      context:intimate||hot||physicalNow?'intimate':'everyday'}:null;
    const learned=learningScope?sceneLearning.read(learningScope):null;
    const currentInput={cast:participants,previousBody:priorBody,initiative:body.initiative,gesture,
      pace:gesture?.hold?'slower':body.pace,ended:stopping||isIntimacyStop(player)};
    // Let the character see what Palor just did before answering. This
    // preview is never saved or used as the base of the accepted exchange.
    const previewScene=advanceScene(beforeScene,{...currentInput,turnId:'preview',body:priorBody,
      ...(arcPlan?.afterNow?{paused:true,arc:arcPlan.state,body:null}:{}),
      lines:playerMotion?[{id:pid,text:playerMotion}]:[],roles:roleIds(pair?.ids,priorRole)});
    const six=channel==='in_person'&&!stopping&&(hot||intimate||physicalNow||!!scenePrompt(previewScene.state,participants));
    const previous=savedChoices(conv,priorRole),prevChoices=previous.slice(0,3);
    // Palor's own voice for the suggestions: his general style, how he talks to this person, his
    // flirting; his intimacy sections only inside an intimate scene.
    const voice=[pid?palorCard(w.profile(pid)):'',currentExamples(palorVoice(speechOf(w.profile(pid)),c.name,{intimate}),[c])].filter(Boolean).join('\n\n');
    // Place and time are not in the system message (2026-11-12): it stays the same through a
    // conversation, so the provider's prompt cache can reuse it; they come at the end instead.
    const continuingArrival=opener&&localEvent?.current;
    const currentApproach=desire&&(localEvent.answeringNow||history.length<3||askingWish)&&!localEvent.interrupted;
    const respondingToOffer=currentApproach||localEvent?.answeringNow;
    // Break a run of disembodied commentary. Ask for a physical response
    // without filtering out anything the speaker actually chooses to say.
    const showAction=delegated&&silent&&ownReplies.length>=2&&ownReplies.slice(-2).every(t=>!/\*[^*]+\*/u.test(t));
    const wantsSpace=previewScene.state?.motives?.[cid]?.kind==='space';
    const delivery=gesturesOnly||speech==='gesture'||showAction?'szavak nélkül, csak a látható gesztusaiddal.':
      speech==='english'?'a kimondott szavaid angolul hangzanak el.':'magyarul, élőbeszédben.';
    const spokenPlayer=player.replace(/\*[^*]*\*/gu,' ').trim();
    const restrained=restingPair||wantsSpace||resistanceNote||desireRefusal(spokenPlayer)||['uncertain','deferred'].includes(desireTiming(spokenPlayer));
    const intimateFocus=hot&&!currentInput.ended&&!restrained&&!guests.length&&!topic;
    const priority=conversationFocus({opener,initiative:body.initiative,guests:guests.length>0,intimate:intimateFocus,
      arrival:!desire||respondingToOffer?localEvent:null});
    const turnHints=[approach?.hint,
      showAction?'Az előző két válaszodban csak beszéltél. Most egyetlen saját, látható, magyarul leírt *mozdulat* legyen a reply. Az előző szavaidat ne ismételd el.':'',
      wantsSpace&&delegated?'Te kértél távolságot. Magad is tehetsz érte, nem kell Palort újra felszólítanod. Az ő reakcióját hagyd nyitva.':'',
      restingPair?'Palor pihenni szeretne. A csendes kör sem jelenti, hogy folytatná. Most saját, nyugodt gesztus vagy rövid beszélgetés fér bele. Ne kezdj új érintést, ne fokozd az együttlétet. Maradjon nyitva, mikor folytatjátok.':'',
      wantsSilence?'Palor csendet kért. Csak azt mutasd meg *csillagok között*, amit magadtól csinálsz. Ne mondd el újra, hogy csendben maradsz.':'',
      !opener&&history.length&&!observing?'Ha már kérdeztél, hagyj időt a válaszra. Ne ismételd meg a saját utolsó mondatodat.':'',
      gesturesOnly||speech==='gesture'?'Nem beszélsz. A reply csak a saját látható mozdulatod legyen magyarul, egyes szám első személyben, *csillagok között*.':
      showAction?'':
      speech==='english'?'A reply mezőben a kimondott szavak angolul, a saját mozdulataid kizárólag magyarul, *csillagok között*, egyes szám első személyben szerepeljenek. Ne fordítsd le kétszer ugyanazt.':''
    ].filter(Boolean);
    const focus=[priority,...turnHints].join('\n');
    const expressive=intimate&&!guests.length&&!observing&&!restrained&&!currentInput.ended&&!topic&&
      (intimateFocus||arcPlan?.afterNow)&&adultCastMember(cid,c.profile,k.day);
    const system=focus+visitGrounding(visitSetting)+"\n\n"+`Te ${c.name} vagy egy élő világban, ${silent?'Palor jelenlétében':'és Palorral beszélsz'} (hol és mikor: az üzenet végén). Maradj a szerepben, a saját hangodon és beszédstílusodban, ${delivery} ${expressive?'A reply egy rád jellemző, konkrét *mozdulattal* induljon, ami megmutatja, mi zajlik benned. Legyen idő érezni a testi részletet is. A szavaid lehetnek rövidek.':'Egy-két szó is lehet teljes válasz. Ne toldd meg kötelező kérdéssel, név szerinti megszólítással vagy magyarázattal. *Mozdulatot* akkor írj, ha számít, mi történik; hétköznapi párbeszédben a szavak önmagukban is megállnak.'} A profilodból, a Palorhoz fűződő kapcsolatodból, a közös múltatokból, az emlékeidből, a mai napodból ÉS a mostani beszélgetésből${playerTurn?', Palor aktuális üzenetéből':''} dolgozz; ne találj ki új tényt a múltról, rokonokról vagy Palorról. A korábbi Palor-ismeretedet a kapcsolatod és az emlékeid adják, az újonnan elhangzottakat a mostani beszélgetésben hallod; a titkos érzéseit nem ismered. A beszélgetőtársad neve Palor: ha nevén szólítod, mindig Palornak hívd; ő nem azonos a profilodban vagy az emlékeidben említett más emberekkel (barátok, rokonok, kollégák). Mindenki felnőtt. Senki nem hal meg. ${useOpenAI?'Hétköznapi jelenet. A szereplő saját hangját kövesd.':CLOSENESS_RULES[approach&&stage!=='none'?'flirt':stage!=='none'&&(intimate||stage==='intimate')&&hostileWith(cid)?'hostile':intimate?'intimate':intimacyStage(cid)]} ${channel==='in_person'?NARRATION_RULE+' ':''}${MOVE_ON_RULE}${channel==='phone'?` Telefonon képet is küldhetsz magadról, ha Palor kér, vagy ha nagyon illik a beszélgetéshez (ritkán): "photo" = ${PHONE_MOODS[stage].map(x=>`"${x}"`).join(' / ')}${stage==='none'?' (hétköznapi kép)':''}; egyébként "none".`:''} ${channel==='in_person'?` "beat": a ténylegesen elért állapot, a megadott értékekből, kölcsönös szándékkal.`:''} "leaving": ha most magadtól le akarod zárni a beszélgetést (dolgod van, sietsz, megsértődtél, eleged lett), egy rövid ok; különben "". Ha nem üres, a válaszodban jelezd is a saját módodon; a döntés a természetedé, nem kell mindig maradnod. "spark": ${!playerTurn?'0.':'hogyan hatott rád Palor utolsó mondata (-1 rosszul esett, 0 semleges, 1 jólesett).'} ${CHOICE_RULES(hot,{phone:channel==='phone',role:priorRole,six})} ${FLOW_OUTPUT_RULE} Csak JSON: {"reply":"..."${moods.length>1?`,"mood":"${moods.join('|')}"`:''}${channel==='phone'?`,"photo":"none|${PHONE_MOODS[stage].join('|')}"`:`,"beat":"${beats.join('|')}"`},"flow":[],"attempts":[],"thread_progress":[]${clothingResponseField(clothingPlan)}${channel==='in_person'?sceneLabelField:''}${canDiscussAgreement?',"agreement":null':''},"leaving":"","spark":${playerTurn?'-1|0|1':'0'},"choices":${six?'[{"slot":"folytatás|reakció|szó|változtatás|kezdeményezés|ötlet","text":"..."}]':'["...","...","..."]'},"scene":"egy rövid mondat, csak tények: ki hol van és mit csinál most a válaszod után, mi változott az előzőhöz képest (ne a véleményed, kérésed vagy tiltásod)"${wantMemo?',"memo":"2-3 mondat: az egész eddigi beszélgetés lényege (mi történt, ki mit mondott, mit beszéltetek meg)"'+(guests.length?'':landmarkSchema):''}}`;
    const last=one("SELECT id,summary_json,world_day FROM play_conversations WHERE character_id=? AND status='closed' AND rewound_at IS NULL ORDER BY closed_at DESC LIMIT 1",cid);
    let lastTalk='';try{const s=last?JSON.parse(last.summary_json||'{}'):null;if(s)lastTalk=`${last.world_day}: ${s.summary||s.title||''}`;}catch{}
    // Longer memory of Palor (2026-11-15): the shared history he keeps, and the few talks before
    // the last one (group scenes too), so older experiences are not only a faded memory line.
    const shared=sharedHistoryOf(cid);
    const earlier=pastTalks(cid,5).filter(r=>r.status==='closed'&&r.id!==last?.id&&(r.summary.summary||r.summary.title)).slice(0,3)
      .map(r=>`- ${r.world_day}${r.mode==='group'?' (társaságban)':''}: ${clip(r.summary.summary||r.summary.title,240)}`);
    // How long since they last talked: the character may notice it.
    const daysSince=last?Math.round((new Date(k.day)-new Date(last.world_day))/864e5):null;
    const sinceText=daysSince===null?'':daysSince===0?' (ma már beszéltetek)':daysSince>=7?` (${daysSince} napja nem beszéltetek – ezt észreveheted)`:` (${daysSince} napja)`;
    // His mood today, from today's events about him.
    const mood=moodOf(today);
    const innerLines=w.inner?w.inner.promptLines(cid,k.day,c.profile,{omitWants:true}):[];
    // His own beliefs about Palor and the others here (plan step 2.4): subjective, may be wrong.
    let beliefs=w.beliefsFor?w.beliefsFor(cid):[];
    // Whose place this is to him (his home, his workplace…).
    const placeRole=channel==='in_person'&&here?.location_id?one('SELECT role FROM world_places WHERE character_id=? AND location_id=? LIMIT 1',cid,here.location_id)?.role:null;
    const ROLE_CONTEXT={home:'Palor nálad van, a saját otthonodban.',work:'A munkahelyeden vagy, munka közben.',routine:'Egy megszokott helyeden vagy.',other:''};
    // Recall includes sourced news that world-social recorded as actually heard.
    const memories=w.recallMemories(cid,{limit:6,excludePrivate:guests.length>0,about:['Palor'],place:channel==='in_person'?here?.name||'':'',text:history.slice(-6).map(l=>l.text).join(' ')+' '+text});
    const id=conv?.id||randomUUID();
    const lastEncounter=arcPlan&&!body.pace&&!arcPlan.state?.directions?.length&&!guests.length
      ?memo?.intimacy_arc?.directions||lastIntimacyDirections(cid):[];
    const arrival=!conv&&channel==='in_person'?await arrivalPose(here,[cid]):null;
    const arcDirection=topic||room||arcPlan?.afterNow?null:chooseIntimacyDirection({delegated,plan:arcPlan,scene:previewScene.state,intention:localEvent?.current&&localEvent.state==='accepted'&&!localEvent.awaitingAnswer&&!approach?localEvent:null,seed:`${id}:${here?.id||''}`,placeKind:kindOf(here),
      late:k.slot_index===3,playerText:opener?'':text,recentLines,lastEncounter,hasRecall:memories.length>0,addressed:mainAddressed||addressed.length>0});
    // E12b: the opinions about the people and topics that come up now go first.
    if(w.beliefsFor)beliefs=w.beliefsFor(cid,[],history.slice(-6).map(l=>l.text).join(' ')+' '+text);
    // Promises and plans between them; a lapsed one is brought up once.

    const threadText=[...threads.open.map(t=>`- ${t.promised_by==='palor'?'Palor ígérte':'Te ígérted'}: ${clip(t.text,200)}${t.due_day?' (esedékes: '+t.due_day+')':''}`),
      ...threads.lapsed.map(t=>`- ELMARADT: ${t.promised_by==='palor'?'Palor nem tartotta meg':'te nem tartottad meg'}: ${clip(t.text,200)} (szóvá teheted, a természeted szerint)`),...(threads.lapsed.length&&appraiseEvent(c.profile,'broken_promise')?['  '+appraiseEvent(c.profile,'broken_promise')]:[])].join('\n');
    // Story threads T3 (2026-11-24): the stage this talk already carries for him, else one whose
    // condition holds now. D-T5: a carried stage comes before a hidden event.
    const storyCandidates=w.storyThreads?[...(conv?w.storyThreads.shownIn(conv.id,cid):[]),w.storyThreads.stageFor(cid,{day:k.day,weekday:weekdayOf(k.day),slot:SLOTS[k.slot_index].id})].filter(Boolean):[];
    const storyPlan=w.storyThreads?.sceneProgressPlan({conversationId:conv?.id,cid,memo,stages:storyCandidates});
    const storyStage=storyCandidates.find(s=>storyPlan?.stages.some(x=>x.stage_id===s.stage_id))||null;
    if(storyPlan)storyPlan.stages=storyPlan.stages.filter(s=>s.stage_id===storyStage?.stage_id);
    const paceNote=body.pace==='slower'?'Palor lassítani szeretne: maradjatok a mostani ponton, gyengédebben, ne lépj tovább a jelenetben.':body.pace==='continue'?'Palor szeretné folytatni: ha te is akarod, mehettek tovább.':'';
    // Dates (2026-11-11): Palor arriving for a date they arranged, or having missed one.
    const date=channel==='in_person'?appointmentRules.at(cid,k.day,SLOTS[k.slot_index].id,here?.location_id):null;
    const missed=appointmentRules.pastUnconfirmed(cid,k.day,k.slot_index);
    const offer=/találkoz|randevú|időpont/iu.test(text)?appointmentRules.pending(cid,k.day,k.slot_index):null;
    const dateNote=[date?'RANDEVÚ: ezt a találkozót Palorral beszéltétek meg ide, erre a napszakra, és most együtt vagytok.':'',
      !guests.length?wagerArrival(date):'',wagerDate?.prompt,!date&&!guests.length?dialogueMeetings.reminder(conv):'',
      missed?`KORÁBBI RANDEVÚ: erre az időpontra megbeszéltetek egy találkozót (${missed.world_day}, ${SLOTS.find(s=>s.id===missed.slot)?.label||''}${missed.place?', '+missed.place:''}). Nincs igazolt közös beszélgetés. Ha felmerül, kérdezz rá, hogyan alakult; ne állítsd, hogy Palor nem jött el vagy hogy bárki hibázott.`:'',
      offer?`FÜGGŐ MEGHÍVÁS: ${offer.world_day} ${SLOTS.find(s=>s.id===offer.slot)?.label||''}, ${clip(offer.place,100)}. Még egyeztetitek. Csak ha erre kérdez rá, beszélj róla; ne sürgesd és ne tekintsd elfogadottnak.`:''].filter(Boolean).join('\n');
    // Transcript length is not a deadline. Real commitments and the character's
    // own leaving field can end a conversation; seven exchanges alone cannot.
    const corrections=directorText(cid);
    const roomAction=channel==='in_person'&&cid===MARKO_ID?MARKO_ROOM_ACTIONS.get(here?.location_id):null;
    const placeOffers=channel==='in_person'?(await availableActivities(cid)).activities:[];
    const meeting=channel==='in_person'?streetMeet():null;
    const onStreet=meeting?.character_id===cid&&meeting.node_id===here?.id;
    const currentActivity=onStreet?'Útközben összefutottatok az utcán.':channel==='in_person'?activityOf(cid,here?.location_id,visibleCast):'';
    const sleepVisit=channel==='in_person'&&!onStreet&&postureOf(cid,here?.location_id)==='sleep';
    const currentReason=channel==='in_person'&&!onStreet&&!sleepVisit?reasonOf(cid):'';
    const firstContact=channel==='in_person'&&!onStreet&&!sleepVisit&&!guests.length&&!stopping&&!intimate&&!hot&&
      !physicalNow&&!history.length&&!observing&&!activity;
    const proposal=firstContact?personalReturn(all,cid,here?.location_id,now(),text,true):null;
    const project=firstContact&&!localEvent?.current&&text!==putAside&&leisurePlace(cid,here?.location_id,positions().why.get(cid),positions().details?.get(cid))
      ?projectMoments(all,[cid],here.location_id,now()).get(cid):null;
    const projectPicked=project?.lines.includes(text);
    const picked=proposal?.lines.includes(text);
    if((picked||projectPicked)&&body.selected_offer===true&&!offered.includes(text))offered.push(text);
    const revisit=!projectPicked&&text!==putAside&&proposal&&(picked||!localEvent&&(proposal.stage>1||opener)&&
      playSettings().invitation_rate!=='off'&&maySignal(cid,k.day))?proposal:null;
    const feeling=!sleepVisit&&!guests.length&&!stopping?lifeCue(lifeState.at(c,now())):'';
    const episode=channel==='in_person'&&!guests.length?venueEpisode(here,[cid]):null;
    const sideTurn=!guests.length&&sideGameAt(conv,memo,here,[{id:cid,name:c.name}])?.turn(text,{stop:stopping});
    const game=episode?.gameTurn(conv?.id,text,body.wager_secret);
    if(body.wager_secret!==undefined&&!game?.kind?.startsWith('wager_reverse_'))throw fail('A játék köre megváltozott. Nézd meg újra a tétet.',409);
    const mayOfferKey=episode?.canOfferKey(conv?.id)&&!game?.prompt;
    const mayInviteJoint=opener&&!continuingArrival&&!silent&&episode&&!intimate&&venueStyle(here)==='sauna_corridor'&&playSettings().invitation_rate!=='off'&&
      encounters.again(cid)?.value!=='one_time'&&presentAt(here).some(id=>id!==cid)&&encounters.joint(cid,here.location_id,episode,[])?.ask;
    const morning=!localEvent?.current&&!guests.length&&!history.length&&!intimate&&!stopping&&encounters.morning(cid,k);
    const reunion=opener&&!continuingArrival&&!conv&&!silent&&!stopping&&!intimate&&channel==='in_person'&&!guests.length?
      reunionPlan(reunionSource(one,all,cid,pid)):null;
    const suggestion=opener&&!localEvent&&!silent&&!reunion?.restrained&&channel==='in_person'&&!episode&&!intimate&&!guests.length&&placeOffers.length&&
      playSettings().invitation_rate!=='off'&&encounters.again(cid)?.value!=='one_time'?
      preferredActivity(placeOffers,{id:cid,profile:c.profile,day:k.day,slot:SLOTS[k.slot_index].id,goal:w.wants?.active(cid)?.text,morning:!!morning}):null;
    const outing=channel==='in_person'&&!sleepVisit&&!stopping&&!intimate&&!hot&&!observing&&!guests.length&&
      !localEvent&&!summonNote&&!dateNote&&!activity&&!episode&&!game&&!sideTurn&&!reunion?.restrained&&
      (/\b(?:hov[aá] (?:menjünk|mennél)|találkozzunk|ráérsz|menjünk valahov[aá]|kimozdulnál)(?!\p{L})/iu.test(text)||
       opener&&!silent&&!suggestion&&!project&&!revisit&&playSettings().invitation_rate!=='off'&&maySignal(cid,k.day)&&encounters.again(cid)?.value!=='one_time');
    // 2026-12-07: Reserve tracker tokens only when requesting its fields.
    const requestArc=arcPlan&&(intimate||stopping||physicalNow||intimacyStage(cid)==='intimate'||['flirt','kiss'].includes(history.at(-1)?.beat));
    const address=!stopping&&!gesturesOnly?palorAddress(cid,ownReplies,{company:!!guests.length}):null;
    const variety=!address&&channel==='in_person'&&!guests.length&&!stopping&&!gesturesOnly&&speech==='default'&&intimate?
      voiceVariety(ownReplies,{playerText:player}):null;
    const presence=presenceFor({people:[c],pid,here,conv,memo,history,k,channel,guest:!!guests.length,useOpenAI,
      active:intimate||hot||physicalNow||desire&&localEvent.answer==='accepted',after:beforeArcPhase==='settling',
      blocked:stopping||desire&&['stopped','declined','deferred'].includes(localEvent.answer),
      initiative:body.initiative,pace:currentInput.pace,scene:previewScene.state,text:player,react:!!(gesture||askingWish||approach||restingPair)});
    const visitPlan=channel==='in_person'&&!stopping&&!guests.length?encounterPlan([c],{
      guided:presence.guided,
      day:k.day,place:here?.location_id,memo,signal:text,intimate:hot,observing,goal:body.scene_step?.goal,
      initiatives:localEvent?{[cid]:localEvent}:{},
      scores:presence.scores}):null;
    const speakerProfile=dialogueProfile(c.profile);
    const portrait=!useOpenAI&&!stopping&&!observing&&!guests.length&&channel==='in_person'&&
      (flirtProfile||fullProfile)&&adultCastMember(cid,c.profile,k.day)?
      encounterPortrait(all,{profile:c.profile,id:cid,playerId:pid,day:k.day,turn:history.filter(l=>l.speaker==='character').length,history,text,
        phase:arcPlan?.afterNow||beforeArcPhase==='settling'?'after':beforeArcPhase==='closed'&&!newIntimate?'closed':
          flirtProfile?'flirt':physicalNow||beforeArcPhase==='building'?'building':'opening',
        slow:currentInput.pace==='slower'||!!gesture?.hold,gestures:gesturesOnly}):'';
    const invitationHint=targets.length&&!topic&&!room&&!stopping&&!gesturesOnly&&!restrained&&!approach&&!pending&&!arcPlan?.afterNow&&
      !previewScene.state?.actions?.some(a=>['behatol','szop','nyal'].includes(a.act))&&!previewScene.state?.requests?.some(r=>r.status==='open')&&playSettings().invitation_rate!=='off'?
      roomHint(targets,{text,delegated,active:intimate||body.initiative==='lead',
        prior:history.slice(-6).some(l=>l.speaker==='character'&&proposedRoom(l.text,targets,{here}))||
          !!(memo?.moved_at&&history.slice(-3).some(l=>l.created_at<=memo.moved_at))}):null;
    const user=['PROFILOD:\n'+w.profileText(speakerProfile,{explicit:fullProfile,flirt:flirtProfile,secrets:true,preferencesInArc:!!requestArc,dialogue:{text,omitSamples:!!address||intimate||body.initiative==='lead'||memo?.scene_control?.mode==='partner'}}),
      ...(portrait?[portrait]:[]),
      ...presence.hints(c,level>0),
      ...(!conv&&channel==='in_person'&&!guests.length?roomLife.cues(here.location_id,[cid]):[]),
      flirtingStyle(c.profile,{level:level??0,stage}),FLIRTING_RULE,placeBehavior({node:here,kind:here?kindOf(here):'',activity:currentActivity,activities:placeOffers,channel,outdoorMeeting:channel==='in_person'?outdoorMeeting(here):null,visitorIntent:visitSetting?.visitorIntent}),
      ...(!observing&&episode&&(!conv||episode.isBeach)?[episode.prompt(conv?.id,text,!intimate&&(!localEvent||!!conv))]:[]),
      ...(game?.prompt?[game.prompt]:[]),
      ...(sideTurn?.prompt?[sideTurn.prompt]:[]),
      ...(mayInviteJoint?[episode.jointOpening()]:[]),
      ...(morning?['MÁSNAP REGGEL. Tegnap találkoztatok. A búcsú hangulatát a közös emlékeidből idézd, a saját hangodon. A közös alvást és ébredést ne feltételezd. '+(morning.confirmed?'Megbeszéltétek, hogy újra találkoznátok.':'Nincs megerősített közös folytatás.')]:[]),
      ...(suggestion?[activityPrompt(suggestion)]:[]),
      ...(mayOfferKey?['Ha a saját kedvedből visszavágót szeretnél, felajánlhatod emlékül a régi, használaton kívüli öltözőkulcsodat. Csak ha a válaszodban ténylegesen Palor felé nyújtod, írj a JSON-ba egy "offers_locker_key":true mezőt. Palor dönti el, átveszi-e.']:[]),
      ...(corrections?[corrections]:[]),
      ...(roomAction?[`A saját, ténylegesen megtett mozdulatodat írd külön csillagok közé, ha változik a testhelyzeted: *${roomAction}* vagy *Felállok.* Csak akkor, ha a jelenetben tényleg így döntesz.`]:[]),
      `KAPCSOLATOD PALORRAL [${LEVELS[level??0]}]:\n`+(clip(note,1500)||'nincs megadva'),
      ...(!localEvent&&!(delegated&&presence.guided)&&!observing&&!stopping&&channel==='in_person'&&(opener||silent||!history.length||intimate)?[initiative({id:cid,target:pid,day:k.day,slot:k.slot,profile:c.profile,scores:w.experiences?.state(cid,pid).scores,place:here?.location_id,returning:!!one("SELECT 1 FROM play_conversations WHERE character_id=? AND location_id=? AND status='closed' AND rewound_at IS NULL LIMIT 1",cid,here?.location_id||null)})]:[]),
      BODY_CONTINUITY_HU,
      ...(appearanceSummary(w.profile(w.palor()?.id))?['PALOR MEGJELENÉSE (csak ami a jelenetben látható): ' + appearanceSummary(w.profile(w.palor()?.id))]:[]),
      ...(voice?[PALOR_VOICE_HEAD+voice]:[]),
      'ÍGY BESZÉLSZ VELE: '+LEVEL_STYLE[String(level??0)]+'. '+TIME_MOOD[k.slot_index]+'.',
      ...(feeling?[feeling+' Ezt finoman éreztesd a hangodon, csak ha ideillik. Az okát ne találd ki.']:[]),
      channel==='in_person'?'MOST ÉPPEN: '+currentActivity+(currentReason?(visitSetting?' A NAPI TERVED: ':' MIÉRT VAGY ITT: ')+currentReason:'')+sharedSightings(cid,here?.location_id):'MOST ÉPPEN: telefonon írsz Palorral.',
      ...(arrival?[movementOpening(cid,arrival)].filter(Boolean):[]),
      ...(channel==='in_person'?roomProjectContext(one,here?.location_id,now()):[]),
      ...(channel==='in_person'?homeContext(one,here?.location_id,now()):[]),
      ...returnHint(revisit),
      ...(outing?dialogueMeetings.nearby(cid,here):[]),
      ...projectHint(projectPicked||!revisit&&opener&&playSettings().invitation_rate!=='off'&&maySignal(cid,k.day)?project:null),
      // Caught at a secret or private routine (2026-11-22): the first time Palor finds him there.
      ...(()=>{const ra=channel==='in_person'&&!sleepVisit?routineActivity(cid,here?.location_id):null;
        if(ra&&ra.privacy!=='public'&&!(ra.privacy==='private'&&((level??0)>=2||localEvent?.current))){
          if(!isDiscovered(cid,ra.activity))discover(cid,ra,k.day,conv?.id);
          if(discoveredOf(cid).find(d=>d.activity===ra.activity)?.world_day===k.day)return ['RAJTAKAPOTT: Palor most itt talált, ennél: „'+ra.activity+'”. Eddig nem tudott róla. A természeted szerint reagálsz rá (tagadhatsz, zavarba jöhetsz, dacos lehetsz, magyarázkodhatsz vagy be is vonhatod) – de nem teszel úgy, mintha semmi nem történt volna.'];}
        const known=discoveredOf(cid);return known.length?['PALOR TUDJA RÓLAD (korábban rajtakapott): '+known.map(d=>d.activity).join('; ')]:[];})(),
      ...(shared?['KÖZÖS MÚLTATOK PALORRAL (ahogy te emlékszel rá):\n'+clip(shared,1500)]:[]),
      ...(earlier.length?['KORÁBBI BESZÉLGETÉSEITEK:\n'+earlier.join('\n')]:[]),
      'LEGUTÓBB PALORRAL: '+(lastTalk?lastTalk+sinceText:'még nem beszélgettetek'),
      // E2 (2026-11-21): his carried inner state; the day's events stay as background.
      ...(innerLines.length?['A MAI NAPOD: '+mood.text+(placeRole&&ROLE_CONTEXT[placeRole]?' '+ROLE_CONTEXT[placeRole]:''),...innerLines]:['HANGULATOD MA: '+mood.text+(placeRole&&ROLE_CONTEXT[placeRole]?' '+ROLE_CONTEXT[placeRole]:'')]),
      // Three-tier wants (2026-12-02): what he is in the mood for now, and his goal of the last weeks.
      ...(w.wants?w.wants.promptLines(cid,{profile:c.profile,day:k.day,slot:SLOTS[k.slot_index]?.id}):[]),
      // E3 (2026-11-21): how things hit him, from his motives and temperament.
      ...(()=>{const ap=appraisalLines(c.profile);return ap.length?[ap.join('\n')]:[];})(),
      'EMLÉKEID:\n'+(memories.map(m=>'- '+clip(m,300)).join('\n')||'nincs'),
      ...(channel==='in_person'&&!guests.length&&!useOpenAI&&!stopping&&(physicalNow||intimate||opener)?[verifiedPairRecall(all,{partnerId:cid,day:k.day})]:[]),
      ...(w.experiences?.prompt(cid,{targetId:pid})?[w.experiences.prompt(cid,{targetId:pid})]:[]),
      // Leaks (2026-12-02): a confidence of Palor's he heard from someone, or one he passed on himself.
      ...(()=>{const x=w.social?.leakPromptLine?.(cid);return x?[x]:[];})(),
      'MA VELED TÖRTÉNT:\n'+(momentLines(today.map(e=>`- ${e.title}: ${clip(e.summary,200)}`),text).join('\n')||'semmi különös'),
      // E6 (2026-11-21): why your relationship changed lately (newest first), from the level history.
      ...(()=>{const r=pid?all("SELECT level,previous_level,reason FROM world_level_revisions WHERE source_id=? AND target_id=? AND actor NOT IN ('rewind','rewind_undo') AND trim(coalesce(reason,''))<>'' ORDER BY created_at DESC,rowid DESC LIMIT 3",cid,pid):[];return r.length?['MIÉRT VÁLTOZOTT LEGUTÓBB A VISZONYOTOK (a legfrissebb elöl):\n'+r.map(x=>`- ${x.level>(x.previous_level??0)?'közelebb':'távolabb'}: ${clip(x.reason,200)}`).join('\n')]:[];})(),
      ...(threadText?['TERVEK ÉS ÍGÉRETEK KÖZTETEK:\n'+threadText]:[]),
      ...(canDiscussAgreement?[agreements.prompt(cid),agreementOutputRule,
        playerAgreement?`Palor kifejezett művelete ebben a körben: ${JSON.stringify(playerAgreement)}. A vonatkozó új javaslat azonosítója this_turn.`:''].filter(Boolean):[]),
      // E5 (2026-11-21): permission and reasons to disagree, by his nature and state.
      ...(()=>{const st=w.inner?.current(cid);return [stanceLines(c.profile,{intimate:intimateFocus,ownProposal:currentApproach,inner:st,effective:effectiveIntensity(st,k.day,c.profile),level:level??0}).join('\n')];})(),
      // E4 (2026-11-21): his own aim in this talk.
      ...(()=>{const a=respondingToOffer||localEvent?.interrupted?'':!playerTurn?initiativeAim(flowPlan,cid):agendaFor({lapsed:threads.lapsed,inner:w.inner?.current(cid),profile:c.profile,want:w.wants?.aim(cid),early:history.length<6,palorText:text,palorEarlier:history.filter(l=>l.speaker==='palor').map(l=>l.text),day:k.day,selectedAim:flowAim(flowPlan,cid)});return a?[a]:[];})(),
      ...(()=>{const n=pastNote({memories,historyLength:history.length,level});return n?[n]:[];})(),
      // Whispers: what is on his mind (owner-planted, his own thought now).
      ...(()=>{const x=activeWhispers(cid,k.day);return x.length?['EZ JÁR A FEJEDBEN (a saját gondolatod; hiszed, akkor is, ha tévedsz; a természeted szerint hat rád, ne mondd ki szó szerint):\n'+x.map(v=>'- '+v.text).join('\n')]:[];})(),
      // N1 hidden events: an owner-approved event whose conditions hold opens in this scene (one per day part).
      ...(activity?.invited?[`KÖZÖS TEVÉKENYSÉG. Palor elfogadta a meghívásodat. Program: ${activity.label} (kb. ${activity.minutes} perc). Vázlat: ${activity.hint||'—'}. Röviden meséld el a közös időt és a végén szólj hozzá. Palor érzéseit és szavait hagyd rá. Ne találj ki új szereplőt vagy életrajzi tényt. A JSON-ba "activity":"accepted" kerüljön.`]:
        activity?[`KÖZÖS TEVÉKENYSÉG, AMIT PALOR MOST JAVASOL: ${activity.label} (kb. ${activity.minutes} perc). Vázlat: ${activity.hint||'—'}. A természeted, a hangulatod és a kapcsolatotok szerint döntsd el, benne vagy-e. Ha igen: a válaszod egy rövid jelenet (3–6 mondat), ami sűrítve elmeséli a közös időt (mit csináltok, mi történik közben, mit mondasz), Palor gondolatait és érzéseit nem írod le, csak amit tesz; a végén egy saját mondatod; a JSON-ba "activity":"accepted". Ha nem: a saját szavaiddal mondd meg, és "activity":"declined". Új szereplőt és új életrajzi tényt ne találj ki.`]:[]),
      ...(storyStage?[w.storyThreads.promptLine(storyStage,{progress:storyPlan?.progress})]:[]),
      ...(()=>{if(storyStage)return [];const ev=w.hiddenEvents?.openFor(cid,{day:k.day,weekday:weekdayOf(k.day),slot:SLOTS[k.slot_index].id});return ev?[w.hiddenEvents.promptLine(ev)]:[];})(),
      // Profile growth (2026-11-23): where his profile is silent he may improvise, and it sticks.
      ...(()=>{const x=profileGrowth?.promptLine(cid);return x?[x]:[];})(),
      // Known places: only these may be described concretely.
      ...(()=>{const x=w.knownPlaces?.promptLine(cid);return x?[x]:[];})(),
      // E8: how he sees himself lately (from his reflections).
      ...(()=>{const v=w.social?.selfView?.(cid);return v?['AHOGY MOSTANÁBAN MAGADAT LÁTOD (saját benyomás, változhat; ne mondd ki szó szerint): '+clip(v.text,300)]:[];})(),
      ...(beliefs.length?['A VÉLEMÉNYED (saját benyomás, tévedhetsz; ne mondd ki szó szerint):\n'+beliefs.map(b=>`- ${b.about_name}: ${clip(b.text,200)}${b.evidence>=4?' (régóta így látod)':''}`).join('\n')]:[]),
      ...(paceNote?['RENDEZŐI JELZÉS: '+paceNote]:[]),...(dateNote?[dateNote]:[]),
      // Summoned by phone (2026-11-23): the call that brought him here, in person.
      ...(()=>{const s=channel==='in_person'?summonedContext(cid):'';return s?[s]:[];})(),
      `HOL ÉS MIKOR: ${where}, ${k.weekday} ${k.slot}.`,
      // Lines older than the window live on in the running summary.
      ...(memo?.text&&omitted?['A BESZÉLGETÉS KORÁBBI RÉSZE (összefoglaló): '+clip(memo.text,800)]:[]),
      ...(!coveredIntimacy&&omitted>covered?['A MÉG ÖSSZE NEM FOGLALT RÉSZBŐL:\n'+
        history.slice(Math.max(covered,omitted-4),omitted).map(l=>clip(dialogueLine(l),240)).join('\n')]:[]),
      ...(!guests.length?landmarkContext(history,memo?.landmarks,recentDialogue.length,text,covered):[]),
      ...(wantMemo&&!guests.length?[landmarkRule]:[]),
      ...(guests.length?(()=>{const gNames=guests.map(g=>g.name).join(', ');return [`TÖBBEN VAGYTOK A JELENETBEN. Szereplők: Palor (a játékos – az ő szavait és tetteit soha nem te írod), te (${c.name}), és aki most csatlakozott (részt vesz mindenben, ami történik, intim jelenetben is):\n`+guests.map(g=>`- ${g.name}: ${clip(g.description,600)}`).join('\n')
        +`\nAz ő megszólalásait és cselekvéseit is te írod, külön: a JSON-ba tedd bele ezt is: "guests":[{"name":"<a neve>","text":"<a saját válasza, a cselekvése *csillagok között*>"}]. Mindegyikük egy bejegyzést kaphat. A megszólított vendégnek adj teret a saját válaszára, egy közbeszólás lehet rövid. A "reply" csak a te (${c.name}) válaszod. A name mezőben a pontos név szerepeljen. A párbeszédben csak ha kell a szóban forgó férfi azonosításához, nevezd meg. Legyen világos, ki mit csinál kivel.`
        +'\nKI KINEK SZÓL: '+(silent?'A vendég is cselekedhet, és egymásnak is felelhettek.':addressed.length?`Palor most ${addressed.map(g=>g.name).join(' és ')} felé szólt. ${addressed.length>1?'Nekik':'Neki'} KÖTELEZŐ érdemben, közvetlenül arra válaszolnia, amit Palor mondott vagy tett (a "guests"-ben); a te "reply"-od ilyenkor rövid reakció.${mainAddressed?` Palor téged (${c.name}) is megszólított, te is válaszolj rá érdemben.`:''}`
          :mainAddressed?`Palor most hozzád (${c.name}) szólt: te válaszolj rá érdemben; ${gNames} csak akkor szól közbe, ha természetes.`
          :`Aki felé Palor mondata egyértelműen szól (a szövegkörnyezetből), az válaszoljon rá érdemben; a többiek csak akkor, ha természetes.`)
        +`\nA "choices" ebben a jelenetben is KIZÁRÓLAG Palor saját következő mondatai vagy tettei, Palor szemszögéből (E/1: „én” = Palor), soha nem a te (${c.name}) vagy ${gNames} szavai. Mindegyikben legyen egyértelmű, kihez szól vagy kivel tesz valamit: szólítsa a nevén (${c.name} vagy ${gNames}). Ki mit csinál kivel, az legyen összhangban azzal, ami eddig történt.`
        // Owner review 2026-11-24: Béla only echoed Dani's vetoes and repeated his own line word for word.
        +`\nA csatlakozottaknak saját akaratuk és vágyaik vannak (a leírásuk szerint): nem csak ${c.name} döntéseire várnak, és nem ismétlik az ő tiltásait; ha Palor hozzájuk szól vagy velük tesz valamit, maguk döntenek. Ha Palor átadja a szót, a vendég és a főszereplő egymás elhangzott mondatára reagálhatnak.`
        +guests.map(g=>{const {own}=guestVoices.get('guest:'+g.id);if(!own.length)return '';
          const tics=[talkTicLine(own,{who:g.name,min:3}),cadenceHint(own,g.name),speechHint(own,g.name)].filter(Boolean).join('\n');return `\n${g.name} utolsó sorai – ezeket se szó szerint, se ugyanazzal a fordulattal ne ismételje:\n`+own.slice(-3).map(x=>'- '+clip(x,200)).join('\n')+(tics?'\n'+tics:'');}).join('')
        +`\nTedd bele azt is: "intimate":true, ha a jelenet a te válaszod és az ő soraik után szexuális, meztelen vagy testi-intim; különben "intimate":false.`];})():[]),
      'A BESZÉLGETÉS EDDIG:\n'+(recentDialogue.map(dialogueLine).join('\n')||(localEvent?.current?'(a megszólításod után)':'(most kezdődik)')),
      ...(sceneNow&&!arcPlan?.afterNow?['A JELENET MOST (innen lépj tovább): '+clip(sceneNow,300)]:[]),
      ...(memo?.from_group?.excerpt&&history.length<8?['AZ INDULÁS ELŐTT HALLTAD: '+memo.from_group.excerpt]:[]),
      ...(direction?[direction]:[]),
      ...(ownLast.length>=2?['A TE UTOLSÓ VÁLASZAID az előzményben vannak. A fordulataikat, képeiket most NE ismételd.'+(echoes.length?'\n'+echoes.join('\n'):'')]:[]),
      ...(openerNote?[openerNote]:[]),
      ...(reunion?[reunion.prompt]:[]),
      ...(ownTics?[ownTics]:[]),
      ...(resistanceNote?[resistanceNote]:[]),
      ...(channel==='in_person'&&!opener&&!body.pace&&!activity&&/\*[^*]+\*/.test(text)?[NARRATED_NOW]:[]),
      ...(()=>{const q=questionNote({text,historyLength:history.length});return q?[q]:[];})(),
      ...(prevChoices.length||palorLast.length>=2?['A "choices" NE ismételje ezeket (előző javaslatok és Palor korábbi mondatai):\n'+[...prevChoices,...palorLast].map(x=>'- '+x).join('\n')]:[]),
      ...(playerLinesBlock(playerOwn)?[playerLinesBlock(playerOwn)]:[]),
      ...(mayAutoIntimate&&!guests.length?['Tedd bele a JSON-ba azt is: "intimate":true, ha a jelenet a te válaszod után már szexuális, meztelen vagy testi-intim; különben "intimate":false.']:[]),
      ...(summonNote?[summonNote]:[]),
      ...(chooseTogether?['Az erre a helyváltoztatásra adott döntésedet a JSON „move_together” mezőjében is add meg: „accepted” vagy „declined”. Bizonytalan vagy másik helyre vonatkozó válasz esetén „declined”.']:[]),
      clothingPrompt(clothingPlan),
      // Tracked body position (2026-11-30, play/body-tracker.mjs): the one known pose of a physical scene.
      ...(channel==='in_person'?[visualRule,hot||physicalNow?SCENE_BODY_RULE:EVERYDAY_BODY_RULE]:[]),
      ...(channel==='in_person'&&bodyPrompt(previewScene.body)?[bodyPrompt(previewScene.body)]:[]),
      ...[scenePrompt(previewScene.state,participants),personalityPrompt(previewScene.state,c),learned?.partnerPrompt].filter(Boolean),
      ...(priorRole?[rolePrompt(priorRole,c.name)]:[]),
      flowPrompt(flowPlan),
      ...(requestArc?[intimacyArcPrompt(memo?.body?.people?.length?withoutContinuityPoses(arcPlan):arcPlan,arcDirection,here?.id||null,delegated?{transcriptStart:omitted}:{})]:[]),
      ...(chapter?[chapter.prompt]:[]),
      ...(visitPlan?[visitPlan.prompt]:[]),
      ...presence.prompt,
      ...(visitPlan&&!history.length?departureReaction(one,c):[]),
      ...(visitPlan&&!useOpenAI?asides.prompt(cid):[]),
      ...(visitPlan&&hot&&!gesture&&!guests.length&&channel==='in_person'?closeness.traditionPrompt(cid):[]),
      ...closeness.prompt(gesture,[c]),
      ...(storyPlan&&w.storyThreads.sceneProgressPrompt(storyPlan)?[w.storyThreads.sceneProgressPrompt(storyPlan)]:[]),
      ...(silent||continuingArrival?[]:[opener?(channel==='phone'?'Palor most felhívott. Vedd fel, és szólalj meg te elsőként.':'Palor most lép oda hozzád, még nem szólt. Vedd észre, és szólalj meg te elsőként, ahhoz illően, amit éppen csinálsz.'):'Palor: '+text]),
      // Keep the voice reminder, then clarify that voice and goals serve this turn.
      ...(()=>{const r=voiceReminder(speakerProfile,{omitSamples:!!address||delegated||intimate});return r?[r]:[];})(),
      ...turnHints,
      ...(!topic&&channel==='in_person'&&!guests.length&&!stopping&&(intimate||body.initiative==='lead'||memo?.scene_control?.mode==='partner')?
        [turnDelivery({own:ownReplies,lead:body.initiative==='lead',delegated,silent:gesturesOnly,slower:currentInput.pace==='slower',step:body.scene_step})]:[]),
      priority,
      ...(variety?.hint?[variety.hint]:[]),
      ...(address?[address.hint]:[]),
      ...(topic?[topic]:!room&&!restrained&&requestArc?presence.delivery:[]),
      ...(room?[arrivalHint(room,here,clothingPlan.undressing)]:invitationHint?[invitationHint.text]:[]),
      ...(channel==='in_person'&&!arcPlan?.afterNow?[playerPosePrompt(previewScene.state,participants)].filter(Boolean):[])].join('\n\n');
    // Six choices and a scene update can overflow the three-choice budget
    // even on a short lead. Keep the same per-step cost check, never retry.
    const soloLead=channel==='in_person'&&!guests.length&&!stopping&&body.initiative==='lead';
    const maxTokens=860+guests.length*360+(activity?250:0)+(clothingPlan.active?240:0)+(canDiscussAgreement?120:0)+(requestArc&&!stopping?300:0)+(soloLead&&six?240:0);
    token?.check();
    // At a reunion the first gesture needs the completed line and its mood.
    // Never stream a warmer greeting before learning that he is distressed.
    const preview=!!deferChoices&&playerTurn&&channel==='in_person'&&!guests.length&&!hot&&!intimate&&!physicalNow&&!stopping&&
      !body.pace&&!body.scene_step&&!activity&&!steering&&!chooseTogether&&!wagerDate&&!chapter&&!gesture&&!playerAgreement;
    const gm=playSettings().reply_guard;
    const reviewTurn=!body.scene_step&&!stopping&&!gesturesOnly&&gm!=='off'&&(gm==='on'||(!intimate&&w.aiName?.(purpose)!=='mock'));
    // Keep an autonomous line or a likely local edit out of the preview
    // until the final wording is known. Unaffected responses still stream.
    const checkAddress=channel==='in_person'&&!guests.length&&!stopping&&!gesturesOnly&&speech==='default'&&
      (intimate||body.initiative==='lead'||memo?.scene_control?.mode==='partner')&&recentAddress(ownReplies);
    const checkAction=soloLead&&(gesturesOnly||recentHum(ownReplies));
    const starts=delegated&&!gesturesOnly?repeatedStarts(ownReplies):null;
    const holdDraft=!!(room||address||reunion||approach||gesturesOnly||checkAddress||variety?.trim||checkAction||starts||reviewTurn&&(opener||silent||rhythm));
    const motion=expressive&&requestArc&&presence.motionFocus;
    const instruction=topic?system+'\nMost Palor egy fantáziáról kérdez. A reply első kimondott mondatában a szobatársaddal kapcsolatos saját érdeklődésedre válaszolj. A tényleges jelenet szereplői, helye és érintkezése változatlanok.':
      motion?system+'\nA reply első *mozdulata* válaszolja meg a következő rendezői kérdést. '+motion+
      ' A megoldást írd meg, saját szavaiddal, E/1-ben. A kérdést ne idézd. A mozdulat legyen konkrét és befejezett, utána jöhet a saját érzésed. Palor érzéseit nem tudhatod.':
      invitationHint?.suggest?system+'\nA reply utolsó mondata legyen konkrét meghívás. Kezdd így: „Gyere velem” vagy „Menjünk át”, és tedd hozzá a ragozott helynevet ('+invitationHint.suggest+'). Kérdést ne tegyél fel. Palor válaszáig helyben maradsz.':system;
    let out=quiet?{reply:'*Csendben maradok.*',beat:'talk'}:stopping?localIntimacyStop():await w.ask(instruction,user,maxTokens,{...replyWatcher(holdDraft?null:onReply,preview),purpose,estimateLimit:body.scene_step?STEP_LIMIT_USD:Infinity});
    token?.check();
    const firstTruncated=out?.__truncated===true;
    if(firstTruncated)out={reply:partialJsonString(out.raw,'reply')||''};
    // One review for all speakers and all issues. The opener can have a style
    // problem even though it has no earlier requests to compare against.
    // Play setting reply_guard: 'auto' (real provider only), 'on', 'off'.
    if(reviewTurn&&!firstTruncated){
      const voices=new Map(guestVoices);
      voices.set(cid,{own:ownReplies,name:guests.length?c.name:''});
      const check=o=>{
        const r=String(o?.reply??'');
        const spoken=[{id:cid,text:r},...(Array.isArray(o?.guests)?o.guests:[]).map(x=>({id:'guest:'+matchPerson(guests,x?.name),text:String(x?.text||'')})).filter(x=>voices.has(x.id))];
        const style=reviewSpeech(spoken,voices,playerTurn?text:'');
        const list=!opener&&(ownReplies.length>=3||respondingToOffer)?replyIssues(r,ownReplies,{playerText:respondingToOffer&&playerTurn?text:''}):[];
        if(crossesPace(approach,r))list.push('túlléptél Palor legutóbbi jelzésén');
        if(respondingToOffer&&repeatsOffer(localEvent,r))list.push('a meghívást már elfogadta, mégis újra ugyanazt kérdezted');
        for(const x of spoken.slice(1)){
          const g=voices.get(x.id);
          if(g.own.length>=3&&replyIssues(x.text,g.own).length)list.push(g.name+' sora is ismétlés');}
        return {spoken,style,issues:[...list,...flowIssues(flowPlan,o?.flow,spoken),...clothingIssues(clothingPlan,o?.clothing,spoken)]};};
      let first=check(out);
      if(!guests.length&&!first.issues.length&&first.style.length){
        const shorter=lightenAside(out,ownReplies);
        if(shorter!==out){
          const revised=check(shorter);
          if(!revised.issues.length&&!revised.style.length){out=shorter;first=revised;}
        }
      }
      const {issues,style}=first,ambiguity=opener?[]:ambiguousRequests(flowPlan,out?.flow,first.spoken);
      if((style.length||!opener&&(issues.length||ambiguity.length))&&first.spoken[0].text.trim()){try{
        const note=[issues.length||style.length?rewriteNote(issues,style):'',
          respondingToOffer&&issues.length?'Az előző szöveget tedd félre. Egy rövid, önálló mondatban reagálj arra, ami még nyitott. Ne fűzz össze több külön kérést. Legyen világos, ki mit szeretne és kitől.':'',
          approach?.hint,ambiguity.length?semanticReviewNote(ambiguity):''].filter(Boolean).join('\n');
        const again=await w.ask(instruction,user+'\n\n'+note+'\nELŐZŐ VÁLTOZAT (nem új esemény): '+JSON.stringify({reply:out.reply,guests:out.guests,flow:out.flow,attempts:out.attempts,thread_progress:out.thread_progress}).slice(0,12000),maxTokens,{purpose});
        if(again&&!again.__truncated&&typeof again.reply==='string'&&again.reply.trim()){
          const next=check(again);
          if(improvedDraft(first,next,ambiguity.length>0)&&(!ambiguity.length||validReview(ambiguity,again.intent_review,first.spoken,next.spoken)))out=again;
        }
      }catch{}}
    }
    token?.check();
    if(crossesPace(approach,out?.reply))out=waitInPlace(approach);
    if(checkAddress&&!firstTruncated)out=easeAddress(out,ownReplies);
    if(variety?.trim&&!firstTruncated)out=variety.revise(out);
    if(address)out=addressDraft(out,address);
    if(starts&&!firstTruncated)out=varyStart(out,starts);
    if(checkAction&&!firstTruncated)out=varyAction(out,ownReplies,{silent:gesturesOnly,
      slower:currentInput.pace==='slower'||previewScene.state?.pace==='slower'});
    if(gesturesOnly&&out?.reply)out=gestureReply(out,{intimate,player,settling:beforeArcPhase==='settling'});
    // The guests' lines: only names of guests in this scene, one line each, plain text.
    const guestLines=[];if(guests.length&&Array.isArray(out?.guests))for(const x of out.guests.slice(0,MAX_GUESTS)){
      const gid=matchPerson(guests,x?.name),said=clip(plainText(x?.text),800);if(gid&&said&&!guestLines.some(y=>y.id===gid))guestLines.push({id:gid,text:said});}
    // Plain text only: no control characters or markup from the model.
    const spokenReply=clip(String(out?.reply??'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,''),1500);if(!spokenReply)throw fail('The character did not answer. Try again.',502);
    const {reply,mood:replyMood}=reunionGreeting(gesturesOnly?null:reunion,currentApproach?repairDemonstrative(spokenReply):spokenReply,out?.mood,moods);
    if(holdDraft&&!room)onReply?.(reply);
    // At a paused game clock the first frame in the new room must still
    // follow moved_at. Several readers use a strict timestamp boundary.
    const t=room?new Date(Math.max(+now(),Date.parse(memo.moved_at)+1)).toISOString():iso(),replyId=randomUUID();
    const roomOffer=!topic&&!room&&!stopping&&!pending&&!out?.leaving&&targets.length&&!firstTruncated&&
      proposedRoom(reply,targets,{here,day:k.day,line:replyId,at:t,player});
    // A picture he sends with the reply (phone only), chosen from his own media.
    const sent=channel==='phone'&&typeof out?.photo==='string'&&out.photo!=='none'?await phonePhoto(cid,out.photo,history.slice(-6).map(l=>l.text).join(' ')+' '+text+' '+reply,conv?.id):null;
    // Do not advance the arc, dress the cast, or invent an extra person
    // because a model tagged an imagined encounter as a present one.
    if(topic)out={...out,intimate:false,beat:'talk',scene:sceneNow,visual:memo?.visual||'',scene_label:memo?.scene_label||null,clothing:null};
    const autoIntimate=mayAutoIntimate&&out?.intimate===true&&(!guests.length||physicalNow||['undress','sex'].includes(out.beat));
    const rawBeat=channel==='in_person'?((autoIntimate?BEATS:beats).includes(out?.beat)?out.beat:'talk'):null;
    const arc=topic?arcPlan?.state:intimate||stopping||autoIntimate?commitIntimacyArc(arcPlan,out?.intimacy_arc,{beat:out?.beat===rawBeat?rawBeat:null,
      started:autoIntimate,playerText:opener?'':text,direction:arcDirection,placeId:here?.id||null,firstLine:history.length,spoken:[{id:cid,text:reply},...guestLines.map(g=>({id:'guest:'+g.id,text:g.text}))]}):null;
    const keepsIntimate=(intimate||autoIntimate)&&arc?.phase!=='closed';
    const beat=intimacyArcBeat(arc,rawBeat,arcPlan||undefined);
    const ended=stopping||isIntimacyStop(text)||arc?.phase==='closed'&&beforeArcPhase!=='closed';
    const sexState=channel==='in_person'?turnSexState(history,memo,topic?null:sceneLabel(out),beat,ended,topic?'':reply):null;
    // Owner 2026-11-30: during sex both want, the heart goes up. A stop or a refusal ends the sex
    // state first, so that turn keeps his own reading.
    const spark=!playerTurn?0:sexState===1&&!ended?1:[-1,0,1].includes(Number(out?.spark))?Number(out.spark):0;
    const replyMotion=topic?actionsOnly(reply):reply;
    const bodyUpdate={
      cast:participants,
      lines:[...(playerTurn&&playerMotion?[{speaker:pid,text:playerMotion}]:[]),{speaker:cid,text:replyMotion},...guestLines.map(g=>({speaker:'guest:'+g.id,text:g.text}))],
      at:t,ended:stopping||beat==='after'||['settling','closed'].includes(arc?.phase)
    };
    const pose=channel==='in_person'?turnBody(priorBody,out?.body,bodyUpdate):null;
    const roleScene=pair&&!ended&&(keepsIntimate||sexState===1);
    const paused=beat==='after'||arc?.phase==='settling';
    // Settling is reversible. Even while the contact tracker is empty the
    // same role applies to the reply, both button pages and the next turn.
    let role=roleScene?storedRole:null;
    if(roleScene&&!paused){
      role=sceneRole(storedRole,{player:playerMotion,reply:replyMotion,partner:c.name});
      if(!role&&pose?.acts!==priorBody?.acts)role=initialBodyRole(pose,pair.ids,bodyUpdate.lines);
    }
    const exchange=[{id:cid,text:replyMotion}],guestSpoken=guestLines.map(g=>({id:'guest:'+g.id,text:g.text}));
    if(addressed.length)exchange.unshift(...guestSpoken);
    else exchange.push(...guestSpoken);
    if(playerMotion)exchange.unshift({id:pid,text:playerMotion});
    const resolveScene=(tracked,currentRole,proposal)=>advanceScene(beforeScene,{...currentInput,turnId:replyId,
      lines:exchange,arc,at:t,paused,ended,proposal,roles:roleIds(pair?.ids,currentRole),body:consistentBody(tracked,currentRole,pair)});
    const resolved=resolveScene(pose,role,out?.body),turnPose=resolved.body;
    const scope=learningScope&&{...learningScope,context:keepsIntimate||sexState===1?'intimate':learningScope.context};
    const preferences=scope&&scope.context!==learningScope.context?sceneLearning.read(scope):learned;
    const planFor=(result,direction)=>choicePlan(result.state,{cast:participants,body:result.body,role:direction,last:exchange.at(-1)?.text,learned:preferences});
    const plan=planFor(resolved,role);
    const receiving=guests.length>0&&palorReceiving([...history.slice(-8),{speaker:'palor',text:player},{speaker:'character',text:reply}]);
    const choices=pickChoices(out?.choices,{max:6,recent:[...recentLines,text],previous,role:role??undefined,receiving,plan});
    const spokenNow=[{id:cid,text:replyMotion},...guestLines.map(g=>({id:'guest:'+g.id,text:g.text}))];
    const turnClothing=clothingPlan.enabled?commitClothing(clothingPlan,withNarratedClothing(clothingPlan,out?.clothing,spokenNow),spokenNow):null;
    const scene=channel==='in_person'&&!topic&&!ended&&playSettings().auto_scene!==false?await sceneFor({cid,conv,beat,body:turnPose,
      previousScene:()=>projectSnapshot(conv,history),
      clothing:clothingView({clothing:turnClothing},visibleCast),
      context:room?memo.scene:history.slice(-6).map(l=>l.text).join('. '),
      currentTurn:[opener?'':text,reply,...guestLines.map(g=>g.text),activity&&out?.activity==='accepted'?activity.label:''].filter(Boolean).map(line=>clip(line,300)).join('. '),here}):null;
    token?.check();
    let acceptedFlow,bookedWager,roomUndo;
    if(room){await tree();token?.check();}
    transaction(()=>{
      // Closed while he was answering (stale close, another device): never add lines to a closed talk.
      if(silent||wagerDate)checkSilentScene(here,[cid]);
      if(conv&&!one("SELECT 1 FROM play_conversations WHERE id=? AND status='open' AND rewound_at IS NULL",conv.id))throw fail('This conversation has ended.',409);
      if(room)roomUndo=moveOnAnswer(room,sourceRoom,c,conv,t,advanceTime);
      if(conv!==savedConversation){
        const updated=run('UPDATE play_conversations SET location_id=?,memo_json=? WHERE id=? AND location_id IS ? AND memo_json IS ?',conv.location_id,conv.memo_json,conv.id,savedConversation.location_id,savedConversation.memo_json);
        if(!updated.changes)throw fail('Időközben megváltozott a jelenet. Nyisd meg újra a beszélgetést.',409);
      }
      const priorRowid=one('SELECT coalesce(max(rowid),0) n FROM active_play_lines WHERE conversation_id=?',id).n,beforeIntimateFlag=!!one('SELECT 1 FROM play_conversation_flags WHERE conversation_id=?',id);
      if(!conv)run("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at,mode) VALUES(?,?,?,?,?,?,'open',?,?)",id,cid,channel==='phone'?null:here?.location_id||null,channel,k.day,k.slot,t,keepsIntimate?'intimate':'normal');
      else if(keepsIntimate&&conv.mode!=='intimate')run("UPDATE play_conversations SET mode='intimate' WHERE id=?",id);
      else if(arc?.phase==='closed'&&conv.mode==='intimate')run("UPDATE play_conversations SET mode='normal' WHERE id=?",id);
      if(channel==='in_person')rememberStreetTalk(id,here);
      if(intimate||autoIntimate)run('INSERT OR IGNORE INTO play_conversation_flags VALUES(?,?)',id,t);
      if(storyStage)w.storyThreads.noteShown(id,cid,storyStage,{day:k.day,slot:SLOTS[k.slot_index].id});
      const playerLineId=playerTurn?randomUUID():null;
      if(playerLineId){
        const takingKey=episode?.takingKey(id,text);
        run('INSERT INTO play_lines VALUES(?,?,?,?,?)',playerLineId,id,'palor',text,t);
        const company=guests.length?{company:[c.name,...guests.map(g=>g.name)],participant_ids:[cid,...guests.map(g=>'guest:'+g.id)]}:{partner:c.name,partner_id:cid};
        recordSpeech(playerLineId,t,{...company,channel,...(channel==='in_person'?{place:sourceRoom?.name,location_id:sourceRoom?.location_id}:{}),
          ...(room?{move_accepted:true,from_node_id:room.from,to_node_id:room.id}:{}),
          ...(chooseTogether?{move_accepted:out?.move_together==='accepted'&&!out?.leaving,from_node_id:here?.id}:{}),
          ...(body.selected_offer===true&&offered.includes(text)?{selected:true}:{}),...(activity?{activity:activity.label,accepted:out?.activity==='accepted'}:{}),...(takingKey?{action:'Palor átvette a felkínált kulcsot.'}:{})},offered,text);
        episode?.record(playerLineId,text,id,takingKey,game);
        chapter?.commit(playerLineId,[{id:cid,text:reply}]);
      }
      if(!quiet)initiatives.recordLine(localEvent,playerLineId,text,{stop:stopping||isIntimacyStop(text)});
      // The guest Palor spoke to answers first (owner 2026-11-19), then the partner's reply.
      const guestFirst=addressed.length>0,putGuests=()=>{for(const g of guestLines){const lid=randomUUID();run('INSERT INTO play_lines VALUES(?,?,?,?,?)',lid,id,'character',g.text,t);run('INSERT INTO play_line_speaker VALUES(?,?)',lid,'guest:'+g.id);g.line_id=lid;}};
      if(guestFirst)putGuests();
      run('INSERT INTO play_lines VALUES(?,?,?,?,?)',replyId,id,'character',reply,t);
      if(mayOfferKey&&out?.offers_locker_key===true)episode.offerKey(replyId,reply);
      if(playerLineId&&game?.prize)episode.recordPrize(replyId,game,reply);
      if(playerTurn||mayInviteJoint)episode?.jointAnswer(replyId,opener?'':text,out?.sauna_round,reply);
      if(canDiscussAgreement)agreements.recordTurn({cid,conversationId:id,playerAction:playerAgreement,playerLineId,
        npcAction:autoIntimate||['undress','sex'].includes(beat)?null:out?.agreement,npcLineId:replyId,reply,at:t});
      if(sent)run('INSERT INTO play_line_media VALUES(?,?,?,?,?,?)',replyId,sent.media_id,sent.kind,sent.level,JSON.stringify(sent.reasons),t);
      run('INSERT INTO play_line_meta(line_id,beat,spark,choices_json,intimate,sex_active) VALUES(?,?,?,?,?,?)',replyId,beat,spark,JSON.stringify(choices),arc?.phase==='closed'?0:guests.length&&typeof out?.intimate==='boolean'?(out.intimate?1:0):null,sexState);
      if(!guestFirst)putGuests();
      // Only a public typed line or a verified button counts. Exclude
      // scripted moves, system-generated lines, retries and stale edits.
      if(!topic&&scope&&playerLineId&&!regenerated&&!ended&&!gesture&&!activity&&!playerAgreement&&!body.pace&&
        !wagerDate&&!chooseTogether&&!summonNote&&!body.photo_id&&!chapter&&!body.weekend&&!body.wager_secret){
        const edit=body.edited_offer;
        const original=edit&&edit.reply_id===history.at(-1)?.id&&offered.includes(edit.text)?edit.text:null;
        const selected=body.selected_offer===true&&offered.includes(text);
        if((!edit||original&&!body.selected_offer)&&(!body.selected_offer||selected)){
          sceneLearning.record({...scope,conversationId:id,playerLineId,replyId,playerText:text,replyText:reply,
            priorText:history.at(-1)?.text,cast:participants,state:resolved.state,selected,original});
        }
      }
      appointmentRules.markMet(date,id,t);
      if(missed)run('UPDATE play_dates SET missed_noted_at=? WHERE appointment_id=?',t,missed.appointment_id);
      if(threads.lapsed.length)w.noteLapsed(threads.lapsed.map(x=>x.id));
      {const plain=s=>s.replace(/[\u0000-\u001f\u007f]/g,' ').trim();
        const newMemo=wantMemo&&typeof out?.memo==='string'&&out.memo.trim()?{text:clip(plain(out.memo),800),lines:history.length+(playerTurn?2:1)+guestLines.length}:(memo?.text?{text:memo.text,lines:memo.lines}:{});
        if(wantMemo&&!guests.length&&Array.isArray(out?.landmarks))newMemo.landmarks=landmarkIndex(lines(id),out.landmarks);
        const newScene=typeof out?.scene==='string'&&plain(out.scene)?clip(plain(out.scene),300):sceneNow;
        acceptedFlow=commitFlow(flowPlan,out?.flow,[{id:cid,text:reply,line_id:replyId},...guestLines.map(g=>({id:'guest:'+g.id,text:g.text,line_id:g.line_id}))],out?.attempts);
        const storyProgress=storyPlan&&(storyPlan.stages.length||storyPlan.progress.completed.length)?w.storyThreads.commitSceneProgress(storyPlan,out?.thread_progress,{playerText:text,spoken:[{id:cid,text:reply,line_id:replyId},...guestLines.map(g=>({id:'guest:'+g.id,text:g.text,line_id:g.line_id}))],turn:acceptedFlow.turn}):null;
        const tracked=turnPose;
        const next={...memo,...newMemo,...(arrival?{entry_pose:arrival}:{}),...(visitPlan?{visit_plans:visitPlan.state}:{}),...(tracked?{body:tracked}:{}),...(channel==='in_person'?{visual:clip(plainText(typeof out?.visual==='string'?out.visual:''),700),skip_scene_photo:!!(topic||ended)}:{}),...(newScene?{scene:newScene}:{}),flow:acceptedFlow,...(arc?{intimacy_arc:arc}:{}),...(clothingPlan.enabled?{scene_label:sceneLabel(out),clothing:turnClothing}:{}),...(storyProgress?{story_progress:storyProgress}:{})};
        if(channel==='in_person'){
          next.scene_state=resolved.state;
          const sample=presence.commit({state:resolved.state,speakers:[cid],ended,paused,started:autoIntimate&&!guests.length});
          if(sample)next.intimate_presence=sample;
          else delete next.intimate_presence;
          if(ended)delete next.scene_control;
        }
        if(approach&&!ended)next.approach_pace=approach.pace;
        else delete next.approach_pace;
        if(roleScene)next.scene_roles=roleIds(pair.ids,role);
        else if(ended||(!keepsIntimate&&sexState!==1))delete next.scene_roles;
        if(channel==='in_person')next.expressions=replyMood?{[cid]:replyMood}:{};
        if(chooseTogether)next.move_reply=replyId;
        if(roomOffer)next.room_offer=roomOffer;
        else delete next.room_offer;
        if(gesture&&(!ended||gesture.action.kind==='tradition'&&!stopping))Object.assign(next,closeness.record(memo,gesture,playerLineId,[{id:cid,text:reply,line_id:replyId}]));
        else if(!gesture&&!ended&&playerLineId&&scope?.context==='intimate')Object.assign(next,closeness.recordExchange(memo,id,cid,pid,playerLineId));
        delete next.activity_invitation;delete next.breakfast_invite;delete next.walk_offer;
        if(wagerDate){
          next.side_game=wagerDates.commit(cid,wagerDate,reply,memo.side_game);
          bookedWager=next.side_game.booked;
        }else if(sideTurn||memo?.side_game)next.side_game=sideTurn?sideTurn.commit([{id:cid,text:reply}]):null;
        if(opener&&episode?.isBeach&&walkOffer(out?.walk_offer,reply)&&episode.walkReturn(id))next.walk_offer=true;
        const invite=invitationFor(suggestion,out?.activity_invitation,reply,here?.location_id,k.day,k.slot_index);
        if(invite)next.activity_invitation=invite;
        if(suggestion?.breakfast)next.breakfast_invite=suggestion.id;
        if(Object.keys(next).length&&JSON.stringify(next)!==(conv?.memo_json||''))run('UPDATE play_conversations SET memo_json=? WHERE id=?',JSON.stringify(next),id);}
      if(channel==='in_person')rememberTurnPictures(id,{members:[cid],here,priorHere:sourceRoom,k,priorMemo:sourceMemo,priorRowid,silent,initiative:body.scene_step?null:body.initiative});
      if(scene)saveCatalogueScene(replyId,scene,beat,t);
      if(playerLineId&&!room&&!roomOffer&&!summonNote&&!wagerDate&&!activity&&!stopping&&!intimate&&!guests.length)dialogueMeetings.record(id);
      turnRevisions.record(replyId,id,{palor_text:playerTurn?text:null,agreement:playerAgreement,
        ...(wagerDate?{wager_date:wagerDate.request,booked_wager:bookedWager,wager_location:wagerDate.location}:{}),
        ...(roomUndo?{room_move:roomUndo}:{}),memo_json:(room?savedConversation:conv)?.memo_json||null,mode:conv?.mode||'normal',had_intimate_flag:beforeIntimateFlag,line_ids:all('SELECT id FROM active_play_lines WHERE conversation_id=? AND rowid>? ORDER BY rowid',id,priorRowid).map(row=>row.id)});
    });
    // Step 2 (owner 2026-11-24): a second, short call writes the suggestions from Palor's side (his
    // voice, the player's own lines, the scene facts) instead of the partner's model writing them as
    // an afterthought. Six candidates, judged like the reply's own; any failure keeps those. Off with
    // the play setting palor_suggestions:'inline'; with the mock provider only when set to 'separate',
    // so request-order tests keep one call per turn.
    const saved=one('SELECT memo_json FROM play_conversations WHERE id=?',id)?.memo_json;
    const tracked=JSON.parse(saved||'{}')?.body;
    let bodyStatus=null;
    {const mode=playSettings().palor_suggestions;
      // Owner 2026-11-30: in an intimate scene too – there the partner's model mirrored its own
      // acts into Palor's suggestions ("nyomom a farkam beléd" while the partner was inside Palor).
      if(!body.scene_step&&!stopping&&mode!=='inline'&&(mode==='separate'||(!useOpenAI&&w.aiName?.(purpose)!=='mock'))){
        try{const label=l=>(l.speaker==='palor'?'Palor':isGuestLine(l)?l.speaker_name:c.name)+': '+l.text;
          const transcript=[...history.slice(-8).map(label),...(playerTurn?['Palor: '+text]:[]),...(guestFirst2(guestLines,addressed)?guestLines.map(g=>guests.find(x=>x.id===g.id)?.name+': '+g.text):[]),c.name+': '+reply,...(guestFirst2(guestLines,addressed)?[]:guestLines.map(g=>guests.find(x=>x.id===g.id)?.name+': '+g.text))];
          const windingDown=['settling','closed'].includes(arc?.phase);
          const heat=!windingDown&&(hot||out?.intimate===true||['undress','sex'].includes(beat));
          const p=palorSidePrompt({situation:[scenePrompt(resolved.state,participants),preferences?.playerPrompt].filter(Boolean).join('\n'),partner:c.name,guests:guests.map(g=>g.name),hot:heat,role,phone:channel==='phone',windingDown,voice,playerOwn,scene:typeof out?.scene==='string'?out.scene:sceneNow,transcript,previous:[...choices.slice(0,3),...prevChoices,...palorLast],settled:flowSuggestionContext(acceptedFlow),body:priorBody?.owner?{...tracked,owner:priorBody.owner}:tracked||null});
          const suggest=()=>w.ask(p.system+visitGrounding(visitSetting),p.user,heat?900:420,{purpose});
          const select=(side,currentRole=role,currentPlan=plan,deferred=false)=>augmentChoices(choices,side?.choices,
            {recent:[...recentLines,text,reply],previous,role:currentRole??undefined,receiving,plan:currentPlan,guard:currentPlan?.guard,deferred});
          // Only a pure suggestion request can trail the saved turn. A body
          // update, guest or joint move must settle before the next action.
        if(deferChoices&&!room&&!heat&&!roleScene&&!guests.length&&!chooseTogether&&channel==='in_person'){
            deferChoices(async()=>{
              const picked=select(await suggest(),role,plan,true);
              if(picked===choices)return null;
              const c=one("SELECT * FROM play_conversations WHERE id=? AND status='open' AND rewound_at IS NULL",id);
              if(!c||c.memo_json!==saved||c.location_id!==here.location_id||one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',id)?.id!==replyId)return null;
              run('UPDATE play_line_meta SET choices_json=? WHERE line_id=?',JSON.stringify(picked),replyId);
              return {conversation_id:id,reply_id:replyId,...choicePages(c)};
            });
          }else{
            const side=await suggest();
            token?.check();
            // Body tracker (2026-11-30): the same call filled "body" first; only grounded entries are kept,
            // written into this turn's memo (not if the turn was taken back meanwhile).
            if(heat)bodyStatus=side?.body?'model_ungrounded':'model_no_body';
            let currentRole=role,currentPlan=plan;
            if(heat&&side?.body){
              const proposal=turnBody(tracked,side.body,bodyUpdate);
              const firstRole=roleScene&&!role&&!paused&&proposal?.acts!==tracked?.acts?initialBodyRole(proposal,pair.ids,bodyUpdate.lines):null;
              const supplement=resolveScene(proposal,role||firstRole,side.body);
              const next=supplement.body;
              const update=JSON.parse(saved||'{}');
              update.scene_state=supplement.state;
              if(firstRole)update.scene_roles=roleIds(pair.ids,firstRole);
              if(next&&next!==tracked&&run("UPDATE play_conversations SET memo_json=? WHERE id=? AND memo_json=? AND EXISTS(SELECT 1 FROM active_play_lines WHERE id=?)",JSON.stringify({...update,body:next}),id,saved,replyId).changes){
                bodyStatus='model';
                currentRole=firstRole||role;
                currentPlan=planFor(supplement,currentRole);
              }
            }
            const picked=select(side,currentRole,currentPlan);
            if(picked!==choices)run('UPDATE play_line_meta SET choices_json=? WHERE line_id=?',JSON.stringify(picked),replyId);
          }
        }catch(e){bodyStatus='error: '+clip(String(e?.message||e),120);}
      }}
    token?.check();
    // Owner 2026-12-01: the body tracker recorded nothing in the Pákozdi scene. When the side call gave no
    // grounded body, this turn's own narration is read (one-to-one, physical scenes); the result is noted.
    if(bodyStatus)run("UPDATE play_conversations SET memo_json=json_set(coalesce(memo_json,'{}'),'$.body_status',?) WHERE id=? AND EXISTS(SELECT 1 FROM active_play_lines WHERE id=?)",bodyStatus,id,replyId);
    // Talking takes time (game clock, owner decision D1); an accepted activity takes its own time (E3).
    const accepted=!!activity&&out?.activity==='accepted';
    if(room&&advanceTime&&room.minutes>0)gameClock?.advance(room.minutes,'travel');
    if(advanceTime)gameClock?.advance(accepted?activity.minutes:TALK_MINUTES,accepted?'activity':'talk');
    if(advanceTime)roomLife.step();
    if(sent)director.markShown(sent.media_id,'phone',[cid]);
    // E4: he wants to end the talk (a short reason, shown beside his reply; not stored).
    const leaving=typeof out?.leaving==='string'?clip(out.leaving.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,'').trim(),160):'';
    if(channel==='in_person')rememberPicture(id,replyId);
    return {...conversationView(id,replyMood),...(room?{room_move:{...roomCard(room),from_id:room.from}}:{}),...(leaving?{leaving}:{}),...(chooseTogether?{moveTogetherAccepted:out?.move_together==='accepted'&&!leaving}:{}),...(activity?{activity:{id:activity.id,label:activity.label,minutes:activity.minutes,accepted},clock:clock()}:{})};
  }
  // Which participant a name from the AI means: the full name, or one word of it (Hungarian
  // names put the given name last, "Teszt Béla" → "Béla"), but only when exactly one fits.
  const matchPerson=(people,name)=>{const key=String(name||'').trim().toLocaleLowerCase('hu');if(!key)return null;
    const exact=people.find(c=>c.name.toLocaleLowerCase('hu')===key);if(exact)return exact.id;
    const hits=people.filter(c=>{const n=c.name.toLocaleLowerCase('hu');return n.split(/[\s-]+/).includes(key)||n.startsWith(key+' ');});
    return hits.length===1?hits[0].id:null;};
  // ---- group scenes: Palor with 2–4 people at the same place, one AI call per turn ----------
  // Everyone answers in their own voice; nobody has to speak every turn. Intimate group
  // scenes require the existing closeness gate for the whole cast. Knowledge boundary as in 1:1 talks:
  // each character knows only his own side of the relationship, never Palor's private notes.
  async function groupTalk(body,{onReply=null,invitation=null}={}){
    body=currentPlayTurn(body);
    if(body.wager_date!==undefined)throw fail('A szkanderrandi csak kettesben egyeztethető.');
    checkIds(body,['conversation_id','pace','address_id']);
    checkInitiative(body,true);
    if(body.pace!==undefined&&(!PACES.includes(body.pace)||!body.conversation_id))throw fail('Unknown pace.');
    const lockKey='group:'+(body.conversation_id||'new');
    // A real stop preempts an in-progress reply. Never resubmit the outstanding
    // provider request and never let it append a turn after the stop.
    const pending=pendingGroups.get(lockKey);
    const stop=body.pace==='stop'||(!body.pace&&typeof body.text==='string'&&body.text.trim().length<=2000&&isIntimacyStop(body.text));
    if(inFlight.has(lockKey)&&!(stop&&pending?.interruptible&&!invitation&&body.conversation_id&&!body.character_ids&&!body.address_id))throw fail('They are still answering. Wait a moment.',409);
    const token={invitation,interruptible:false,current:()=>pendingGroups.get(lockKey)===token};
    token.check=()=>{if(!token.current())throw fail('Palor megállította a jelenetet.',409);};
    pendingGroups.set(lockKey,token);inFlight.add(lockKey);
    try{return await groupTalkOnce(body,onReply,token);}
    finally{if(token.current()){pendingGroups.delete(lockKey);inFlight.delete(lockKey);}}
  }
  async function groupTalkOnce(body,onReply,token,steering=''){
    const {invitation}=token;
    const opener=body.opener===true&&!body.conversation_id,text=body.pace?PACE_TEXT[body.pace]:typeof body.text==='string'?body.text.trim():'';
    const silent=!!body.initiative,playerTurn=!opener&&!silent;
    const requested=body.character_ids;
    if(requested!==undefined&&(!opener||!Array.isArray(requested)||requested.length<2||requested.length>4||requested.some(id=>typeof id!=='string'||!id)||new Set(requested).size!==requested.length))throw fail('A csoporthoz 2–4 különböző szereplőt válassz.');
    if(playerTurn&&(!text||text.length>2000))throw fail('Write what Palor says (at most 2000 characters).');
    const pid=w.palor()?.id;if(!pid)throw fail('No character named Palor exists.',409);
    let conv=body.conversation_id?one('SELECT * FROM play_conversations WHERE id=?',body.conversation_id):null;
    if(body.conversation_id&&(!conv||conv.mode!=='group'))throw fail('Conversation not found',404);
    if(conv&&(conv.status!=='open'||conv.rewound_at))throw fail('This conversation has ended.',409);
    const nodes=await tree(),here=sceneNode(currentNode(nodes));if(!here)throw fail('Palor is not at a place.',409);
    const visitSetting=visitSettingAt(here);
    const present=presentAt(here),cast=new Map(w.meetable().map(c=>[c.id,c]));
    if(requested?.some(id=>id===pid||!present.includes(id)||!cast.has(id)))throw fail('A kiválasztott szereplők egyike már nincs itt vagy nem megszólítható. Válassz újra.',409);
    const ids=conv?listeningGroup(conv,participantsOf(conv)).filter(id=>present.includes(id)&&cast.has(id)):requested||present.filter(id=>cast.has(id)).slice(0,4);
    if(silent&&conv&&(ids.length<2||conv.channel!=='in_person'||conv.location_id!==(here.location_id||null)))throw fail('Ez a társaság már nincs itt.',409);
    if(body.leader_id&&!ids.includes(body.leader_id))throw fail('A kiválasztott férfi már nincs a társaságban.',409);
    if(body.sauna_round===true){
      const pair=opener&&requested?.length===2&&venueStyle(here)==='sauna_corridor'&&venueEpisode(here,[ids[0]]);
      if(!pair||encounters.joint(ids[0],here.location_id,pair,ids)?.person?.id!==ids[1])
        throw fail('A közös körhöz két friss meghívás kell az itt lévő férfiaktól.',409);
    }
    if(body.address_id!==undefined&&(opener||!ids.includes(body.address_id)))throw fail('A megszólított férfi már nincs itt.',409);
    const chapter=weekend.prepare(body,conv);
    const gesture=closeness.select(body,conv,ids,here.location_id);
    if(invitation&&invitation.invitees.some(x=>!ids.includes(x.id)))throw fail('A társaság közben megváltozott. Válassz újra.',409);
    const parsed=narratorInput(body.pace||invitation?'':body.text);
    // The company broke up (time passed, people left): close the scene with its save point
    // instead of leaving it open and refusing every line.
    if(conv&&ids.length<2&&!parsed.requests.length){
      if(body.pace==='stop'||isIntimacyStop(text)){closeWitnessed(conv);return {...conversationView(conv.id),dispersed:true};}
      return {...await groupEnd(conv),dispersed:true};
    }
    if(ids.length<2)throw fail('A group scene needs at least two people here who can talk.',409);
    const k=clock(),history=conv?lines(conv.id):[],people=ids.map(id=>cast.get(id)).filter(Boolean);
    if(parsed.requests.length)return narratorTurn(body,parsed,people,(next,direction)=>groupTalkOnce(next,onReply,token,direction));
    const direction=sceneDirection(conv?.id,steering);
    const offered=playerTurn?speechOffers(conv,history,body,{group:true}):[];
    const names=people.map(c=>c.name);
    const groupCandidates=w.storyThreads?people.flatMap(c=>[...(conv?w.storyThreads.shownIn(conv.id,c.id):[]),w.storyThreads.stageFor(c.id,{day:k.day,weekday:weekdayOf(k.day),slot:SLOTS[k.slot_index].id})]).filter(Boolean):[];
    const storyPlan=w.storyThreads?.sceneProgressPlan({conversationId:conv?.id,memo:conv?.memo_json,stages:groupCandidates});
    const groupStages=people.map(c=>groupCandidates.find(s=>s.character_id===c.id&&storyPlan?.stages.some(x=>x.stage_id===s.stage_id))).filter(Boolean);
    if(storyPlan)storyPlan.stages=storyPlan.stages.filter(s=>groupStages.some(x=>x.stage_id===s.stage_id));
    const flowPlan=prepareFlow({initiative:body.initiative,memo:conv?.memo_json,cast:people.map(c=>({id:c.id,name:c.name,profile:c.profile,inner:w.inner?.current(c.id),lapsed:w.openThreadsFor(c.id,k.day).lapsed,person:'ő',want:w.wants?.aim(c.id)})),playerText:opener?'':text,history,day:k.day});
    const groupMemo=groupMemoOf(conv);
    const arrival=conv?null:await arrivalPose(here,ids);
    const witnessed=Object.fromEntries(ids.map(cid=>[cid,initiatives.forTalk(cid,here.location_id,ids,groupMemo?.visit_plans?.[cid]?.initiative_id)]).filter(([,event])=>event));
    if(!conv&&opener&&ids.length===2){
      const signal=initiatives.visible(here);
      if(signal?.kind==='signal_partner'&&ids.includes(signal.actor_id)&&ids.includes(signal.target_id)){
        witnessed[signal.actor_id]={id:signal.id,kind:signal.kind,
          hint:'Palor ezt látta az imént: '+signal.text+' Innen folytasd, a másik férfi maga reagáljon. Az intés okát és a privát előzményeket ne találd ki.'};
      }
    }
    const visibleCast=clothingCast(visitSetting,people,[],conv,here.location_id);
    const clothingPlan=prepareClothing({memo:groupMemo,cast:visibleCast,playerId:pid,playerText:opener?'':text});
    const expressionsFor=expressionMenu({cast:visibleCast,here,history,memo:groupMemo,mode:'group'});
    const gStage=dialogueStage();
    const lastGroupBeat=history.findLast(line=>line.beat&&line.created_at>(groupMemo.moved_at||''))?.beat;
    const groupActive=groupIsIntimate(groupMemo,lastGroupBeat);
    if(body.pace&&!groupActive)throw fail('Pace controls work inside an intimate scene.',409);
    const invitedKiss=playerTurn&&gStage==='intimate'&&groupKissInvitation(text)&&
      people.every(c=>adultCastMember(c.id,c.profile,k.day));
    const useOpenAI=everydayOpenAI(conv,text,history,groupActive||invitedKiss);
    const purpose=useOpenAI?'openai-dialogue':'play';
    const intimateCue=groupActive||invitedKiss||INTIMATE_WORDS.test(text)||['kiss','flirt'].includes(lastGroupBeat);
    const gIntimate=!useOpenAI&&gStage==='intimate'&&(intimateCue||people.some(c=>intimacyStage(c.id)==='intimate')),gBeats=gIntimate?BEATS:['talk','flirt'];
    const groupStop=groupActive&&(body.pace==='stop'||isIntimacyStop(text));
    token.interruptible=groupActive&&!groupStop;
    const groupPace=groupStop?'stop':gesture?.hold?'slower':body.pace;
    // Eligibility for the scene is shared. A greeting from a familiar man or
    // an earlier flirt alone does not open a stranger's full profile.
    const intimateProfiles=people.map(c=>gIntimate&&(groupActive||INTIMATE_WORDS.test(text)||intimacyStage(c.id)==='intimate'));
    const arcPlan=prepareIntimacyArc({enabled:gIntimate||groupStop,active:groupActive,pace:groupPace,
      memo:groupMemo,history,playerId:pid,canRestart:true,cast:[{id:pid,name:'Palor'},
        ...people.map((c,i)=>intimateProfiles[i]?c:{id:c.id,name:c.name})]});
    const id=conv?.id||randomUUID();
    const named=opener?[]:people.filter(c=>c.name.split(/[\s-]+/).filter(x=>x.length>=3).some(tok=>[tok,tok.replace(/a$/i,'á').replace(/e$/i,'é')].some(v=>new RegExp('(^|[^\\p{L}])'+v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu').test(text))));
    const selected=controlView(conv,ids,groupMemo).control_leader_id;
    if(body.leader_id&&steppedOut(groupMemo,body.leader_id))
      throw fail('A kiválasztott férfi már kiszállt a jelenetből.',409);
    const leader=cast.get(body.leader_id||(body.initiative==='lead'?selected:null));
    const participants=sceneCast([{id:pid,name:'Palor'},...people]);
    const beforeScene=readScene(groupMemo,participants);
    const groupInput={cast:participants,previousBody:groupMemo.body,pace:groupPace,gesture,
      ...(leader&&body.initiative==='lead'?{control:{leader_id:leader.id}}:{})};
    const previewScene=advanceScene(beforeScene,{...groupInput,turnId:'preview',body:groupMemo.body,
      lines:playerTurn?[{id:pid,text}]:[],ended:groupStop||isIntimacyStop(text)});
    const six=!groupStop&&(groupActive||!!scenePrompt(previewScene.state,participants));
    const arcDirection=chooseIntimacyDirection({plan:arcPlan,scene:previewScene.state,seed:`${id}:${here.id}`,placeKind:kindOf(here),
      late:k.slot_index===3,playerText:opener?'':text,recentLines:history.slice(-6).map(line=>line.text),
      lastEncounter:arcPlan&&!arcPlan.state?.directions?.length?lastIntimacyDirections(null,ids):[],addressed:named.length>0});
    const focus=conversationFocus({opener,group:true,intimate:groupActive&&!groupStop,initiative:body.initiative,leader:leader?.name});
    const system=focus+visitGrounding(visitSetting)+"\n\n"+`Egy élő világ társas jelenetét írod: Palor ${names.join(', ')} társaságában van itt: ${here.path||here.name}, ${k.weekday} ${k.slot}. Mindenki a saját hangján, magyarul szól. Akinél most a szó van, néhány mondatban kibonthatja, amit mond vagy átél. A társa akár egy félmondattal is más irányt adhat a beszélgetésnek. Ha Palor átadja a szót, az egyikük vegye fel társa előző gondolatát, a másik pedig felelhessen neki ugyanebben a körben. A megszólalásokat elhangzási sorrendben add vissza. Aki csak figyel, kimaradhat. Mindenki csak a saját szavait és látható tetteit mondja; senki nem dönt egy másik szereplő szavairól, gondolatairól vagy érzéseiről, és Palor helyett soha senki nem beszél. ${GROUP_NARRATION_RULE} A profiljukból, a Palorhoz fűződő kapcsolatukból, saját emlékeikből, a mai napjukból ÉS a jelen beszélgetés hallható megszólalásaiból${silent?'':', Palor aktuális üzenetéből'} dolgozz; ne találj ki új tényt a múltról. Palor titkos érzéseit senki nem ismeri. Mindenki felnőtt. ${gIntimate?'A jelenet szexuálissá is válhat, ha a résztvevők tényleg odáig jutnak és akarják. Akkor írd nyíltan, kendőzetlenül, mindenki a saját hangján, a vágyai és a profiljában leírt szexuális preferenciái szerint; bárki kezdeményezhet, és bárki nemet mondhat vagy kiszállhat.':'Ez társas jelenet: nincs benne intim vagy szexuális tartalom.'} "beat": a ténylegesen elért állapot, a megadott értékekből. ${CHOICE_RULES(gIntimate,{group:true,six})} ${FLOW_OUTPUT_RULE} Csak JSON: {"replies":[{"name":"${leader?.name||names[0]}","text":"..."}],"beat":"${gBeats.join('|')}","choices":${six?'[{"slot":"folytatás|reakció|szó|változtatás|kezdeményezés|ötlet","text":"..."}]':'["...","...","..."]'},"flow":[],"attempts":[],"thread_progress":[]${clothingResponseField(clothingPlan)}${sceneLabelField}} – 1-3 válasz, csak ezektől: ${names.join(', ')}.`;
    // E11 (2026-11-21): one shared detail level for the whole company, inner life kept.
    if(body.address_id)named.splice(0,named.length,people.find(c=>c.id===body.address_id));
    const groupPlaceOffers=new Map(await Promise.all(people.map(async c=>[c.id,(await availableActivities(c.id)).activities])));
    const speakers=people.map(c=>({...c,profile:dialogueProfile(c.profile)}));
    const castText=castProfileTexts(speakers.map(c=>c.profile),{explicit:gIntimate,intimate:gIntimate,intimateProfiles,flirt:!useOpenAI&&gStage!=='none',secrets:true,preferencesInArc:!!arcPlan,
      omitSamples:groupActive||body.initiative==='lead'||groupMemo.scene_control?.mode==='partner'});
    const presence=presenceFor({people,pid,here,conv,memo:groupMemo,history,k,group:true,useOpenAI,
      active:gIntimate&&intimateCue,after:groupMemo.intimacy_arc?.phase==='settling'||lastGroupBeat==='after',
      blocked:groupStop||gesture?.action?.kind==='quiet',initiative:body.initiative,pace:groupPace,scene:previewScene.state,
      focusId:leader?.id||body.address_id||(named.length===1?named[0].id:null),
      text:playerTurn?text:'',react:!!(gesture||invitation||named.length)});
    const block=c=>{const level=w.levelOf(c.id,pid);const note=one('SELECT description FROM relationships WHERE source_id=? AND target_id=?',c.id,pid)?.description||'';
      const others=people.filter(o=>o.id!==c.id).map(o=>{const r=one('SELECT description FROM relationships WHERE source_id=? AND target_id=?',c.id,o.id)?.description;return r?`${o.name}: ${clip(r,200)}`:'';}).filter(Boolean);
      const recalled=w.recallMemories(c.id,{about:['Palor'],place:here.name||'',text,limit:6,excludePrivate:true});
      const expressions=expressionsFor(c.id);
      const fix=[...presence.hints(c,level>0),flirtingStyle(c.profile,{level:level??0,stage:gStage}),expressions.length?'A saját replies sorod mood mezőjében választhatsz a látható arckifejezéseidből: '+expressions.join(', '):'','FELAJÁNLHATÓ KÖZÖS PROGRAMOK: '+(groupPlaceOffers.get(c.id)||[]).map(a=>a.label+' ('+a.minutes+' perc)').join('; '),directorText(c.id),w.experiences?.prompt(c.id,{targetId:pid,person:'ő'}),recalled.length?'SAJÁT EMLÉKEI:\n'+recalled.map(m=>'- '+clip(m,300)).join('\n'):''].filter(Boolean).join('\n');
      return `## ${c.name}\nPROFIL:\n${castText.texts[people.indexOf(c)]}${fix?'\n'+fix:''}${w.inner?w.inner.promptLines(c.id,k.day,c.profile,{person:'ő',omitWants:true}).map(x=>'\n'+x).join(''):''}${appraisalLines(c.profile,{person:'ő'}).map(x=>'\n'+x).join('')}${(()=>{const st=w.inner?.current(c.id);return '\n'+stanceLines(c.profile,{inner:st,effective:effectiveIntensity(st,k.day,c.profile),level:level??0,person:'ő'}).join(' ');})()}${w.wants?w.wants.promptLines(c.id,{profile:c.profile,day:k.day,slot:SLOTS[k.slot_index]?.id,person:'ő'}).map(x=>'\n'+x).join(''):''}${(()=>{const a=silent?initiativeAim(flowPlan,c.id):agendaFor({lapsed:w.openThreadsFor(c.id,k.day).lapsed,inner:w.inner?.current(c.id),profile:c.profile,want:w.wants?.aim(c.id),person:'ő',palorText:text,palorEarlier:history.filter(l=>l.speaker==='palor').map(l=>l.text),day:k.day,selectedAim:flowAim(flowPlan,c.id)});return a?'\n'+a:'';})()}\nKAPCSOLATA PALORRAL [${LEVELS[level??0]}]: ${clip(note,600)||'nincs megadva'}\nMOST ÉPPEN: ${activityOf(c.id,here.location_id,visibleCast)}${others.length?'\nA TÖBBIEKHEZ: '+others.join('; '):''}`;};
    // Same anti-repeat and suggestion inputs as a one-on-one talk (2026-11-15).
    const ownLast=history.filter(l=>l.speaker!=='palor').slice(-4).map(l=>'- '+(l.speaker_name?l.speaker_name+': ':'')+clip(l.text,300));
    // A name can be shared or change. Only legacy rows without a speaker ID
    // may use an unambiguous name from this group's current cast.
    const voices=new Map(people.map(c=>{
      const unique=people.filter(p=>p.name===c.name).length===1;
      const own=history.filter(l=>l.speaker!=='palor'&&(l.speaker_id?l.speaker_id===c.id:unique&&l.speaker_name===c.name)).map(l=>l.text);
      return [c.id,{name:c.name,own}];
    }));
    const addresses=new Map([...voices].map(([id,{own}])=>[id,palorAddress(id,own,{company:true})]).filter(([,v])=>v));
    const groupTics=[...voices].flatMap(([id,{name,own}])=>[
      arcPlan?.state?talkTicLine(own,{who:name,min:2}):'',
      cadenceHint(own,name,{action:silent||speechMode(cast.get(id)?.profile)==='gesture'||groupMemo.scene_control?.mode==='partner'}),speechHint(own,name)
    ]).filter(Boolean);
    const palorLast=history.filter(l=>l.speaker==='palor').slice(-3).map(l=>clip(l.text,200));
    const previous=savedChoices(conv),prevChoices=previous.slice(0,3);
    const voice=[pid?palorCard(w.profile(pid)):'',currentExamples(palorVoice(speechOf(w.profile(pid)),names.join(' '),{intimate:gIntimate}),people)].filter(Boolean).join('\n\n');
    const recent=dialogueWindow(history,groupMemo,!!arcPlan?.state?.continuity?.packs?.length);
    const episode=venueEpisode(here,ids,true);
    const sideTurn=sideGameAt(conv,groupMemo,here,people)?.turn(text,{stop:groupStop});
    const visitPlan=groupStop?null:encounterPlan(people,{initiatives:witnessed,day:k.day,place:here.location_id,memo:groupMemo,signal:text,
      guided:presence.guided,
      intimate:groupActive,observing:body.initiative==='observe',goal:body.scene_step?.goal,
      leavingFor:invitation?.invitees.map(p=>p.id),scores:presence.scores});
    const user=[...people.map(block),...(!conv?roomLife.cues(here.location_id,ids):[]),...(direction?[direction]:[]),...(body.initiative!=='observe'&&episode&&(!conv||episode.isBeach)?[episode.prompt(conv?.id,text,!groupActive&&(!Object.keys(witnessed).length||!!conv))]:[]),FLIRTING_RULE,placeBehavior({node:here,kind:here?kindOf(here):'',outdoorMeeting:outdoorMeeting(here),visitorIntent:visitSetting?.visitorIntent}),'A JELENET EDDIG:\n'+(recent.map(l=>(l.speaker==='palor'?'Palor':l.speaker_name||'?')+': '+l.text).join('\n')||'(most kezdődik)'),
      ...(ownLast.length>=2?['AZ UTOLSÓ VÁLASZOK – ezek mondatait, fordulatait és képeit most NE ismételjétek:\n'+ownLast.join('\n')]:[]),
      ...groupTics,
      ...roomProjectContext(one,here.location_id,now()),
      ...homeContext(one,here.location_id,now()),
      ...(groupMemo.moved_at?[groupMemo.scene,history.length<8&&groupMemo.from_group?.excerpt].filter(Boolean):[]),
      ...(invitation?[invitation.prompt]:[]),
      ...(sideTurn?.prompt?[sideTurn.prompt]:[]),
      ...(body.sauna_round===true?['KÖZÖS KÖR. Mindketten külön jeleztétek, hogy itt, most szívesen játszanátok hármasban. Közösen hívjátok be Palort egy kör Mondd vagy mutasd játékra. Csak a játékra szól a meghívás. A korábbi külön beszélgetésekből semmit se említsetek.']:[]),
      BODY_CONTINUITY_HU,
      ...(appearanceSummary(w.profile(w.palor()?.id))?['PALOR MEGJELENÉSE (csak ami a jelenetben látható): ' + appearanceSummary(w.profile(w.palor()?.id))]:[]),
      ...(voice?[PALOR_VOICE_HEAD+voice]:[]),
      ...(prevChoices.length||palorLast.length>=2?['A "choices" NE ismételje ezeket (előző javaslatok és Palor korábbi mondatai):\n'+[...prevChoices,...palorLast].map(x=>'- '+x).join('\n')]:[]),
      // Who speaks (2026-11-22, after Covel turn-policy "mention", MIT): whoever Palor named answers
      // first; if he named nobody, the one who has spoken least recently. Deterministic.
      ...(!playerTurn?[]:[(()=>{
        if(named.length)return `KI SZÓLAL MEG: Palor most ${named.map(c=>c.name).join(' és ')} felé szólt: ${named.length>1?'ők válaszolnak':'ő válaszol'} elsőként, érdemben; ha egymáshoz irányította őket, egymásnak feleljenek.`;
        const lastAt=c=>{for(let i=history.length-1;i>=0;i--)if(history[i].speaker_id===c.id||history[i].speaker_name===c.name)return i;return -1;};
        const next=[...people].sort((x,y)=>lastAt(x)-lastAt(y))[0];
        return `KI SZÓLAL MEG: Ha Palor a társait hallgatja, az vegye fel a szót, aki a másik elhangzott mondatára válaszolna. Egyébként a név nélkül feltett kérdésre elsőként ${next.name} válaszoljon (ő szólalt meg a legrégebben).`;})()]),
      clothingPrompt(clothingPlan),
      flowPrompt(flowPlan),
      ...(gIntimate?['Palor közeledésére alapvetően mindegyik férfi nyitott. Ha valami az egyikük határába ütközik, ő a saját ízlése szerint ajánlhat más közös lehetőséget. Palor megállását és mindenki határait azonnal tartsd tiszteletben.']:[]),
      'Mindenki külön dönt a részvételéről. Egy pár közeledése mellett más beszélgethet vagy pihenhet. Csak a ténylegesen részt vevő férfiakat írd az adott közös mozdulathoz.',visualRule,gIntimate?SCENE_BODY_RULE:EVERYDAY_BODY_RULE,bodyPrompt(groupMemo?.body),...(arcPlan?[intimacyArcPrompt(arcPlan,arcDirection,here.id)]:[]),
      ...[scenePrompt(previewScene.state,participants),...people.map(p=>personalityPrompt(previewScene.state,p))].filter(Boolean),
      ...(storyPlan?[...groupStages.map(stage=>w.storyThreads.promptLine(stage,{progress:storyPlan.progress})).filter(Boolean),w.storyThreads.sceneProgressPrompt(storyPlan)].filter(Boolean):[]),
      ...(chapter?[chapter.prompt]:[]),
      ...(visitPlan?[visitPlan.prompt]:[]),
      ...presence.prompt,
      ...closeness.prompt(gesture,people),
      ...(silent?[]:[opener?'Palor most lép oda a társasághoz, még nem szólt. Vegyék észre.':'Palor: '+text]),
      ...(()=>{const r=groupVoiceReminder(speakers);return r?[r]:[];})(),
      ...[...addresses].map(([id,v])=>voices.get(id).name+' saját sorára érvényes. '+v.hint),
      ...(invitedKiss?['Palor most közvetlenül csókot kezdeményezett. A megszólított a maga módján reagáljon. A kérdésből ne feltételezz megtörtént tettet vagy más nevében adott választ.']:[]),
      ...(gIntimate||silent||groupMemo.scene_control?.mode==='partner'?[turnDelivery({group:true})]:[]),
      ...presence.delivery,...[playerPosePrompt(previewScene.state,participants)].filter(Boolean),focus].join('\n\n');
    // 650 since 2026-11-15: suggestions may be longer (up to 18 words, actions too).
    const maxTokens=650+people.length*160+(clothingPlan.active?240:0)+(arcPlan?300:0);
    token.check();
    const stopReply=groupStop?localIntimacyStop():null;
    // Never display, reassign or save a different actor's move in place of
    // the man the player chose. Reject it before the optional reply guard.
    let leaderSeen=!leader;
    const onText=groupReplyStream(people,matchPerson,plainText,onReply&&((text,name,index,speakerId)=>{
      if(index===0&&leader)leaderSeen=speakerId===leader.id;
      if(token.current()&&leaderSeen&&!addresses.has(speakerId))onReply(text,name,index,speakerId);
    }));
    const instruction=invitation?system+'\n'+invitation.prompt:system;
    let out=stopReply?{replies:[{name:people[0].name,text:stopReply.reply}],beat:stopReply.beat}:await w.ask(instruction,user,maxTokens,{purpose,onText,estimateLimit:body.scene_step?STEP_LIMIT_USD:Infinity});
    token.check();
    const wrongLeader=()=>fail('A válaszban más kezdeményezett a kiválasztott szereplő helyett. A kör nem került a jelenetbe.',502);
    if(leader&&matchPerson(people,out?.replies?.[0]?.name)!==leader.id)throw wrongLeader();
    const gm=playSettings().reply_guard;
    if(!body.scene_step&&!invitation&&!groupStop&&!out?.__truncated&&gm!=='off'&&(gm==='on'||(!arcPlan?.state&&w.aiName?.(purpose)!=='mock'))){
      const check=o=>{
        const spoken=(Array.isArray(o?.replies)?o.replies:[]).map(r=>({id:matchPerson(people,r?.name),text:String(r?.text||'')})).filter(r=>r.id&&r.text.trim()).slice(0,3);
        const style=reviewSpeech(spoken,voices,playerTurn?text:'');
        const repeats=spoken.flatMap(r=>{const {own}=voices.get(r.id);return own.length>=3?replyIssues(r.text,own):[];});
        return {spoken,style,issues:[...repeats,...flowIssues(flowPlan,o?.flow,spoken),...clothingIssues(clothingPlan,o?.clothing,spoken)]};
      };
      const first=check(out),{issues,style}=first,ambiguity=opener?[]:ambiguousRequests(flowPlan,out?.flow,first.spoken);
      if(style.length||!opener&&(issues.length||ambiguity.length))try{
        const note=[issues.length||style.length?rewriteNote(issues,style):'',ambiguity.length?semanticReviewNote(ambiguity):''].filter(Boolean).join('\n');
        const again=await w.ask(system,user+'\n\n'+note+'\nELŐZŐ VÁLTOZAT (nem új esemény): '+JSON.stringify({replies:out.replies,flow:out.flow,attempts:out.attempts,thread_progress:out.thread_progress}).slice(0,12000),maxTokens,{purpose});
        if(again&&!again.__truncated){
          const next=check(again);
          if(next.spoken.length&&(!leader||next.spoken[0].id===leader.id)&&improvedDraft(first,next,ambiguity.length>0)&&
            (!ambiguity.length||validReview(ambiguity,again.intent_review,first.spoken,next.spoken)))out=again;
        }
      }catch{}
    }
    token.check();
    const replies=(Array.isArray(out?.replies)?out.replies:[]).map(r=>({id:matchPerson(people,r?.name),mood:r?.mood,move:r?.move_together,text:clip(String(r?.text??'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,''),800)}))
      .filter(r=>r.id&&r.text&&(!invitation||invitation.invitees.some(x=>x.id===r.id)));
    if(invitation){
      invitation.answers=groupTravelAnswers(invitation.invitees,replies);
      for(let i=replies.length-1;i>0;i--)if(replies.findIndex(r=>r.id===replies[i].id)!==i)replies.splice(i,1);
    }else replies.splice(3);
    if(leader&&replies[0]?.id!==leader.id)throw wrongLeader();
    if(!replies.length)throw fail('Nobody answered. Try again.',502);
    for(const [i,r] of replies.entries()){
      if(!addresses.has(r.id))continue;
      const history=voices.get(r.id).own;
      const earlier=replies.slice(0,i).filter(x=>x.id===r.id).map(x=>x.text);
      r.text=palorAddress(r.id,[...history,...earlier],{company:true}).clean(r.text);
      onReply?.(r.text,voices.get(r.id).name,i,r.id);
    }
    const t=iso();
    const physicalEvidence=groupActive||INTIMATE_WORDS.test([opener?'':text,...replies.map(r=>r.text)].join(' '))||
      (out?.intimacy_arc?.quote?.length>=4&&replies.some(r=>r.text.includes(out.intimacy_arc.quote)));
    const rawBeat=gBeats.includes(out?.beat)&&(!['sex','undress','after'].includes(out.beat)||physicalEvidence)?out.beat:'talk';
    const arc=commitIntimacyArc(arcPlan,out?.intimacy_arc,{beat:out?.beat===rawBeat?rawBeat:null,playerText:opener?'':text,spoken:replies,direction:arcDirection,placeId:here.id,firstLine:history.length});
    const gBeat=intimacyArcBeat(arc,rawBeat,{pace:groupPace,lastBeat:lastGroupBeat}),autoScene=playSettings().auto_scene!==false;
    const ended=groupStop||isIntimacyStop(text)||arc?.phase==='closed'&&groupMemo?.intimacy_arc?.phase!=='closed';
    const sexState=turnSexState(history,groupMemo,sceneLabel(out),gBeat,ended,replies.map(r=>r.text).join('\n'));
    // The scene picture shows the company (the first speaker in focus); intimate ones only as far
    // as every one of them allows.
    const exchange=[...(playerTurn?[{id:pid,text}]:[]),...replies];
    const paused=gBeat==='after'||arc?.phase==='settling',turnId=randomUUID();
    const tracked=turnBody(groupMemo?.body,out?.body,{cast:participants,lines:exchange.map(({id,text})=>({speaker:id,text})),at:t,ended:ended||paused});
    const resolved=advanceScene(beforeScene,{...groupInput,turnId,body:tracked,lines:exchange,at:t,paused,ended,arc,proposal:out?.body});
    const groupPose=resolved.body;
    const gChoices=pickChoices(out?.choices,{max:6,previous,recent:[...history.slice(-6).map(l=>l.text),text],
      plan:choicePlan(resolved.state,{cast:participants,body:groupPose,last:replies.at(-1)?.text}),
      receiving:palorReceiving([...history.slice(-8),...(playerTurn?[{speaker:'palor',text}]:[]),...replies])});
    const turnClothing=commitClothing(clothingPlan,withNarratedClothing(clothingPlan,out?.clothing,replies),replies);
    const firstSpeaker=replies[0].id,gScene=!autoScene||ended?null:await sceneFor({cid:firstSpeaker,conv,beat:gBeat,body:groupPose,
      previousScene:()=>projectSnapshot(conv,history),
      clothing:clothingView({clothing:turnClothing},visibleCast),
      context:history.slice(-6).map(l=>l.text).join('. '),currentTurn:[opener?'':text,...replies.map(r=>r.text)].filter(Boolean).map(line=>clip(line,300)).join('. '),here,company:ids});
    let lastLine=null,playerLineId=null;
    token.check();
    transaction(()=>{
      if(conv&&!one("SELECT 1 FROM play_conversations WHERE id=? AND status='open' AND rewound_at IS NULL",conv.id))throw fail('This conversation has ended.',409);
      if(silent)checkSilentScene(here,ids);
      const pictureRowid=one('SELECT coalesce(max(rowid),0) n FROM active_play_lines WHERE conversation_id=?',id).n;
      if(!conv)run("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at,mode,participants_json) VALUES(?,?,?,'in_person',?,?,'open',?,'group',?)",id,ids[0],here.location_id||null,k.day,k.slot,t,JSON.stringify(ids));
      rememberStreetTalk(id,here);
      if(playerTurn){
        const lineId=randomUUID();
        playerLineId=lineId;
        run('INSERT INTO play_lines VALUES(?,?,?,?,?)',lineId,id,'palor',text,t);
        chapter?.commit(playerLineId,replies);
        recordSpeech(lineId,t,{company:names,participant_ids:ids,...(body.selected_offer===true&&offered.includes(text)?{selected:true}:{}),place:here.name,location_id:here.location_id,channel:'in_person'},offered,text);
        episode?.record(lineId,text,id);
      }
      for(const r of replies){const lid=r===replies.at(-1)?turnId:randomUUID();run('INSERT INTO play_lines VALUES(?,?,?,?,?)',lid,id,'character',r.text,t);run('INSERT INTO play_line_speaker VALUES(?,?)',lid,r.id);r.line_id=lid;lastLine=lid;}
      for(const person of people)appointmentRules.markMet(appointmentRules.at(person.id,k.day,SLOTS[k.slot_index].id,here.location_id),id,t);
      run('INSERT INTO play_line_meta(line_id,beat,spark,choices_json,sex_active) VALUES(?,?,?,?,?)',lastLine,gBeat,0,JSON.stringify(gChoices),sexState);
      const acceptedFlow=commitFlow(flowPlan,out?.flow,replies,out?.attempts);
      const storyProgress=storyPlan&&(storyPlan.stages.length||storyPlan.progress.completed.length)?w.storyThreads.commitSceneProgress(storyPlan,out?.thread_progress,{playerText:text,spoken:replies,turn:acceptedFlow.turn}):null;
      for(const stage of groupStages)w.storyThreads.noteShown(id,stage.character_id,stage,{day:k.day,slot:SLOTS[k.slot_index].id});
      run('UPDATE play_conversations SET memo_json=? WHERE id=?',JSON.stringify({...groupMemo,
        ...(arrival?{entry_pose:arrival}:{}),
        ...(visitPlan?{visit_plans:visitPlan.state}:{}),
        ...groupWitnesses(groupMemo,ids,[playerLineId,...replies.map(r=>r.line_id)].filter(Boolean)),
        ...(sideTurn||groupMemo.side_game?{side_game:sideTurn?.commit(replies)??null}:{}),
        ...(!ended&&gesture?closeness.record(groupMemo,gesture,playerLineId,replies):{}),
        expressions:{...groupMemo?.expressions,...Object.fromEntries(replies.filter(r=>typeof r.mood==='string'&&expressionsFor(r.id).includes(r.mood)).map(r=>[r.id,r.mood]))},
        visual:clip(plainText(typeof out?.visual==='string'?out.visual:''),700),
        body:groupPose,scene_state:resolved.state,
        ...(ended||selected&&resolved.state?.individual?.[selected]?.phase==='left'?{scene_control:null}:{}),
        intimate_presence:presence.commit({state:resolved.state,speakers:replies.map(r=>r.id),ended,paused,
          started:gIntimate&&['undress','sex','after'].includes(gBeat)}),
        flow:acceptedFlow,...(arc?{intimacy_arc:arc}:{}),scene_label:sceneLabel(out),clothing:turnClothing,skip_scene_photo:ended,...(storyProgress?{story_progress:storyProgress}:{})}),id);
      // Undressing or beyond makes it an intimate scene: its save point is marked intimate (news
      // never carries it), like a one-on-one intimate talk.
      // A kiss (shirtless) does not yet make the talk intimate; undressing and beyond do.
      if(BEAT_WANT[gBeat]>=2||['building','peak','settling'].includes(arc?.phase))run('INSERT OR IGNORE INTO play_conversation_flags VALUES(?,?)',id,t);
      rememberTurnPictures(id,{members:ids,here,k,priorMemo:groupMemo,priorRowid:pictureRowid,silent});
      if(gScene)saveCatalogueScene(lastLine,gScene,gBeat,t);
    });
    gameClock?.advance(TALK_MINUTES,'talk');
    roomLife.step();
    return conversationView(id);
  }
  // Richer save-point fields (2026-11-15), asked in the same summary call: topics, weight, and
  // who or what was named. Names resolve only to existing records; an ambiguous or unknown name
  // abstains (stored as nothing), so no character or place is ever created from a talk.
  const RICH_FIELDS_HINT='"tags": 1-5 rövid, kisbetűs címke a témákról (pl. munka, család, flört, veszekedés, terv). "importance": 1-5, mennyire fontos ez a beszélgetés a kapcsolatukban (1 hétköznapi csevegés, 5 fordulópont). "mentioned_people" és "mentioned_places": a beszélgetésben név szerint szóba került más emberek és helyek, csak ami tényleg elhangzott.';
  const RICH_FIELDS_JSON='"tags":["..."],"importance":1,"mentioned_people":[],"mentioned_places":[]';
  function richFields(data,exclude){
    const out={};
    const tags=[...new Set((Array.isArray(data.tags)?data.tags:[]).map(t=>clip(String(t??'').toLocaleLowerCase('hu'),30)).filter(Boolean))].slice(0,5);if(tags.length)out.tags=tags;
    const imp=Math.round(Number(data.importance));if(imp>=1&&imp<=5)out.importance=imp;
    const names=v=>(Array.isArray(v)?v:[]).slice(0,8).map(n=>String(n??'').trim()).filter(Boolean);
    const people=all('SELECT id,name FROM characters').filter(c=>!exclude.includes(c.id));
    const ids=[...new Set(names(data.mentioned_people).map(n=>matchPerson(people,n)).filter(Boolean))];if(ids.length)out.mentioned_character_ids=ids;
    const places=all('SELECT id,name FROM locations');
    const placeIds=[...new Set(names(data.mentioned_places).map(n=>{const k=n.toLocaleLowerCase('hu'),hits=places.filter(l=>String(l.name).toLocaleLowerCase('hu')===k);return hits.length===1?hits[0].id:null;}).filter(Boolean))];
    if(placeIds.length)out.mentioned_location_ids=placeIds;
    return out;
  }
  // Group save point: one summary; a memory for each participant and Palor; no level changes.
  function intimacySummaryText(conv,ls,cast,label){
    let state;try{state=JSON.parse(conv.memo_json||'{}')?.intimacy_arc?.continuity;}catch{}
    const authors=new Map(cast.map(person=>[person.id,person]));
    for(const line of ls)if(line.speaker_id&&line.speaker_name&&!authors.has(line.speaker_id))authors.set(line.speaker_id,{id:line.speaker_id,name:line.speaker_name});
    return intimacyMemoryInput(state,ls,[...authors.values()],label,recentExchanges(ls,8,9000));
  }
  function groupEvent(conv,summary,ids){
    const eventId=randomUUID();
    const payload={slot:SLOTS.find(s=>s.label===conv.slot)?.id||null,character_ids:ids,location_id:conv.location_id,memories:[],level_changes:[],
      play_conversation_id:conv.id,with_palor:true,intimate:!!summary.intimate,private:!!summary.private};
    run('INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,seen_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
      eventId,conv.world_day,'meeting','applied',summary.title,summary.summary||summary.title,JSON.stringify(payload),'play',iso(),iso());
    return eventId;
  }
  // A membership change is also a knowledge boundary. Preserve exactly what
  // each man heard without sending the private continuation to a shared
  // summary, profile-growth, opinion or story-progression prompt.
  function closeWitnessed(conv,ls=lines(conv.id),pair=null){
    const silent=!ls.some(l=>l.speaker==='palor');
    // Walking up alone is still free of effects. An actual Observe/Lead turn
    // is local evidence, even when Palor never spoke. Retractions are already
    // excluded by lines(). No opinions, agreements or levels follow silence.
    if(silent&&!ls.some(l=>l.turn_start)){closeOpen(conv.id,null);return null;}
    const ids=pair?[pair.id]:participantsOf(conv).filter(id=>one('SELECT id FROM characters WHERE id=?',id));
    const transcript=pair?ls.map(l=>({...l,speaker_name:l.speaker_id?l.speaker_name:pair.name})):ls;
    const heard=witnessedSummary(groupMemoOf(conv),transcript,ids);
    const summary=pair?{title:'Palor csendben figyelt',private:true,summary:heard.summary,
      palor_memory:heard.palor_memory,character_memory:heard.participant_memories[0]?.text||'',level_delta:0}:heard;
    if(silent){summary.title='Palor csendben figyelt';summary.observed=true;}
    if(one('SELECT 1 FROM play_conversation_flags WHERE conversation_id=? AND intimate_at IS NOT NULL',conv.id))summary.intimate=true;
    transaction(()=>{
      if(!closeOpen(conv.id,summary))return;
      const eventId=groupEvent(conv,summary,ids);
      w.factGate.commitConversation(eventId);
      if(!silent)meetingSaved(eventId);
    });
    return summary;
  }
  async function groupEnd(conv){
    const ls=lines(conv.id),ids=participantsOf(conv),pid=w.palor()?.id;
    if(listeningGroup(conv,ids).length!==ids.length||!ls.some(l=>l.speaker==='palor')){closeWitnessed(conv,ls);return conversationView(conv.id);}
    const people=ids.map(id=>one('SELECT id,name FROM characters WHERE id=?',id)).filter(Boolean);
    // 2026-11-22: like a 1:1 save point, each participant also gets his inner state, his view of
    // where things stand with Palor and his opinions (E2/E6/E12), in the same single call.
    const before=w.inner?people.map(c=>{const x=w.inner.summaryContext(c.id);return x?`${c.name} – ${x}`:'';}).filter(Boolean).join('\n'):'';
    const system=`Egy társas jelenetet foglalsz össze Palor és ${people.map(c=>c.name).join(', ')} között. Csak azt írd le, ami ténylegesen elhangzott. ${FACT_RULES} ${RICH_FIELDS_HINT} "inner": résztvevőnként (név szerint) a belső állapota a jelenet UTÁN, az ő szemszögéből, a profilja, a korábbi állapota és ez a jelenet alapján: {"mood":"1-3 szó","intensity":0-3,"reason":"egy mondat","concerns":["legfeljebb 3, a korábbiakat vidd tovább, ha még igazak"],"wants_from_palor":"","palor_view":"1-2 mondat: ahogy ő látja, hol tartanak Palorral","goal":"ha kiderült egy kézzelfogható, néhány hetes cél a saját életében, egy mondatban; különben üres"}. "opinions": résztvevőnként legfeljebb 2 vélemény egy szóba került emberről (nem Palorról, nem önmagáról) vagy témáról, egy-egy mondatban, az ő szemszögéből. Csak JSON, magyarul: {"title":"rövid cím","summary":"1-2 mondat","memories":{"<név>":"egy mondat az ő szemszögéből"},"palor_memory":"egy mondat Palor szemszögéből",${RICH_FIELDS_JSON},"inner":{"<név>":{}},"opinions":{"<név>":[{"about":"","text":""}]}}`;
    const grow=profileGrowth?.groupInstruction(people)||null;
    const groupStory=w.storyThreads?.summaryInstruction(conv.id)||null;
    const spoken=intimacySummaryText(conv,ls,[{id:pid,name:'Palor'},...people],l=>l.speaker==='palor'?'Palor':l.speaker_name||'?');
    const data=await w.ask(system+(grow?grow.system+' A JSON-ba ezt a kulcsot is tedd: '+grow.json.slice(1):'')+' Résztvevőnként külön experiences név szerinti objektumként: '+EXPERIENCE_INSTRUCTION+' Társaságban az attraction másik jelen lévő férfinak is szólhat. A teljes saját mondatban a beszélő név szerint, egyértelműen szólítsa meg a címzettet, Palort is beleértve. Bizonytalan címzettnél hagyd ki.'+(groupStory?groupStory.system:''),(groupStory?groupStory.user+'\n\n':'')+(grow?grow.user+'\n\n':'')+(before?'KORÁBBI BELSŐ ÁLLAPOTUK:\n'+before+'\n\n':'')+people.map(c=>w.experiences?.repairContext(c.id,pid)||'').filter(Boolean).join('\n')+'\n'+spoken,grow?1700:1400)||{};
    const summary={title:clip(data.title,120)||'Beszélgetés társaságban',summary:clip(data.summary,600),palor_memory:clip(data.palor_memory,1000),group:true,...richFields(data,[...people.map(c=>c.id),pid].filter(Boolean))};
    if(one('SELECT 1 FROM play_conversation_flags WHERE conversation_id=? AND intimate_at IS NOT NULL',conv.id))summary.intimate=true;
    if(data.private===true||people.some(c=>w.hiddenEvents.currentFor(c.id,{day:conv.world_day,slot:SLOTS.find(s=>s.label===conv.slot)?.id})?.private))summary.private=true;
    const mem=data.memories&&typeof data.memories==='object'?data.memories:{};
    const memoryOf=c=>mem[c.name]??Object.entries(mem).find(([n])=>matchPerson(people,n)===c.id)?.[1];
    summary.participant_memories=people.map(c=>({character_id:c.id,text:clip(memoryOf(c),1000)})).filter(m=>m.text);
    let saved=false;
    transaction(()=>{
      if(!closeOpen(conv.id,summary))return;
      saved=true;
      const eventId=groupEvent(conv,summary,people.map(c=>c.id));
      const byPerson=(obj,c)=>obj&&typeof obj==='object'?(obj[c.name]??Object.entries(obj).find(([n])=>matchPerson(people,n)===c.id)?.[1]):undefined;
      const committed=w.factGate.commitConversation(eventId);
      for(const c of people){const memoryId=committed.memory_ids[c.id]||null;
        if(pid)w.experiences?.recordConversation(c.id,pid,eventId,conv.id,byPerson(data.experiences,c),ls,{day:conv.world_day,memoryId,group:true,name:c.name});
        if(w.inner)w.inner.record(c.id,byPerson(data.inner,c),{day:conv.world_day,eventId,conversationId:conv.id});
        if(w.wantsAfterTalk)w.wantsAfterTalk(c.id,{goal:byPerson(data.inner,c)?.goal,day:conv.world_day});
        if(w.knownPlaces)w.knownPlaces.learn(c.id,data.mentioned_places);
        if(w.social?.addOpinions){const ops=byPerson(data.opinions,c);w.social.addOpinions(c.id,(Array.isArray(ops)?ops:[]).filter(o=>String(o?.about||'').trim().toLocaleLowerCase('hu')!==String(w.palor()?.name||'Palor').toLocaleLowerCase('hu')),{day:conv.world_day,people:w.people().filter(x=>x.id!==pid),eventId});}}
      meetingSaved(eventId);
    });
    if(saved&&grow&&data.profile&&typeof data.profile==='object')for(const c of people){
      const items=data.profile[c.name]??Object.entries(data.profile).find(([n])=>matchPerson(people,n)===c.id)?.[1];
      grew(c.id,items,{conversationId:conv.id,day:conv.world_day});}
    if(saved&&groupStory)w.storyThreads.applySummary(groupStory,data.thread_exits,{conversationId:conv.id,day:conv.world_day,slot:SLOTS.find(s=>s.label===conv.slot)?.id||null});
    return conversationView(conv.id);
  }
  // Profile growth (2026-11-23): writes what a talk revealed; when his routine, work or home grew,
  // his weekly schedule gets its empty day parts filled from it (in the background, never blocking).
  function grew(cid,items,ctx){
    const r=profileGrowth?.apply(cid,items,ctx);
    if(r?.routine&&schedules.grow)schedules.grow(cid).catch(e=>console.error('Schedule growth skipped: '+e.message));
    return r;
  }
  // Save point: one summary call, then memories, level and a world event in one transaction.
  // Ending is locked like talking (2026-11-11): a double click or a retry after a slow answer
  // must not pay for two summaries or write two events, memory sets and level steps.
  async function end(id){
    if(typeof id!=='string')throw fail('Invalid request.');
    const conv0=one('SELECT character_id,mode FROM play_conversations WHERE id=?',id);if(!conv0)throw fail('Conversation not found',404);
    const keys=[id,...(conv0.mode==='group'?['group:'+id]:[conv0.character_id])];
    if(keys.some(k=>inFlight.has(k)))throw fail('He is still answering. Wait a moment.',409);
    for(const k of keys)inFlight.add(k);
    try{const result=await endOnce(id);if(conv0&&result?.status==='closed')observer?.schedule();return result;}finally{for(const k of keys)inFlight.delete(k);}
  }
  // Closes only a conversation that is still open; false when someone else closed it meanwhile.
  const closeOpen=(id,summary)=>Number(run("UPDATE play_conversations SET status='closed',closed_at=?,memo_json=CASE WHEN json_valid(memo_json) THEN json_remove(memo_json,'$.scene_roles','$.scene_state','$.scene_control','$.intimate_presence') ELSE memo_json END,summary_json=coalesce(?,summary_json) WHERE id=? AND status='open'",iso(),summary?JSON.stringify(summary):null,id).changes)>0;
  async function endOnce(id){
    const conv=one('SELECT * FROM play_conversations WHERE id=?',id);if(!conv)throw fail('Conversation not found',404);
    if(conv.status!=='open')return conversationView(id);
    if(conv.mode==='group')return groupEnd(conv);
    const pid=w.palor()?.id,c=one('SELECT id,name FROM characters WHERE id=?',conv.character_id);
    const agreementLines=new Set(agreements.lineIds(id)),ls=lines(id).filter(l=>!agreementLines.has(l.id));
    if(!ls.some(l=>l.speaker==='palor')){closeWitnessed(conv,ls,c);return conversationView(id);}
    // Promises and plans (2026-11-12): the same summary call lists new ones and says which of the
    // open ones this talk kept or dropped (by number). No extra call.
    const listed=w.openThreadsFor(c.id,conv.world_day).open;
    const system=`Egy beszélgetést foglalsz össze Palor és ${c.name} között. Csak azt írd le, ami a beszélgetésben ténylegesen elhangzott vagy történt. ${FACT_RULES} "promises": csak kifejezett ígéret vagy megbeszélt terv (pl. "pénteken felhívlak", "holnap este átjövök"), legfeljebb 3; "by": ki ígérte; "due": a dátum ÉÉÉÉ-HH-NN alakban, ha kiderül, különben null. "kept"/"dropped": a felsorolt nyitott tervek közül melyik teljesült, illetve melyiket mondták le ebben a beszélgetésben (sorszámok). "shared_history": ${c.name} és Palor közös múltja ${c.name} szemszögéből, legfeljebb 6 mondatban: a KORÁBBI KÖZÖS MÚLT kiegészítve ezzel a beszélgetéssel; a fontosat (fordulópontok, ígéretek, érzelmes pillanatok, amit megtudtak egymásról) tartsd meg, a régi apróságokat tömörítsd; csak azt írd bele, ami ott vagy ebben a beszélgetésben szerepel, ne találj ki semmit. ${RICH_FIELDS_HINT} "learned": mit tudott meg ebben a beszélgetésben ${c.name} Palorról ("character"), illetve Palor ${c.name}-ról ("palor"), egy-egy mondat, üres, ha semmi újat. "mood": egy-három szó, milyen hangulatban volt a beszélgetés végén ${c.name} ("character") és Palor ("palor"). Csak JSON, magyarul: {"title":"rövid cím","summary":"1-2 mondat","character_memory":"egy-két mondat ${c.name} szemszögéből","palor_memory":"egy-két mondat Palor szemszögéből","level_delta":-1|0|1,"reason":"miért változott (vagy nem) ${c.name} viszonya Palorhoz","promises":[{"by":"palor|character","text":"...","due":null}],"kept":[],"dropped":[],"shared_history":"...",${RICH_FIELDS_JSON},"learned":{"character":"","palor":""},"mood":{"character":"","palor":""}${w.inner?',"inner":{"mood":"","intensity":0,"reason":"","concerns":[],"wants_from_palor":"","palor_view":""},"opinions":[{"about":"","text":""}]':''}} ${w.inner?innerInstruction(c.name):''} "opinions": legfeljebb 2 vélemény, ami ${c.name}-ban a beszélgetés nyomán kialakult vagy megerősödött egy szóba került emberről (nem Palorról és nem önmagáról) vagy egy visszatérő témáról (munka, pénz, család…), egy-egy mondatban, az ő szemszögéből (lehet elfogult, tévedhet); üres lista, ha semmi ilyen.`;
    // What the shared history grows from: the previous version, or (first time) the earlier talks.
    const prevShared=sharedHistoryOf(c.id);
    const base=prevShared||pastTalks(c.id,9).filter(r=>r.id!==id&&r.status==='closed'&&(r.summary.summary||r.summary.title)).slice(0,8).reverse().map(r=>`${r.world_day}: ${clip(r.summary.summary||r.summary.title,300)}`).join('\n');
    const chemistry=one('SELECT coalesce(sum(m.spark),0) n FROM play_line_meta m JOIN active_play_lines l ON l.id=m.line_id WHERE l.conversation_id=?',id).n;
    const wasDate=!!one('SELECT 1 FROM play_dates WHERE conversation_id=?',id);
    const wd=weekdayOf(conv.world_day);
    const innerBefore=w.inner?w.inner.summaryContext(c.id):'';
    // Profile growth (2026-11-23): the same call also says what he revealed about himself.
    const grow=profileGrowth?.instruction(c.id,c.name)||null;
    // Story threads T3: the stages this talk carried; the same call names an exit that clearly happened.
    const story=w.storyThreads?.summaryInstruction(id)||null;
    const spoken=intimacySummaryText(conv,ls,[{id:pid,name:'Palor'},c],l=>l.speaker==='palor'?'Palor':isGuestLine(l)?l.speaker_name:c.name);
    // Leaks (2026-12-02): which of his leaks this talk let out, under short keys.
    const leakAsk=w.social?.revealInstruction?.(c.id)||null;
    const data=await w.ask(system+(grow?grow.system+' A JSON-ba ezt a kulcsot is tedd: '+grow.json.slice(1):'')+' '+pairRule+' '+EXPERIENCE_INSTRUCTION+(leakAsk?leakAsk.text:'')+(story?story.system:''),(story?story.user+'\n\n':'')+(grow?grow.user+'\n\n':'')+`(A beszélgetés napja: ${conv.world_day}, ${WEEKDAYS[wd]}.)\n`+(innerBefore?innerBefore+'\n\n':'')+(w.experiences?.repairContext(c.id,pid)||'')+'\nKORÁBBI KÖZÖS MÚLT:\n'+(base||'még nincs, ez az első beszélgetésük')+'\n\n'+(listed.length?'NYITOTT TERVEK:\n'+listed.map((t,i)=>`${i+1}. ${t.promised_by==='palor'?'Palor':c.name}: ${t.text}${t.due_day?' ('+t.due_day+')':''}`).join('\n')+'\n\n':'')+spoken+(chemistry?`\n\n(${c.name} reakciói a beszélgetés során összesen: ${chemistry>0?'+':''}${chemistry}; ezt is vedd figyelembe a level_delta-nál.)`:'')+(wasDate?'\n\n(Ez egy megbeszélt randevú volt.)':''),grow?1500:1200)||{};
    let delta=Math.max(-1,Math.min(1,Math.round(Number(data.level_delta)||0)));
    // Owner decision 2026-11-11: at most three steps closer per character per world day.
    const risesToday=all("SELECT summary_json FROM play_conversations WHERE character_id=? AND world_day=? AND status='closed' AND rewound_at IS NULL AND id<>?",c.id,conv.world_day,id).filter(r=>{try{return JSON.parse(r.summary_json||'{}').level_delta>0;}catch{return false;}}).length;
    const heldBack=delta>0&&risesToday>=MAX_DAILY_RISES;if(heldBack)delta=0;
    const summary={pair_notes:pairNotes(data.pair_notes,ls),title:clip(data.title,120)||'Beszélgetés Palorral',summary:clip(data.summary,600),character_memory:clip(data.character_memory,1000),palor_memory:clip(data.palor_memory,1000),level_delta:delta,reason:clip(data.reason,300),...(heldBack?{held_back:true}:{})};
    // An empty answer must not wipe what he already remembered of their shared past.
    const sharedNow=clip(data.shared_history,1500)||prevShared;if(sharedNow)summary.shared_history=sharedNow;
    Object.assign(summary,richFields(data,[c.id,pid].filter(Boolean)));
    const pair=v=>v&&typeof v==='object'?{character:clip(v.character,400),palor:clip(v.palor,400)}:null;
    const learned=pair(data.learned),mood=pair(data.mood);
    if(learned&&(learned.character||learned.palor))summary.learned=learned;
    if(mood&&(mood.character||mood.palor))summary.mood={character:clip(mood.character,60),palor:clip(mood.palor,60)};
    // Milestones: crossing into friend / confidant / lover is announced to the player.
    const before=pid?w.levelOf(c.id,pid)??0:0,after=Math.max(-2,Math.min(5,before+delta));
    const MILESTONES={3:'barátok lettetek',4:'bizalmas viszonyba kerültetek',5:'szerelmi kapcsolat alakult ki köztetek'};
    if(after>before&&MILESTONES[after])summary.milestone=`${c.name} és Palor: ${MILESTONES[after]}.`;
    // Intimate if it ever was during this conversation (an intimate scene stopped with "Álljunk meg" still counts).
    if(conv.mode==='intimate'||one('SELECT 1 FROM play_conversation_flags WHERE conversation_id=? AND intimate_at IS NOT NULL',id))summary.intimate=true;
    // Why the talk is private (2026-12-02): his own secret routine never leaks; Palor's confidence may.
    const hiddenPrivate=!!w.hiddenEvents.currentFor(c.id,{day:conv.world_day,slot:SLOTS.find(s=>s.label===conv.slot)?.id})?.private;
    const agreedPrivate=agreementLines.size>0||agreements.view(c.id).active.some(a=>a.topic==='discretion'&&a.value==='private');
    const privateReason=hiddenPrivate?'hidden_routine':agreedPrivate?'agreement':data.private===true?'conversation':'';
    if(privateReason)summary.private=true;
    const leakRevealed=w.social?.revealedFrom?.(leakAsk,data.revealed_leaks)||[];
    if(leakRevealed.length)summary.leak_revealed=leakRevealed.map(r=>w.social.revealText(r)).join(' ');
    let saved=false;
    transaction(()=>{
      // Closed elsewhere while the summary was written (stale close, another device): save nothing twice.
      if(!closeOpen(id,summary))return;
      saved=true;
      const eventId=randomUUID();
      // An intimate save point keeps the intimacy stage open for the next two weeks.
      run('INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,seen_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',eventId,conv.world_day,'meeting','applied',summary.title,summary.summary||summary.title,JSON.stringify({slot:SLOTS.find(s=>s.label===conv.slot)?.id||null,character_ids:[c.id],location_id:conv.location_id,memories:[],level_changes:[],play_conversation_id:id,with_palor:true,intimate:!!summary.intimate,private:!!summary.private,...(privateReason?{private_reason:privateReason}:{})}),'play',iso(),iso());
      // E7: the talk's importance (1–5) goes with both memories, for recall.
      const committed=w.factGate.commitConversation(eventId),memoryId=committed.memory_ids[c.id]||null;
      if(pid)w.experiences?.recordConversation(c.id,pid,eventId,id,data.experiences,ls,{day:conv.world_day,memoryId,name:c.name});
      meetingSaved(eventId);
      if(leakRevealed.length)w.social.markRevealed(leakRevealed,id);
      w.resolveThreads(listed,{kept:data.kept,dropped:data.dropped});
      w.addThreads(c.id,id,data.promises,conv.world_day);
      // E2: his inner state after this talk, from his point of view.
      if(w.inner)w.inner.record(c.id,data.inner,{day:conv.world_day,eventId,conversationId:id});
      // Three-tier wants: missed days roll, and a goal he named in this talk starts.
      if(w.wantsAfterTalk)w.wantsAfterTalk(c.id,{goal:data.inner?.goal,day:conv.world_day});
      // Places he heard of in this talk become known to him.
      if(w.knownPlaces)w.knownPlaces.learn(c.id,data.mentioned_places);
      // E12: his opinions from this talk about others or a topic.
      if(w.social?.addOpinions)w.social.addOpinions(c.id,(Array.isArray(data.opinions)?data.opinions:[]).filter(o=>String(o?.about||'').trim().toLocaleLowerCase('hu')!==String(w.palor()?.name||'Palor').toLocaleLowerCase('hu')),{day:conv.world_day,people:w.people().filter(p=>p.id!==pid),eventId});
    });
    if(saved&&grow)grew(c.id,data.profile,{conversationId:id,day:conv.world_day});
    if(saved&&story)w.storyThreads.applySummary(story,data.thread_exits,{conversationId:id,day:conv.world_day,slot:SLOTS.find(s=>s.label===conv.slot)?.id||null});
    return conversationView(id);
  }
  function messages(){return all('SELECT m.id,m.text,m.world_day,m.read_at,c.id character_id,c.name,c.cover_id FROM world_messages m JOIN characters c ON c.id=m.from_character_id WHERE m.rewound_at IS NULL ORDER BY m.rowid DESC LIMIT 50');}
  // Readiness: what the world still needs to feel alive (shown on the Élő világ page).
  async function readiness(){
    const nodes=await tree(),images=placeImages(),places=nodes.filter(n=>n.location_id&&n.placed);
    const bg=new Set(all("SELECT DISTINCT t.tag_id FROM media_tags t JOIN media_roles r ON r.media_id=t.media_id AND r.role='location' JOIN active_media m ON m.id=t.media_id").map(r=>r.tag_id));
    const tagOf=new Map(all('SELECT id,tag_id FROM locations').map(l=>[l.id,l.tag_id]));
    const cast=[];
    for(const c of w.meetable()){const pl=w.placesOf(c.id),f=figures(c.id).length;
      // Without a drawn figure he stands in scenes as a photo figure (when one fits).
      // Approved reference pictures in his latest canon (owner 2026-11-19: show who has none yet).
      let refs=[];try{refs=JSON.parse(one('SELECT references_json FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',c.id)?.references_json||'[]');}catch{}
      cast.push({id:c.id,name:c.name,figures:f,stand_in:!f&&!!(await director.standIn(c.id).catch(()=>null)),places:pl.length,has_home:pl.some(p=>p.role==='home'),photos:one("SELECT count(*) n FROM depictions d JOIN active_media m ON m.id=d.media_id AND m.kind='image' WHERE d.character_id=?",c.id).n,
        references:refs.length,reference_faces:refs.filter(r=>r.role==='face').length,reference_bodies:refs.filter(r=>r.role==='body').length});}
    cast.sort((a,b)=>(a.figures>0)-(b.figures>0)||a.name.localeCompare(b.name,'hu'));
    // Who to give a Szellemprofil next: people Palor knows, with the most pictures, no profile yet.
    const pid=w.palor()?.id,castIds=new Set(cast.map(c=>c.id));
    const next=pid?all(`SELECT c.id,c.name,(SELECT count(*) FROM depictions d WHERE d.character_id=c.id) photos FROM characters c
        WHERE c.id<>? AND (c.id IN (SELECT target_id FROM relationships WHERE source_id=?) OR c.id IN (SELECT source_id FROM relationships WHERE target_id=?))
          AND NOT EXISTS(SELECT 1 FROM application_settings s WHERE s.key='ghost:character:'||c.id) ORDER BY photos DESC LIMIT 8`,pid,pid,pid).filter(c=>!castIds.has(c.id)&&!w.groupIds().has(c.id)):[];
    return {next_profiles:next,cast,characters_total:one('SELECT count(*) n FROM characters').n,
      places_on_map:places.length,places_with_background:places.filter(n=>bg.has(tagOf.get(n.location_id))).length,places_with_any_picture:places.filter(n=>images.has(n.location_id)).length,
      missing_backgrounds:places.filter(n=>!bg.has(tagOf.get(n.location_id))).map(n=>({name:n.name,location_id:n.location_id})).slice(0,200)};
  }
  // Media director: which of the creator's pictures/videos fit which panel (media-director.mjs).
  const director=createMediaDirector({db,one,all,run,root,safeFile,adult:()=>playSettings().adult,palorId:()=>w.palor()?.id||null});
  // Scenes, photos, album and phone pictures (app/play/scenes.mjs); phone threads, journal and
  // relationships (app/play/records.mjs).
  // The client identifies the turn. Reconstruct the scene from committed lines, never from a
  // previous room, a half-streamed reply or a beat supplied by the browser.
  function saveCatalogueScene(lineId,scene,beat,at){
    const frame=readLineFrame(one,lineId);
    const display={...scene.display,...(frame?{frame_key:frameKey(frame)}:{})};
    run('INSERT INTO play_line_scene VALUES(?,?,?,?,?,?,?,?)',lineId,scene.media_id,scene.kind,scene.level,beat,scene.start_at??null,JSON.stringify(display),at);
  }
  function projectSnapshot(c,history){
    if(c?.status!=='open'||c.channel!=='in_person'||c.rewound_at||!history.some(l=>l.scene))return null;
    const memo=groupMemoOf(c);
    const recent=memo.moved_at?history.filter(l=>l.created_at>memo.moved_at):history;
    if(!recent.length||memo.skip_scene_photo)return null;
    const members=c.mode==='group'?listeningGroup(c,participantsOf(c)):[c.character_id],palorId=w.palor()?.id;
    const frames=new Map();
    return projectSceneMatch(recent,{locationId:c.location_id,palorId,members,
      guests:guestsOf(c.id).map(g=>'guest:'+g.id),
      catalogueValid:s=>s.scene_evidence?s.scene_evidence===director.sceneEvidence(s.media_id,[...members,palorId]):recent.at(-1)?.scene===s,
      readFrame:id=>{
        if(!frames.has(id))frames.set(id,JSON.parse(one('SELECT state_json FROM play_line_frames WHERE line_id=?',id)?.state_json||'null'));
        return frames.get(id);
      },
      committedAt:id=>Date.parse(one('SELECT created_at FROM play_turn_states WHERE reply_id=?',id)?.created_at)});
  }
  function photoMoment(id,cid,node,lineId){
    const c=conversationAt(one("SELECT * FROM play_conversations WHERE id=? AND channel='in_person' AND rewound_at IS NULL",id),node);
    const company=c?.mode==='group'?listeningGroup(c,participantsOf(c)):[c?.character_id];
    if(!c||!company.includes(cid))throw fail('Conversation not found',404);
    const here=sceneNode(node),memo=groupMemoOf(c);
    if(c.status!=='open'||memo.skip_scene_photo||c.location_id!==(here?.location_id||null))return null;
    const recent=lines(id).filter(l=>!memo.moved_at||l.created_at>memo.moved_at);
    if(!recent.length||lineId&&recent.at(-1).id!==lineId)return null;
    const start=Math.max(0,recent.findLastIndex(l=>l.speaker==='palor'||l.turn_start));
    const exchange=recent.slice(start),beat=exchange.findLast(l=>l.beat)?.beat;
    const snapshot=projectSnapshot(c,recent);
    if(!BEATS.includes(beat)&&!snapshot)return null;
    return {here,company,beat,snapshot,body:memo.body,clothing:visualView(c,company,here).clothing,
      currentTurn:exchange.map(l=>clip(l.text,300)).join('. '),
      context:recent.slice(Math.max(0,start-6),start).map(l=>l.text).join('. ')};
  }
  const {sceneFor,photos,album,sharedPhotos,phonePhoto}=createPlayScenes({one,all,fail,w,director,intimacyStage,clock,tree,currentNode,photoMoment});
  const {phoneContacts,phoneThread,journalWithMedia,journal,journalEvent,relationships,markMessagesRead}=createPlayRecords({one,all,run,w,director,playSettings,iso,clock});
  const journalView=req=>new URL(req.url,'http://local').searchParams.get('view')==='creator'?'creator':'palor';

  function soloOffers(node,byId,k){
    const palor=w.palor();
    const profile=localProfile(node?.location_id),at=now();
    const offers=palor&&node?.location_id&&one('SELECT 1 FROM locations WHERE id=?',node.location_id)
      ?soloActivitiesAt(placeChain(node,byId),SLOTS[k.slot_index].id,w.placesOf(palor.id),outdoorMeeting(node)):[];
    if(!profile)return offers;
    if(profile.access!=='public')return offers.filter(a=>a.id==='munka'&&placeLife(profile,at).open);
    return offers.filter(a=>dropInAllowed(profile,at,+at+a.minutes*60_000));
  }
  async function manageVisits(body,save){
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n]));
    const characters=w.meetable().filter(c=>!wardrobeOnly({...c,race:raceOf(c.id)})).map(({id,name})=>({id,name}));
    const locations=new Set(all('SELECT id FROM locations').map(l=>l.id));
    const places=nodes.filter(n=>locations.has(n.location_id)&&visitLocation(n,byId,nodes))
      .map(n=>({id:n.location_id,name:n.path||n.name})).sort((a,b)=>a.name.localeCompare(b.name,'hu'));
    return save?solo.saveVisit(body,{characters,places}):{visits:solo.visits(),characters,places};
  }
  async function doSoloActivity(body){
    if(!gameClock)throw fail('A játékóra nem érhető el.',503);
    if(typeof body?.activity_id!=='string'||typeof body.location_id!=='string')
      throw fail('Válassz tevékenységet és helyszínt.',400);
    if(body.request_id!==undefined&&(typeof body.request_id!=='string'||!/^[\w-]{8,128}$/.test(body.request_id)))
      throw fail('A tevékenység kérésazonosítója érvénytelen.',400);
    const id=body.request_id??randomUUID();
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n])),byLocation=treeCache.byLocation;
    const {row,nodeId}=transaction(()=>{
      const here=currentNode(nodes);
      if(!here?.location_id||here.location_id!==body.location_id)throw fail('Palor már nincs ezen a helyszínen.',409);
      const old=solo.receipt(id);
      if(old){
        if(old.rewound_at||old.location_id!==body.location_id||old.activity_id!==body.activity_id)
          throw fail('Ez a tevékenységkérés már lezárult.',409);
        return {row:old,nodeId:here.id};
      }
      const start=now(),k=clockAt(start),slot=SLOTS[k.slot_index].id;
      const task=soloOffers(here,byId,k).find(a=>a.id===body.activity_id);
      if(!task)throw fail('Ez a tevékenység itt és most nem érhető el.',409);
      const before=positions();
      if(inFlight.size||openSceneConversation(here,before))throw fail('A tevékenység előtt zárd le a beszélgetést.',409);

      let completed=task.minutes,encounter=null,generated=false,rolledTown=null,beat=null;
      const cast=w.meetable(),end=new Date(start.getTime()+task.minutes*60_000);
      if(visitLocation(here,byId,nodes)){
        // Stop at the first actionable overlap so the visitor is still there for a conversation.
        for(const visit of solo.planned(start,end)){
          const person=cast.find(c=>c.id===visit.character_id);
          if(!person||visit.location_id!==here.location_id||before.get(person.id)===here.location_id)continue;
          const minute=Math.max(1,Math.ceil((visit.start-start.getTime())/60_000));
          const at=new Date(start.getTime()+minute*60_000);
          if(minute>task.minutes||at.getTime()>=visit.end)continue;
          const position=computePositions(clockAt(at),[person],{at,visits:solo.active(at)});
          if(position.get(person.id)!==here.location_id||position.why.get(person.id)?.id!==visit.id)continue;
          completed=minute;encounter=person;beat='visit';break;
        }
        const town=townOf(byId,here.id),endClock=clockAt(end);
        const seeking=task.id==='ismerkedes';
        const lateVenue=seeking||/(?:kocsma|diszkó|klub|\bbár\b|szauna)/iu.test(here.short_name||here.name);
        const socialTime=at=>slotIndexAt(at)!==3||lateVenue&&(at.getHours()>=22||at.getHours()<2);
        if(!encounter&&town&&town.id!==here.id&&socialTime(start)&&socialTime(end)&&!solo.hasRolled(town.id,k.day,scheduleHour(start))){
          const after=computePositions(endClock,cast,{at:end,visits:solo.active(end)});
          const recent=solo.recentEncounters(new Date(start.getTime()-14*864e5).toISOString());
          const seenToday=new Set(recent.filter(e=>e.roll_day===k.day).map(e=>e.encounter_character_id));
          const candidates=cast.filter(c=>{
            const was=before.get(c.id),next=after.get(c.id),node=byLocation.get(was);
            const from=townOf(byId,node?.id);
            const inRange=from?.id===town.id||(seeking&&isSettlement(from)&&isSettlement(town)&&
              travelMinutes(byId,from.id,town.id,{mode:'car'})<=task.minutes);
            const available=r=>freeForPasserby(r)||(was===here.location_id&&r?.kind==='schedule'&&r.privacy==='public'&&!r.work&&!r.localPause);
            return !seenToday.has(c.id)&&was&&was===next&&node&&inRange&&plausiblePasserby(here,c.id,was,seeking?task.minutes:0)&&
              dropInAllowed(localProfile(here.location_id),start,end)&&
              (slot!=='ejszaka'||was===here.location_id||w.placesOf(c.id).some(p=>p.role==='routine'&&p.location_id===here.location_id))&&
              available(before.why.get(c.id))&&available(after.why.get(c.id))&&
              keepInWardrobe(c,here.location_id)===here.location_id&&schedules.locationAllowed(c.id,here.location_id);
          });
          if(candidates.length){
            rolledTown=town.id;
            const misses=solo.recentRolls(town.id,new Date(start.getTime()-7*864e5).toISOString());
            const dry=misses.findIndex(x=>x.encounter_character_id);
            const chance=0.42+Math.min(0.26,(dry<0?misses.length:dry)*0.09);
            if(random()<chance){
              const nearbyCandidates=candidates.filter(c=>before.why.get(c.id)?.role!=='home');
              const pool=(nearbyCandidates.length?nearbyCandidates:candidates).map(person=>{
                const seen=recent.filter(e=>e.encounter_character_id===person.id&&e.location_id===here.location_id&&e.activity_id===task.id);
                const repeats=new Set(seen.map(e=>e.roll_day)).size;
                const linked=w.placesOf(person.id).some(p=>p.location_id===here.location_id&&p.role==='routine');
                const nearby=siteOf(byId,byLocation.get(before.get(person.id))?.id)?.id===siteOf(byId,here.id)?.id;
                const weight=1+(before.why.get(person.id)?.role==='home'?0:3)+(linked?5:0)+(nearby?3:0)+Math.min(repeats,2)*3;
                return {person,repeats,weight};
              });
              let draw=random()*pool.reduce((sum,p)=>sum+p.weight,0);
              const chosen=pool.find(p=>(draw-=p.weight)<0);
              if(chosen){encounter=chosen.person;beat=encounterBeat(chosen.repeats,random);generated=beat==='stop'&&after.get(encounter.id)!==here.location_id;}
            }
          }
        }
      }
      const step=gameClock.advance(completed,'solo-activity');
      const row=solo.record({id,location_id:here.location_id,activity_id:task.id,activity_label:task.label,
        minutes:task.minutes,completed_minutes:step.advanced,finished_at:step.now,encounter_character_id:encounter?.id??null,
        passerby_until:generated?new Date(Date.parse(step.now)+20*60_000).toISOString():null,
        random_town_id:rolledTown,roll_day:k.day,roll_slot:scheduleHour(start),encounter_kind:beat});
      return {row,nodeId:here.id};
    });
    observer?.schedule();
    roomLife.step();
    const view=await place(nodeId),state=stateDelta(nodes);
    const person=['glimpse','recognition'].includes(row.encounter_kind)
      ?w.meetable().find(c=>c.id===row.encounter_character_id):view.people.find(c=>c.id===row.encounter_character_id);
    return {activity:{id:row.activity_id,label:row.activity_label,minutes:row.minutes,completed_minutes:row.completed_minutes},
      clock:state.clock,place:view,state,encounter:person?{character_id:person.id,name:person.name,beat:row.encounter_kind||'stop'}:null};
  }

  // Shared activities (A1, owner decisions D2/E1–E4, 2026-11-24): only with someone here, in person.
  async function availableActivities(cid){
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n])),here=currentNode(nodes),pid=w.palor()?.id;
    if(!cid||cid===pid||!w.meetable().some(c=>c.id===cid))throw fail('Ismeretlen szereplő.',404);
    if(!here||!isHere(cid,here))return {activities:[],reason:'not_here'};
    return activitiesHere(cid,here,byId,pid);
  }
  function activitiesHere(cid,here,byId,pid){
    const ancestors=[];for(let n=byId.get(here.parent_id);n&&ancestors.length<3;n=byId.get(n.parent_id))ancestors.push(n);
    const spots=new Set([here,...ancestors].map(n=>n.location_id).filter(Boolean));
    const worksHere=w.placesOf(cid).some(x=>x.role==='work'&&spots.has(x.location_id));
    return {activities:activitiesFor(activityCatalogue.read().activities,{node:here,ancestors,slotId:SLOTS[clock().slot_index].id,level:pid?w.levelOf(cid,pid)??0:0,worksHere})};
  }
  function venueTrial(id){
    return one(`SELECT 1 FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id
      JOIN play_conversations c ON c.id=l.conversation_id WHERE c.id=? AND c.status='closed'
      AND c.rewound_at IS NULL AND v.rewound_at IS NULL LIMIT 1`,id);
  }
  async function handle({p,req,res=null,body,json}){
    if(!p.startsWith('/api/play'))return false;
    const m=req.method;
    if(p===CANOPY_ART&&m==='GET'){
      const bytes=await canopyArt(root,one);
      if(!bytes||!res)throw fail('A makett képe nem érhető el.',404);
      res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'});
      res.end(bytes);return true;
    }
    const nightArt=p.match(/^\/api\/play\/night-art\/([a-f0-9]{64}|place-[a-f0-9-]{36})$/);
    if(nightArt&&m==='GET'){
      const art=await nightFile(nightArt[1]);
      if(!art||!res)throw fail('Az éjszakai kép nem érhető el.',404);
      const bytes=await fs.readFile(art.file);
      res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'});
      res.end(bytes);return true;
    }
    const truckArt=p.match(/^\/api\/play\/truck-art\/([0-2])$/);
    if(truckArt&&m==='GET'){
      if(!root||!res)throw fail('A kamion képe nem érhető el.',404);
      const dir=await fs.realpath(path.join(root,'20_SHARED_MEDIA','Szereplő-alakok','_Kellékek','Pákozd')).catch(()=>null);
      const actualRoot=await fs.realpath(root);
      if(!dir||!dir.startsWith(actualRoot+path.sep))throw fail('A kamion képe nem érhető el.',404);
      const file=await fs.realpath(path.join(dir,'truck-'+truckArt[1]+'.png')).catch(()=>null);
      if(!file||!file.startsWith(dir+path.sep))throw fail('A kamion képe nem érhető el.',404);
      const bytes=await fs.readFile(file);
      res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'});res.end(bytes);return true;
    }
    const trial=p.match(/^\/api\/play\/conversations\/([\w-]+)\/trial-note$/);
    if(trial&&m==='POST'){
      if(!venueTrial(trial[1]))throw fail('Nincs lezárt helyszíni próba.',404);
      if(typeof body.note!=='string'||body.note.length>1200)throw fail('Legfeljebb 1200 karaktert írj.',400);
      const note=body.note.trim(),key='dev:venue-trial:'+trial[1];
      if(note)run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify({note}));
      else run('DELETE FROM application_settings WHERE key=?',key);
      observer?.schedule();
      return json({note}),true;
    }
    if(p==='/api/play/occasional-visits'&&['GET','POST'].includes(m))return json(await manageVisits(body,m==='POST')),true;
    if(p==='/api/play/solo-activity'&&m==='POST')return json(await doSoloActivity(body)),true;
    // Creator schedule/whereabouts administration is not player activity: merely
    // inspecting or editing routines must not resume time or wake paid world rounds.
    if(p==='/api/play/sprite-plan'&&m==='POST'){
      const report=await spritePlanner({one,run,transaction,fail,people:w.meetable(),nodes:await tree(),schedules,
        eligible:node=>!streetStop(node)&&!visitSettingAt(node)?.naturist,
        start:worldDayAt(now()),placeImages,backgroundHash,calibrationRecord,sprites,venueOutfit},body||{});
      return json(report),true;
    }
    const scheduleAdmin=p==='/api/play/whereabouts'||p==='/api/play/schedules'||p.startsWith('/api/play/schedules/')||p.startsWith('/api/play/story-threads')||p==='/api/play/activity-catalogue';
    if(p==='/api/play/map-presence'&&m==='GET'){
      const nodes=await tree(),pos=positions(),here=currentNode(nodes),k=clock();
      return json({node_id:here?.id||null,previous_id:playState().previous_id||null,preview_steps:previewSteps(nodes,here,pos),clock:k,slot_index:k.slot_index,people:w.meetable().map(({id})=>presenceOf(pos,id))}),true;
    }
    if(p==='/api/play/neighborhood'&&m==='GET'){
      const q=new URL(req.url,'http://local').searchParams,nodes=await tree();
      const from=currentNode(nodes)?.id||null,target=q.get('target')||from;
      if(target&&!treeCache.byId.has(target))throw fail('Place not found',404);
      const plan=neighborhoodPreview(nodes,from,q)(target);
      if(q.get('discover')==='1')plan.new_faces=newFacesHere(nodes);
      if(plan.cross_town&&plan.reachable){
        // A preview quotes the available modes without deciding who drives
        // or persisting a preference. Recheck rides when the player leaves.
        plan.transport=travelOptions(treeCache.byId,from,plan.target_id,{hour:clockHour()})
          .filter(option=>!option.unavailable).map(({mode,minutes})=>({mode,minutes}));
      }
      return json(plan),true;
    }
    // Looking through a door or browsing the street is presentation only.
    const previewQuery=m==='GET'&&(p.startsWith('/api/play/place/')||p.startsWith('/api/play/town-layout/')||p==='/api/play/eta')&&new URL(req.url,'http://local').searchParams;
    const preview=previewQuery&&(previewQuery.get('preview')==='1'||p==='/api/play/eta'&&previewQuery.get('neighborhood')==='1');
    // Polls, journal reads and speculative downloads must not resume a held
    // clock or extend the world engine's play window.
    // Editing the current scene does not spend a turn or wake the world.
    const bodyEdit=/^\/api\/play\/conversations\/[0-9a-f-]{36}\/body$/.test(p);
    const controlRoute=m==='POST'&&p.match(/^\/api\/play\/conversations\/([0-9a-f-]{36})\/control$/);
    if(controlRoute){
      const here=sceneNode(currentNode(await tree()));
      return json(transaction(()=>setControl({one,run,inFlight,participantsOf,checkSilentScene,fail},controlRoute[1],body,here))),true;
    }
    const activeRequest=m==='POST'&&!bodyEdit||m==='GET'&&(p==='/api/play'||p.startsWith('/api/play/place/'));
    if(activeRequest&&!preview&&!scheduleAdmin&&!(p==='/api/play/talk'&&['accept','decline','end'].includes(body?.agreement?.action))){
      // First the game clock: after a break it continues from the held morning.
      gameClock?.notePlay?.();
      if(p==='/api/play'||p==='/api/play/wait'||p.startsWith('/api/play/place/')||p==='/api/play/talk'||p==='/api/play/group-talk'){
        try{await followPrivateLife();}catch(e){console.error('Private life: '+e.message);}
      }
      if(worldEngine.notePlay?.())worldEngine.maybeRun?.().catch?.(()=>{});
    }
    let x;
    if(p==='/api/play/activity-catalogue'){
      if(m==='GET')return json(activityCatalogue.read()),true;
      if(m==='POST')return json(activityCatalogue.save(body)),true;
    }
    if(await w.factGate.handle({p,req,body,json}))return true;
    if(p.startsWith('/api/play/narratives/')){await tree();if(await narrative.handle({p,m,body,json}))return true;}
    if(await stories.handle({p,m,body,json,res}))return true;
    // Town plan (2026-11-13): saved pin positions (presentation only) and an optional map picture.
    // Node ids may hold ':' ("proposal:…"), sent URL-encoded.
    const nodeParam=s=>{try{return decodeURIComponent(s);}catch{return '';}};
    if((x=p.match(/^\/api\/play\/town-layout\/([^/]{1,200})$/))){
      const nodes=await tree(),town=nodes.find(n=>n.id===nodeParam(x[1]));if(!town)throw fail('Place not found',404);
      const key='play:town-layout:'+town.id;
      if(m==='POST'){
        const pos=body?.positions;if(!pos||typeof pos!=='object'||Array.isArray(pos)||Object.keys(pos).length>300)throw fail('Invalid positions.');
        // Pins of places that moved elsewhere (2026-11-14 restructure) are dropped quietly.
        const ids=new Set(mapPlaces(nodes,town).map(n=>n.id)),clean={};
        for(const [id,v] of Object.entries(pos)){if(!ids.has(id))continue;if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))throw fail('Invalid positions.');clean[id]=[Math.round(Math.max(0,Math.min(1200,v[0]))),Math.round(Math.max(0,Math.min(1200,v[1])))];}
        run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify({positions:clean,updated_at:iso()}));
      }
      let saved={};try{saved=JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key)?.value||'{}').positions||{};}catch{}
      const img=await townMapFile(town);
      const nightImage=img?await nightUrl(await fileHash('town:'+town.id,img.file)):null;
      return json({positions:saved,image:img?`/api/play/town-map/${encodeURIComponent(town.id)}?v=${img.version}`:null,night_image:nightImage,height:planHeight(img)}),true;
    }
    if((x=p.match(/^\/api\/play\/room-calibration\/([^/]{1,200})$/))){
      const id=nodeParam(x[1]),placeData=await place(id),imageId=placeData.image_id,hash=placeData.image_sha256;
      if(!imageId||!hash)throw fail('A háttér nem olvasható.',409);
      const key='play:room-calibration:'+placeData.node.location_id+':'+imageId,old=calibrationRecord(placeData.node.location_id,imageId);
      if(m==='POST'){
        if(body?.image_id!==imageId||body?.image_sha256!==hash||body?.expected_revision!==(old?.revision||0))throw fail('A háttér vagy az illesztés megváltozott. Töltsd újra.',409);
        let calibration;try{calibration=cleanRoomCalibration(body.calibration);}catch(error){throw fail(error.message,400);}
        for(const actorId of new Set([...Object.keys(calibration.actorPoses),...Object.keys(calibration.activityPoses||{})]))if(!one('SELECT 1 FROM characters WHERE id=?',actorId))throw fail('Ismeretlen szereplő.',400);
        const next={revision:(old?.revision||0)+1,image_id:imageId,image_sha256:hash,calibration,updated_at:iso(),actor:'owner',previous:old?{revision:old.revision,calibration:old.calibration,image_sha256:old.image_sha256}:null};
        transaction(()=>{if(old)run('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)',key+':history:'+old.revision,JSON.stringify(old));run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(next));});
      }
      return json({image_id:imageId,image_sha256:hash,record:calibrationRecord(placeData.node.location_id,imageId)}),true;
    }
    // Door markers of a room (owner's editor): GET the neighbours and saved places, POST to save.
    if((x=p.match(/^\/api\/play\/room-exits\/([^/]{1,200})$/))){const id=nodeParam(x[1]);
      if(m==='POST'){if(!body||typeof body.exits!=='object')throw fail('Invalid exits.');await saveExits(id,body.exits,{merge:body.replace!==true});}
      return json(await roomExitsView(id)),true;}
    if((x=p.match(/^\/api\/play\/town-map\/([^/]{1,200})$/))&&m==='GET'){
      const town=(await tree()).find(n=>n.id===nodeParam(x[1])),img=town?await townMapFile(town):null;if(!img||!res)throw fail('No town map picture.',404);
      const bytes=await fs.readFile(img.file);res.writeHead(200,{'Content-Type':img.type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(bytes);return true;
    }
    // Streamed talk (2026-11-11): newline-delimited JSON — {"reply":"so far"} lines while the
    // character is writing, then {"done":view} or {"error":…}. Checks that fail before Grok is
    // asked still answer as an ordinary JSON error.
    if(['/api/play/talk','/api/play/group-talk'].includes(p)&&m==='POST'&&body?.stream===true&&res){
      let started=false;const send=o=>{if(!started){started=true;res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});}res.write(JSON.stringify(o)+'\n');};
      const stream=p==='/api/play/group-talk'?groupTalk:talk;
      try{
        let later=null;
        const view=await stream(body,{
          deferChoices:body.defer_choices===true&&stream===talk?fn=>{later=fn;}:null,
          onReply:(reply,speaker,index,speaker_id,complete)=>send({reply,...(speaker?{speaker,index,speaker_id}:{}),...(complete?{reply_complete:true}:{})})
        });
        send({done:view,...(later?{pending_choices:true}:{})});
        if(later&&!res.destroyed){
          const suggestions=await later().catch(()=>null);
          if(suggestions&&!res.destroyed)send({suggestions});
        }
        res.end();
      }
      catch(e){if(!started)throw e;send({error:e.status?e.message:'Grok could not answer this time. Try again.',status:e.status||500,code:e.code||null});res.end();}
      return true;
    }
    if(p==='/api/play'&&m==='GET')return json(await overview(new URL(req.url,'http://local').searchParams.get('conversation_id'))),true;
    // Travel time from where Palor is to a few places, shown on exits and map pins (2026-11-13).
    if(p==='/api/play/eta'&&m==='GET'){const q=new URL(req.url,'http://local').searchParams,nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n])),from=currentNode(nodes)?.id||null;
      const ids=(q.get('to')||'').split(',').map(s=>{try{return decodeURIComponent(s);}catch{return '';}}).filter(id=>byId.has(id)).slice(0,60),vehicle=q.get('vehicle')==='1';
      if(q.get('neighborhood')==='1'){
        const plan=neighborhoodPreview(nodes,from,q);
        return json({minutes:Object.fromEntries(ids.map(id=>{
          const route=plan(id);
          return [id,route.reachable&&route.cross_town?travelMinutes(byId,from,route.target_id,{mode:'car'}):route.minutes];
        }))}),true;
      }
      // Another town: by car (the window then offers bike and train too); the place one really
      // arrives at (living room, lake shore) is what counts.
      return json({minutes:Object.fromEntries(ids.map(id=>{const to=arrivalOf(nodes,byId,from,id,origins(nodes)),other=from&&townOf(byId,from)?.id!==townOf(byId,to)?.id;return [id,travelMinutes(byId,from,to,{mode:other||vehicle?'car':'foot'})];}))}),true;}
    // Places that have no usable backdrop (2026-11-13), for the owner's "Hiányzó hátterek" list.
    if(p==='/api/play/backdrops/missing'&&m==='GET'){const nodes=await tree(),images=placeImages();
      // A backdrop that cannot be opened (WebP behind a .jpg name, missing file) counts as missing too.
      const out=[];for(const n of nodes){if(!n.location_id||n.archived||n.placed===false||kindOf(n)==='vehicle')continue;const own=images.get(n.location_id);const why=own?await unreadableImage(own):null;if(!own||why)out.push({id:n.id,location_id:n.location_id,name:n.short_name||n.name,path:(n.path||n.name)+(why?' ('+why+')':'')});}
      return json({places:out.sort((a,b)=>a.path.localeCompare(b.path,'hu'))}),true;}
    if((x=p.match(/^\/api\/play\/place\/([^/]+)$/))&&m==='GET'){let id;try{id=decodeURIComponent(x[1]);}catch{throw fail('Place not found',404);}return json(await place(id,preview)),true;}
    if(p==='/api/play/room-life'&&m==='POST'){
      const here=currentNode(await tree());
      return json({room_life:roomLife.answer(here,body||{})}),true;
    }
    if(p==='/api/play/travel'&&m==='POST')return json(await travel(body.node_id,body)),true;
    if(p==='/api/play/discovery'&&m==='POST')return json(openDiscovery(body)),true;
    if(p==='/api/play/roadside'&&m==='POST')return json(roadsideStop(body)),true;
    // Shared activities (NEXT_GEN 3.7, A1): what Palor may suggest doing with him here and now.
    if(p==='/api/play/activities'&&m==='GET')return json(await availableActivities(String(new URL(req.url,'http://local').searchParams.get('character_id')||''))),true;
    if(p==='/api/play/travel-options'&&m==='GET'){const q=new URL(req.url,'http://local').searchParams;return json(await travelChoices(String(q.get('to')||''))),true;}
    // The owner's corrections for a character (applied at once to his later replies).
    if((x=p.match(/^\/api\/play\/notes\/([0-9a-f-]{36})$/i))&&m==='GET')return json({notes:directorNotes(x[1])}),true;
    if(p==='/api/play/notes'&&m==='POST')return json(addDirectorNote(body)),true;
    if((x=p.match(/^\/api\/play\/notes\/([0-9a-f-]{36})$/i))&&m==='DELETE')return json(withdrawDirectorNote(x[1])),true;
    if(p==='/api/play/pose-coverage'&&m==='GET'){
      const nodes=await tree(),people=w.meetable(),weekStart=worldDayAt(now());
      const weekCells=new Map(people.map(({id})=>[id,schedules.week(id,weekStart).cells]));
      const inputs={all,one,people,nodes,sprites,weekCells,weekStart,venueOutfit};
      const report=await poseCoverage({...inputs,images:placeImages(),backgroundHash,calibrationRecord});
      const workPlaces=new Set(all("SELECT character_id,location_id FROM world_places WHERE role='work'").map(p=>p.character_id+'|'+p.location_id));
      const wardrobe=wardrobeCoverage({...inputs,natural:naturalForm,work:(id,location)=>workPlaces.has(id+'|'+location),
        venue:node=>{const local=outdoorMeeting(node);return {naturist:visitSettingAt(node)?.naturist,ambient:local&&(local.ambient||'if_shirtless_only')};}});
      return json({...report,wardrobe}),true;
    }
    if(p==='/api/play/items'&&m==='GET'){const nodes=await tree();return json({items:itemsView(nodes,currentNode(nodes)?.id)}),true;}
    if(p==='/api/play/items'&&m==='POST')return json({items:await itemAction(null,body)}),true;
    if((x=p.match(/^\/api\/play\/items\/([0-9a-f-]{36})$/))&&m==='POST')return json({items:await itemAction(x[1],body)}),true;
    if((x=p.match(/^\/api\/play\/conversations\/([a-f0-9-]{36})\/turn$/i))&&m==='POST'){await tree();return json(await turnRevisions.revise(x[1],body)),true;}
    if(p==='/api/play/talk'&&m==='POST')return json(await talk(body)),true;
    if(p==='/api/play/group-talk'&&m==='POST')return json(await groupTalk(body)),true;
    // Scene guests (2026-11-18): join, profile picture, leave, save as a real character.
    if(p==='/api/play/guests'&&m==='POST')return json(await addGuest(body||{})),true;
    if((x=p.match(/^\/api\/play\/guests\/([0-9a-f-]{36})\/image$/))&&m==='GET'){
      const g=guestRow(x[1]),q=new URL(req.url,'http://x').searchParams,file=q.get('intimate')==='1'?g.intimate_file:q.get('bare')==='1'?g.bare_file:g.image_file;if(!file||!res)throw fail('Nincs profilkép.',404);
      const bytes=await fs.readFile(path.join(guestDir(),path.basename(file)));res.writeHead(200,{'Content-Type':file.endsWith('.png')?'image/png':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(bytes);return true;}
    if((x=p.match(/^\/api\/play\/guests\/([0-9a-f-]{36})\/leave$/))&&m==='POST')return json(leaveGuest(x[1])),true;
    if((x=p.match(/^\/api\/play\/guests\/([0-9a-f-]{36})\/intimate$/))&&m==='POST')return json(await addIntimate(x[1])),true;
    if((x=p.match(/^\/api\/play\/guests\/([0-9a-f-]{36})\/shirtless$/))&&m==='POST')return json(await addShirtless(x[1])),true;
    if((x=p.match(/^\/api\/play\/guests\/([0-9a-f-]{36})\/pictures$/))&&m==='POST')return json(renewPictures(x[1])),true;
    if((x=p.match(/^\/api\/play\/guests\/([0-9a-f-]{36})\/save$/))&&m==='POST')return json(await saveGuest(x[1])),true;
    if(p==='/api/play/messages'&&m==='GET')return json({messages:messages()}),true;
    // The play screen's once-a-minute check: just the number, not the whole overview.
    // Waiting (next day part) and sleeping (next morning) move the game clock on; the world
    // catches up on its next check when the world engine is switched on.
    if(p==='/api/play/wait'&&m==='POST'){
      if(!gameClock)throw fail('The game clock is unavailable.',503);
      if(!['next_slot','morning','minutes'].includes(body.until))throw fail('Choose the next day part or the morning.');
      // Village commutes can be over in less than fifteen minutes.
      if(body.until==='minutes'&&![5,15,30,60,120].includes(body.minutes))throw fail('Válassz 5, 15, 30, 60 vagy 120 percet.');
      // Passing time ends every open talk first, saved like a goodbye (2026-11-15: a forgotten talk,
      // unseen on the screen, refused waiting with "End the conversation first").
      for(const c of all("SELECT p.id,c.name FROM play_conversations p JOIN characters c ON c.id=p.character_id WHERE p.status='open' AND p.rewound_at IS NULL")){
        try{await end(c.id);}catch(e){throw fail(`The conversation with ${c.name} could not be saved (${e.message}). Try again.`,409);}
      }
      const step=transaction(()=>{
        const step=gameClock.advance(body.until==='morning'?gameClock.toMorning():body.until==='minutes'?body.minutes:gameClock.toNextSlot(),body.until==='morning'?'sleep':'wait');
        if(step.advanced)observer?.record(body.until==='morning'?'alvás':'várakozás',step.now,{minutes:step.advanced,action:body.until==='morning'?'Palor ruha nélkül aludt reggelig.':'Palor várt '+step.advanced+' percet.'});
        return step;
      });
      await followPrivateLife().catch(e=>console.error('Private life: '+e.message));
      if(step.advanced){await tree();resolveArrival('wait');}
      worldEngine.maybeRun?.().catch?.(()=>{});
      return json({...step,clock:clock()}),true;
    }
    if(p==='/api/play/unread'&&m==='GET')return json({unread_messages:one('SELECT count(*) n FROM world_messages WHERE rewound_at IS NULL AND read_at IS NULL').n}),true;
    if(p==='/api/play/messages/read'&&m==='POST')return json(markMessagesRead()),true;
    if(p==='/api/play/aside'&&m==='POST')return json(await asides.send(body)),true;
    if(p==='/api/play/journal'&&m==='GET')return json({...await journalWithMedia(journalView(req)),weekend:weekend.journal()}),true;
    if(p==='/api/play/media/pick'&&m==='GET'){const q=new URL(req.url,'http://local').searchParams;
      return json(await director.pick({panel:q.get('panel')||'scene',characters:(q.get('characters')||'').split(',').filter(Boolean).slice(0,8),location_id:q.get('location')||null,mood:q.get('mood')||'everyday',context:(q.get('context')||'').slice(0,1500),limit:Math.min(24,Number(q.get('limit'))||6),
        allow:q.get('allow')||null,progress:q.get('progress')!==null&&q.get('progress')!==''?Number(q.get('progress')):null,daypart:['day','night'].includes(q.get('daypart'))?q.get('daypart'):null,after:/^[0-9a-f-]{36}$/.test(q.get('after')||'')?q.get('after'):null})),true;}
    if(p==='/api/play/media/feedback'&&m==='POST')return json(director.feedback(body)),true;
    if((x=p.match(/^\/api\/play\/journal\/([0-9a-f-]{36})\/media$/))&&m==='POST'){
      const row=journalEvent(x[1],journalView(req));if(!row)throw fail('Event not found',404);
      if(body.verdict===-1||body.verdict===1){const pl=JSON.parse(row.payload_json),ids=[...(pl.character_ids||[])];if(pl.with_palor&&w.palor())ids.push(w.palor().id);const cur=one('SELECT media_id FROM play_event_media WHERE event_id=?',row.id)?.media_id;if(cur)director.feedback({media_id:cur,panel:'journal',characters:ids,verdict:body.verdict});}
      return json({media:await director.forEvent(row,{repick:body.verdict!==1})}),true;}
    if(p==='/api/play/readiness'&&m==='GET')return json(await readiness()),true;
    if((x=p.match(/^\/api\/play\/observe\/([0-9a-f-]{36})$/))&&m==='GET')return json(await observation.view(x[1])),true;
    if(p==='/api/play/whereabouts'&&m==='GET'){await tree();return json(whereabouts({week:new URL(req.url,'http://local').searchParams.get('week')==='1'})),true;}
    if(p==='/api/play/schedules'&&m==='GET'){
      const palor=w.palor();
      const rows=w.people().filter(c=>c.id!==palor?.id||one("SELECT 1 FROM application_settings WHERE key=? AND json_extract(value,'$.advisory')=1",'world:schedule:'+c.id));
      return json({people:rows}),true;
    }
    if(p==='/api/play/invariants'&&m==='GET')return json(await invariantsReport()),true;
    {const wm=p.match(/^\/api\/play\/characters\/([a-f0-9-]{36})\/whispers$/i);if(wm){if(m==='GET')return json({whispers:whispers(wm[1])}),true;if(m==='POST')return json(addWhisper(wm[1],body)),true;}}
    if(p==='/api/play/schedules/import'&&m==='POST')return json(schedules.importFile(body?.file)),true;
    {const sc=p.match(/^\/api\/play\/schedules\/([a-f0-9-]{36})(?:\/(undo|propose|proposal|proposal\/accept|proposal\/reject|cycle))?$/i);
      if(sc){const [,cid,act]=sc;
        if(!act&&m==='GET'){
          const schedule=schedules.get(cid);
          if(!schedule.advisory&&new URL(req.url,'http://local').searchParams.get('trips')==='1'&&!wardrobeOnly({...schedule.character,race:raceOf(cid)})){
            await tree();
            schedule.travel=routineTripList(cid,clock().day);
          }
          return json(schedule),true;
        }
        if(act==='cycle'&&m==='POST')return json(schedules.setCycle(cid,body)),true;if(!act&&m==='POST')return json(schedules.save(cid,body)),true;
        if(m==='POST'){if(act==='undo')return json(schedules.undo(cid)),true;if(act==='propose')return json(await schedules.propose(cid)),true;if(act==='proposal')return json(schedules.storeProposal(cid,body,{source:body?.source||'external'})),true;return json(schedules.decide(cid,act==='proposal/accept',body?.expected_proposal)),true;}}}
    // N1 hidden events (owner-authored; drafts open only after approval).
    // Who draws a place's background and doors (2026-11-23, owner): override the town split for
    // listed tree nodes, {node_ids:[…], worker:'chatgpt'|'grok'|null}; null goes back to the split.
    if(p==='/api/play/order-worker'&&m==='POST'){
      const ids=Array.isArray(body?.node_ids)?body.node_ids.filter(x=>typeof x==='string'&&x.length<=200).slice(0,200):[];
      if(!ids.length||![null,'chatgpt','grok'].includes(body?.worker??null))throw fail('node_ids és worker (chatgpt, grok vagy null) kell.',400);
      let o={};try{o=JSON.parse(one('SELECT value FROM application_settings WHERE key=?','play:order-worker')?.value||'{}')||{};}catch{}
      for(const id of ids){if(body.worker)o[id]=body.worker;else delete o[id];}
      run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','play:order-worker',JSON.stringify(o));
      return json({order_worker:o}),true;}
    if(w.storyThreads&&await w.storyThreads.handle({p,m,body,json}))return true;
    if(p==='/api/play/hidden-events'&&w.hiddenEvents){if(m==='GET')return json({events:w.hiddenEvents.list()}),true;
      if(m==='POST'){try{return json(w.hiddenEvents.create(body,{status:body?.approve===true?'approved':'draft'})),true;}catch(e){throw fail(e.message,e.status||400);}}}
    // Optional AI planner (off unless the owner sets play:hidden-events:planner = on): only 'proposed' drafts, never live.
    if(p==='/api/play/hidden-events/propose'&&m==='POST'&&w.hiddenEvents){
      if(one('SELECT value FROM application_settings WHERE key=?','play:hidden-events:planner')?.value!=='on')throw fail('Az AI-tervező ki van kapcsolva.',409);
      const pid=w.palor()?.id,cast=w.meetable().filter(c=>c.id!==pid).slice(0,12);if(!cast.length)throw fail('Nincs szereplő, akinek eseményt lehetne javasolni.',409);
      const sys='Rejtett eseményeket javasolsz egy élő világhoz. Csak a megadott profilokból dolgozz, új életrajzi tényt ne találj ki. Palort a játékos viszi, neki ne adj eseményt. Mindenki felnőtt férfi. '
        +'Legfeljebb 3 javaslat. Feltétel-levelek: day_gte, day_lte, weekday_in, slot_in (reggel/delutan/este/ejszaka), level (szereplő-azonosító + gte/lte), revealed (+slots_since_gte); kombinálható all/any/not. '
        +'Csak JSON: {"events":[{"title":"","brief":"rövid vázlat, nem kész próza","character_ids":[""],"condition":{}}]}';
      const u=cast.map(c=>`## ${c.name} (${c.id})\n`+clip(w.profileText(c.profile,{explicit:false}),900)).join('\n\n');
      const out=await w.ask(sys,u,1200,{purpose:'world'});const made=[];
      for(const e of Array.isArray(out?.events)?out.events.slice(0,3):[]){try{made.push(w.hiddenEvents.create(e,{actor:'ai-planner',status:'proposed'}));}catch{}}
      return json({events:made}),true;}
    {const he=p.match(/^\/api\/play\/hidden-events\/([a-f0-9-]{36})\/(approve|archive|draft)$/i);if(he&&m==='POST'&&w.hiddenEvents){try{return json(w.hiddenEvents.setStatus(he[1],{approve:'approved',archive:'archived',draft:'draft'}[he[2]])),true;}catch(e){throw fail(e.message,e.status||400);}}}
    {const wd=p.match(/^\/api\/play\/whispers\/([a-f0-9-]{36})\/withdraw$/i);if(wd&&m==='POST')return json(withdrawWhisper(wd[1])),true;}
    if(p==='/api/play/export'&&m==='GET'){
      // The story so far as a Markdown file (journal + Palor's conversations), newest last.
      const {view,events}=journal(journalView(req)),creator=view==='creator';
      let md=creator?'# Élő világ – alkotói nézet\n':'# Palor naplója\n',day='';
      for(const e of events.reverse()){
        if(e.status==='proposed')continue;
        if(e.world_day!==day){day=e.world_day;md+=`\n## ${day}\n`;}
        const details=[e.source_label,e.slot,...e.characters].filter(Boolean).join(' · ');
        md+=`\n**${e.title}** (${details})\n\n${e.summary}\n`;
      }
      return json({filename:creator?'elo-vilag-tortenet.md':'palor-naploja.md',markdown:md}),true;
    }
    if((x=p.match(/^\/api\/play\/relationship\/([0-9a-f-]{36})$/))&&m==='GET')return json(relationshipDetail(x[1])),true;
    if((x=p.match(/^\/api\/play\/known-character\/([0-9a-f-]{36})$/))&&m==='GET')return json(knownCharacter(x[1])),true;
    if((x=p.match(/^\/api\/play\/talk-log\/([0-9a-f-]{36})$/))&&m==='GET')return json(wrapStatus(()=>talkHistory.timeline(x[1]))),true;
    if((x=p.match(/^\/api\/play\/talk-log\/talk\/([0-9a-f-]{36})$/))&&m==='GET')return json(wrapStatus(()=>talkHistory.talk(x[1]))),true;
    if(p==='/api/play/invite'&&m==='POST')return json(await invite(body)),true;
    if(p==='/api/play/talk/meeting'&&m==='POST'){
      if(!body||Object.keys(body).some(k=>!['conversation_id','line_id','action'].includes(k))||
        typeof body.conversation_id!=='string'||typeof body.line_id!=='string'||!['accept','decline','cancel'].includes(body.action))
        throw fail('Érvénytelen találkozóválasz.',400);
      await tree();
      const updated=transaction(()=>{
        const c=one('SELECT * FROM play_conversations WHERE id=?',body.conversation_id);
        if(!c||inFlight.has(c.id)||inFlight.has(c.character_id)||c.channel==='in_person'&&c.location_id!==sceneNode(currentNode(treeCache.nodes))?.location_id)
          throw fail('Közben megváltozott a beszélgetés.',409);
        const answer=dialogueMeetings.respond(c,body);
        return {...conversationView(c.id),...(body.action==='decline'?answer:{})};
      });
      return json(updated),true;
    }
    if(p==='/api/play/summon'&&m==='POST')return json(await summon(body)),true;
    if(p==='/api/play/go-together'&&m==='POST')return json(await goTogether(body)),true;
    if(p==='/api/play/go-together/cancel'&&m==='POST')return json(cancelDeparture(body)),true;
    if((x=p.match(/^\/api\/play\/initiatives\/([0-9a-f-]{36})\/respond$/))&&m==='POST'){
      await tree();return json(initiatives.respond(x[1],body)),true;
    }
    if((x=p.match(/^\/api\/play\/invitations\/([0-9a-f-]{36})$/))&&m==='POST')return json(answerInvitation(x[1],body.accept)),true;
    if(p==='/api/play/scenes/scan'&&m==='POST')return json(await needScenes().scan(w.meetable().map(c=>c.id))),true;
    if(p==='/api/play/scenes/upload'&&m==='POST')return json(await needScenes().upload(body)),true;
    // A new label may make a cached stand-in figure no longer everyday: clear the cache.
    if(p==='/api/play/content'&&m==='POST'){const r=needScenes().setContent(body.media_id,body.level);director.clearCache();return json(r),true;}
    if(p==='/api/play/inserts'&&m==='GET')return json({inserts:needScenes().recentInserts()}),true;
    if(p==='/api/play/prompts'&&m==='GET'){const q=new URL(req.url,'http://local').searchParams;return json(await needScenes().prompts({character_id:q.get('character_id')||null,location_id:q.get('location_id')||null,conversation_id:q.get('conversation_id')||null})),true;}
    if(p==='/api/play/settings'&&m==='GET')return json(playSettings()),true;
    if(p==='/api/play/settings'&&m==='POST')return json(savePlaySettings(body)),true;
    if(p==='/api/play/phone'&&m==='GET')return json({contacts:encounters.contacts(phoneContacts())}),true;
    if((x=p.match(/^\/api\/play\/phone\/([0-9a-f-]{36})$/))&&m==='GET'){
      const morning=encounters.morning(x[1]);
      const open=one("SELECT * FROM play_conversations WHERE character_id=? AND channel='phone' AND status='open' AND rewound_at IS NULL ORDER BY rowid DESC LIMIT 1",x[1]);
      if(open)await tree();
      const meeting=open?dialogueMeetings.view(open):{};
      return json({items:phoneThread(x[1]),...(morning?{morning}:{}),
        ...(meeting.meeting||meeting.suggested_destination?{open_meeting_conversation_id:open.id,...meeting}:{})}),true;
    }
    if((x=p.match(/^\/api\/play\/shared-photos\/([0-9a-f-]{36})$/))&&m==='GET')return json({photos:await sharedPhotos(x[1])}),true;
    if((x=p.match(/^\/api\/play\/album\/([0-9a-f-]{36})$/))&&m==='GET')return json(await album(x[1])),true;
    if((x=p.match(/^\/api\/play\/photos\/([0-9a-f-]{36})$/))&&m==='GET'){
      const q=new URL(req.url,'http://local').searchParams;
      return json(await photos(x[1],null,{conversationId:q.get('conversation_id'),lineId:q.get('line_id'),
        context:(q.get('context')||'').slice(-1500),intimateWanted:q.get('intimate')==='1',
        after:/^[0-9a-f-]{36}$/.test(q.get('after')||'')?q.get('after'):null,beat:q.get('beat')||null})),true;
    }
    if(p==='/api/play/photos/seen'&&m==='POST')return json(markSeenPhoto(body.character_id,body.media_id,body.conversation_id)),true;
    if(p==='/api/play/relationships'&&m==='GET')return json(relationships()),true;
    if((x=p.match(/^\/api\/play\/conversations\/([0-9a-f-]{36})$/))&&m==='GET'){await tree();return json(new URL(req.url,'http://local').searchParams.has('poses')?await poseGallery(x[1],new URL(req.url,'http://local').searchParams):conversationView(x[1])),true;}
    if((x=p.match(/^\/api\/play\/conversations\/([0-9a-f-]{36})\/end$/))&&m==='POST')return json(await end(x[1])),true;
    // The owner corrects the tracked body position (Testhelyzet panel, 2026-11-30).
    if((x=p.match(/^\/api\/play\/conversations\/([0-9a-f-]{36})\/body$/))&&m==='POST'){
      await tree();
      const c=one("SELECT * FROM play_conversations WHERE id=? AND rewound_at IS NULL",x[1]);
      if(!c)throw fail('Conversation not found',404);if(c.status!=='open'||c.channel!=='in_person')throw fail('Ez a beszélgetés már nem nyitott jelenet.',409);
      if([c.id,c.character_id,'guest:'+c.id].some(key=>inFlight.has(key)))throw fail('Még folyamatban van egy válasz. Várd meg a végét.',409);
      if(conversationAt(c,currentNode(treeCache.nodes))!==c)throw fail('Időközben változott a helyszín. Frissítsd a beszélgetést.',409);
      const memo=groupMemoOf(c),pair=currentPair(c,memo);
      const cast=sceneParticipants(c),state=readScene(memo,cast,memo.scene_state?.v===2?[]:lines(c.id));
      const field=['leader_id','tempo_id'].find(k=>Object.hasOwn(body||{},k));
      const manual=body?.palor_role!==undefined;
      const latest=one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',c.id)?.id;
      if(manual||field){
        if(Object.keys(body).some(k=>![field||'palor_role','reply_id'].includes(k)))throw fail('Érvénytelen szerepbeállítás.',400);
        if(manual&&(!pair||c.mode!=='intimate'&&!pair.role))throw fail('A szerepeket kétszemélyes, intim jelenetben állíthatod be.',409);
        if(manual&&!['active','passive'].includes(body.palor_role))throw fail('Érvénytelen szerepbeállítás.',400);
        if(field){
          if(!state||cast.length!==2||c.mode==='group'||memo.scene_state===null||
            !memo.scene_state&&memo.intimacy_arc?.phase==='closed')throw fail('Az irányítást nyitott kétszemélyes jelenetben állíthatod be.',409);
          if(body[field]!==null&&!cast.some(p=>p.id===body[field]))throw fail('Érvénytelen résztvevő.',400);
        }
        if(!body.reply_id||body.reply_id!==latest)
          throw fail('Közben megváltozott a jelenet. Frissítsd a beszélgetést.',409);
      }
      if(pair?.role)memo.scene_roles=roleIds(pair.ids,pair.role);
      const correctScene=next=>{
        if(!state||!memo.scene_state&&memo.intimacy_arc?.phase==='closed')return next;
        // A pose picked from the validated gallery preserves its own contact
        // list and phase, including when a legacy body predates the registry.
        const base=body.pose?{...state,actions:next.acts}:state;
        const change=advanceScene(base,{cast,turnId:state.turn_id||latest,at:iso(),corrected:true,lines:[],
          body:next,previousBody:memo.body,roles:memo.scene_roles,control:field?{[field]:body[field]}:{}});
        memo.scene_state=change.state;
        return change.body;
      };
      if(body?.pose){
        const {cast,revision}=poseOptions(c);
        if(revision!==body.revision)throw fail('Közben változott a jelenet. Nyisd meg újra a póztárat.',409);
        let next=applyPose(memo.body,cast,body.pose,iso());
        if(body.phase!==undefined){
          if(!Number.isFinite(body.phase)||body.phase<0||body.phase>=1||!['penetration','oral','mutual'].includes(poses.find(p=>p.key===body.pose)?.kind))
            throw fail('Érvénytelen mozgásfázis.',400);
          if(memo.body?.template===body.pose)next={...memo.body,updated_at:iso()};
          next.phase=body.phase;
        }
        next=correctScene(next);
        transaction(()=>{
          run('UPDATE play_conversations SET memo_json=? WHERE id=?',JSON.stringify({...memo,body:next,visual:null,scene_label:null,scene:null}),c.id);
          rememberPicture(c.id);
        });
        return json(conversationView(c.id)),true;
      }
      const before=memo.body;
      const next=manual||field?before:correctBody(before||null,body?.text,iso());
      const corrected=manual?body.palor_role:!field&&pair&&sceneRole(pair.role,{player:next.owner.text,partner:pair.partner});
      if(corrected)memo.scene_roles=roleIds(pair.ids,corrected);
      memo.body=correctScene(consistentBody(next,corrected||pair?.role,pair));
      transaction(()=>{
        run('UPDATE play_conversations SET memo_json=? WHERE id=?',JSON.stringify(memo),c.id);
        if(before!==memo.body)rememberPicture(c.id);
      });
      const {picture_description,choices,more_choices,scene_roles,scene_state}=conversationView(c.id);
      return json({body:bodyView(memo.body),picture_description,choices,more_choices,scene_roles,scene_state}),true;
    }
    return false;
  }
  function guestGenerationContext(gid){const guest=guestRow(gid);if(guest.left_at)throw fail('Ez a vendégszereplő már elment.',409);return {id:guest.id,name:guest.name,prompt:'Photorealistic photograph of one adult man, fully clothed in his everyday clothes. '+GUEST_FRAMING+' '+(guest.portrait_prompt||guest.description)};}
  async function saveGeneratedGuest(gid,bytes,provenance){const guest=guestRow(gid);if(guest.left_at)throw fail('Ez a vendégszereplő már elment.',409);await fs.mkdir(guestDir(),{recursive:true});const folderStat=await fs.lstat(guestDir()),relative=path.relative(await fs.realpath(dataDir),await fs.realpath(guestDir()));if(folderStat.isSymbolicLink()||!folderStat.isDirectory()||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||!/^[a-f0-9-]{36}$/i.test(gid)||!/^[a-f0-9-]{36}$/i.test(provenance.run_id))throw fail('A vendégkép tárolója nem biztonságos.',409);const name=gid+'-sogni-'+provenance.run_id+(bytes[0]===0xff?'.jpg':'.png'),file=path.join(guestDir(),name);try{await fs.writeFile(file,bytes,{flag:'wx'});}catch(error){if(error.code!=='EEXIST')throw error;const stat=await fs.lstat(file);if(stat.isSymbolicLink()||!stat.isFile()||!bytes.equals(await fs.readFile(file)))throw error;}run("UPDATE play_guests SET image_status='done',bare_status='off',intimate_status='off',image_file=?,image_note=? WHERE id=?",name,'Sogni '+provenance.model+' · '+provenance.run_id,gid);return {guest_id:gid,image_file:name,canon_changed:false};}
  // A new seed character's places and week, written by ChatGPT with create_seed_character
  // (2026-11-23): existing locations only; his week only at his own places; previous week kept.
  function seedLife(cid,{places=[],week=[]}={}){return transaction(()=>{
    const ROLES=['home','work','routine','other'];let linked=0;
    for(const p of Array.isArray(places)?places.slice(0,12):[]){
      if(!p||!ROLES.includes(p.role)||!one('SELECT 1 FROM locations WHERE id=?',p.location_id))continue;
      linked+=Number(run('INSERT OR IGNORE INTO world_places VALUES(?,?,?,?,?,?,?)',randomUUID(),cid,p.location_id,p.role,clip(p.note||'mag-szereplő',300),'suggested',iso()).changes);}
    const own=new Set(w.placesOf(cid).map(p=>p.location_id)),grid={},seasonal=[];
    for(const c of Array.isArray(week)?week.slice(0,40):[]){const day=Number(c?.day),k=day+'|'+c?.slot;
      if(!Number.isInteger(day)||day<0||day>6||!SLOTS.some(x=>x.id===c?.slot)||!own.has(c?.location_id))continue;
      const cell={location_id:c.location_id,activity:clip(c.activity||'',200),privacy:['public','private','secret'].includes(c.privacy)?c.privacy:'public'};
      // A cell with months (e.g. a summer beach) is a seasonal entry: it wins in those months only.
      const months=Array.isArray(c.months)?[...new Set(c.months.map(Number).filter(m=>Number.isInteger(m)&&m>=1&&m<=12))]:[];
      if(months.length){seasonal.push({days:[day],slot:c.slot,...cell,months});continue;}
      if(!grid[k])grid[k]=cell;}
    if(Object.keys(grid).length||seasonal.length){schedules.save(cid,{grid},{actor:'seed-character'});
      if(seasonal.length){const key='world:schedule:'+cid,rec=JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key).value);
        rec.entries=[...seasonal,...rec.entries];run('UPDATE application_settings SET value=? WHERE key=?',JSON.stringify(rec),key);}}
    return {places_linked:linked,week_cells:Object.keys(grid).length,seasonal_cells:seasonal.length};});}
  return {handle,overview,place,travel,talk,end,positions,observationBrief:observation.brief,prompts:a=>needScenes().prompts(a),scenes,storyOps:stories.ops,townOps,guestGenerationContext,saveGeneratedGuest,seedLife};
}
