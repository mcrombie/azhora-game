// Plain language:
//   Find a camera position for a named view of western Azhora.
// Technical role:
//   Resolve review fixtures from regional landmarks and current world geometry. Return null for
//   views handled elsewhere.

import * as TelemoniaTown from '../../content/regions/telemonia/telemonia-town.js';
import { MITHALA_LANDMARKS as MITHALA_MARKS, MITHALA_SUMMER_CHANNELS as MITHALA_SUMMER } from '../../content/regions/mithala/mithala-world.js';
import { CHANNEL_VIEW as SELEMIS_CHANNEL_VIEW, HARBOUR as SELEMIS_HARBOUR, HEADS as SELEMIS_HEADS, HILLS as SELEMIS_HILLS, SOUTH_CLIFFS as SELEMIS_SOUTH_CLIFFS, WINTER_BEDS as SELEMIS_BEDS } from '../../content/regions/selemis/selemis-world.js';
import { cityPoint as imlamdrisPoint } from '../../content/regions/south-suval/south-suval-world.js';
import { DINELV_ASCENT as SOUTHWEST_ASCENT, DINELV_GAPS as SOUTHWEST_GAPS, DINELV_MESAS as SOUTHWEST_TABLES, GANESH_DEPRESSIONS as SOUTHWEST_PANS, GANESH_WASHES as SOUTHWEST_WASHES, HAMA_BEDS as SOUTHWEST_HAMA_BEDS, HETH_HOLLOWS as SOUTHWEST_HOLLOWS, MAROSH_GAP as SOUTHWEST_WATER_GAP, MAROSH_RIDGE as SOUTHWEST_MAROSH_RIDGE, MEROSHE_BENCHES as SOUTHWEST_BENCHES, MEROSHE_DUNES as SOUTHWEST_DUNES, MEROSHE_SALT as SOUTHWEST_SALT, NAVARTH_CRESTS as SOUTHWEST_CRESTS, SOUTHWEST_LANDMARKS as SOUTHWEST_MARKS, TROGO_CLEARINGS as SOUTHWEST_CLEARINGS, TROGO_CREST as SOUTHWEST_TROGO_CREST, TROGO_GULLIES as SOUTHWEST_GULLIES } from '../../content/regions/southwest/southwest-world.js';
import { BELKETH as TELEMONIA_BELKETH, KETHORN as TELEMONIA_KETHORN, KETHORN_WALL as TELEMONIA_WALL, PASSES as TELEMONIA_PASSES, PLAIN_MIDDLE as TELEMONIA_PLAIN, ROTHKAR as TELEMONIA_ROTHKAR, ROTHKAR_WAY as TELEMONIA_WAY, TERRACE_VIEW as TELEMONIA_TERRACES, kethornPoint as telemoniaRockPoint, passCol as telemoniaPassCol } from '../../content/regions/telemonia/telemonia-world.js';
import { LANDING, VARN, VARN_CIRCUIT, VARN_KEEP, VARN_SLABS, VARN_WATCHES, slabFoot, varnWicket } from '../../content/regions/varn/varn-world.js';
import { LOTHARN_FORTS } from '../../content/regions/west-lotharn/lotharn-forts.js';
import { COL as WEST_LOTHARN_COL, LONG_VALLEY as WEST_LONG_VALLEY, NORTH_VALLEY as WEST_NORTH_VALLEY, NOTCH as WEST_LOTHARN_NOTCH, PEAKS as WEST_LOTHARN_PEAKS, RAMPS as WEST_LOTHARN_RAMPS, pointOn as westLotharnPointOn } from '../../content/regions/west-lotharn/west-lotharn-world.js';
import { CARICA, EER_CHANNELS, ELA_SOUTH_REACH, ISAREOS_RIVER, LIZEEM, MENETH_BECKS, MENETH_RIDGES, MITHALA_MAIN as MITHALA_MAIN_CHANNEL, MITHALA_NORTH_BRAID as MITHALA_BRAID, NETH, NETHEREUM_HOLLOW, NETHEREUM_STREAMS, VAELLIR as SOUTHWEST_VAELLIR, VASTOS_BASINS, VASTOS_BRAID, VASTOS_PANS, VASTOS_RIVER, VASTOS_SINTER, WEST_BRAIDS, menethTroughZ } from '../../content/regions/western-regions/west-regions.js';
import { canStand } from '../../gameplay/movement/game-state.js';
import { SEA_LEVEL } from '../../world/terrain/region-world.js';

/**
 * Where the camera stands for a named western view, and what it looks at, from
 * the regions' own numbers rather than typed-in coordinates.
 *
 * `review()` puts the camera at `look + (sin yaw, cos yaw) * d` and points it
 * back at `look`, so a shot is fully described by the thing being looked at and
 * the place the camera is looking from. `shot()` takes exactly those two and
 * works the yaw and the distance out, which is the only way to be sure a view
 * ends up on the side of the river it was meant to be on.
 */
export function westReviewSpot(view, world, westLife, cameraCrowding){
  /**
   * `stand` is where the traveler is put, which is the camera's own spot unless a
   * view says otherwise. It says otherwise for the animals: the camera has to be
   * four metres from a heron to show one, and a heron four metres from a traveler
   * is a heron in the air. `review()` freezes the camera on `look` independently
   * of the player, so the two can be separated and the bird can be looked at
   * living rather than leaving.
   */
  const shot=(camera,target,pitch,height=1,self=false,stand=camera)=>({
    x:stand.x,z:stand.z,pitch,self,
    yaw:Math.atan2(camera.x-target.x,camera.z-target.z),
    d:Math.max(2,Math.hypot(camera.x-target.x,camera.z-target.z)),
    look:{x:target.x,z:target.z,y:height},
  });
  /** A point `out` metres off a watercourse, on the side the normal points to. */
  const beside=(course,at,out,side=1)=>{
    const s=course.samples[Math.round((course.samples.length-1)*at)];
    return {sample:s,spot:{x:s.x+s.nx*out*side,z:s.z+s.nz*out*side}};
  };
  if(view==='lotharn-kemrath')return shot({x:-1560,z:-805},{x:-1300,z:-840},.12,14);
  if(view==='lotharn-inn')return shot({x:-1068,z:-881},{x:-1086,z:-897},.12,4.5);
  if(view==='lotharn-workings')return shot({x:-1286,z:-852},{x:-1292,z:-890},.1,2.5);
  if(view==='lotharn-north')return shot({x:-1235,z:-1175},{x:-1262,z:-990},.08,24);
  if(view==='lotharn-north-overlook')return {
    x:-1270,z:-1090,look:{x:-1230,z:-1005,y:285-world.heightAt(-1230,-1005)},
    yaw:-2.701750070774057,pitch:.8858457014452472,d:148.492424049175,
  };
  if(view==='lotharn-western-shoulder')return shot({x:-1300,z:-1010},{x:-1392,z:-951},.14,14);
  // Varn (src/content/regions/varn/varn-world.js), worked out from the city's own plan: from the pass, from Amod, a wall end
  // where it meets the rock, up the street from the lower court to the keep, the citadel's yard, and the
  // whole of it from over the Amod road.
  if(view.startsWith('varn-')){const gate=id=>VARN_CIRCUIT.gates.find(one=>one.id===id).centre,pass=gate('varn-pass-gate'),amod=gate('varn-amod-gate'),nw=VARN_CIRCUIT.corners[0];
    // Every look here is taken eight metres up or more: the camera is drawn in by anything solid on its line that stands
    // over its look (cameraPullIn), and a wall, a ditch or a shut gate does. And every camera stands on a road: the
    // woods either side are no colliders, and a camera inside a crown photographs a leaf.
    if(view==='varn-pass')return shot({x:pass.x+10,z:pass.z-43},{x:pass.x,z:pass.z+4},.1,9);
    if(view==='varn-pass-gate')return shot({x:pass.x+2,z:pass.z-21},{x:pass.x,z:pass.z},.05,8);
    if(view==='varn-amod')return shot({x:amod.x+26,z:amod.z+62},{x:amod.x,z:amod.z-22},.13,11);
    if(view==='varn-amod-gate')return shot({x:amod.x+1.5,z:amod.z+17},{x:amod.x,z:amod.z},.05,8);
    if(view==='varn-wall-end')return shot({x:nw.x+27,z:nw.z-10},{x:nw.x-1,z:nw.z},.2,7);
    if(view==='varn-street')return shot({x:VARN.axis+3,z:amod.z-13},{x:VARN_KEEP.x+8,z:VARN_KEEP.z+6},.13,10);
    if(view==='varn-citadel')return shot({x:VARN.axis-1,z:pass.z+24},{x:VARN_KEEP.x,z:VARN_KEEP.z},.14,12);
    if(view==='varn-above')return shot({x:VARN.x+30,z:VARN.z+150},{x:VARN.x,z:VARN.z},.62,4);
    // The west jamb from the lower court: the curtain dying into fifty-six metres of rock, and the breastwork on its lip.
    if(view==='varn-jamb')return shot({x:VARN.axis+30,z:amod.z-10},{x:nw.x-3,z:VARN.z-8},.04,24);
    // The climbers' route (VARN_SLABS): the north slab from the forecourt, the south slab from Amod's hills, and the landing
    // with its watch from the shelf beside it, over the twelve-metre step. The garrison: the Pass Gate's gallery and towers
    // from the upper court, with the two men inside the gate; and the Amod Gate's wicket from the road.
    if(view==='varn-slab-north'){const s=VARN_SLABS[0],f=slabFoot(s);return shot({x:f.x-9,z:f.z-24},{x:f.x,z:s.lipZ-4.5},.02,2);}
    if(view==='varn-slab-south'){const s=VARN_SLABS[1],f=slabFoot(s);return shot({x:f.x+8,z:f.z+26},{x:f.x,z:s.lipZ+4.5},.02,2);}
    if(view==='varn-landing')return shot({x:LANDING.maxX+14,z:VARN.z-14},{x:VARN_WATCHES[1].x,z:VARN_WATCHES[1].z},.1,9);
    if(view==='varn-garrison')return shot({x:pass.x+4,z:pass.z+22},{x:pass.x,z:pass.z},.12,11);
    if(view==='varn-wicket'){const w=varnWicket();return shot({x:w.x+3,z:w.z+14},{x:w.x,z:w.z},.02,2.6);}
    return null;}
  // The three forts on the other passes (src/content/regions/west-lotharn/lotharn-forts.js): each from the mountains' side of its gate,
  // `-back` from the Empire's side, `-keep` at its keep and barrack, and `-end` where its wall's far end meets the rock.
  if(view.startsWith('fort-')){const back=view.endsWith('-back'),fort=LOTHARN_FORTS.find(one=>one.id===(back?view.slice(0,-5):view));
    // Looks nine metres up and more, for the same reason as Varn's: a wall on the camera's line draws it in.
    if(view.endsWith('-keep')||view.endsWith('-end')){const keep=view.endsWith('-keep'),one=LOTHARN_FORTS.find(f=>f.id===view.slice(0,keep?-5:-4));if(!one)return null;
      const n=one.inward,e=one.circuit.edges[0].dir;
      if(keep)return shot({x:one.keep.x+n.x*34-e.x*12,z:one.keep.z+n.z*34-e.z*12},{x:one.keep.x,z:one.keep.z},.14,9);
      return shot({x:one.b.x-e.x*40-n.x*30,z:one.b.z-e.z*40-n.z*30},{x:one.b.x-e.x*10,z:one.b.z-e.z*10},.08,14);}
    // From forty-six metres off the gate and a little toward the wall's middle, high enough to see over the wood it stands in.
    if(!fort)return null;const g=fort.gateAt,n=fort.inward,e=fort.circuit.edges[0].dir,side=back?1:-1,off=fort.gate<fort.length/2?12:-12;
    return shot({x:g.x+n.x*side*46+e.x*off,z:g.z+n.z*side*46+e.z*off},{x:g.x,z:g.z},.3,9);}
  // The West Lotharn. Every one is worked out from the country's own numbers rather than typed in,
  // so a view cannot drift off the thing it shows when a summit or a ramp moves.
  if(view==='west-lotharn-crest'){const top=WEST_LOTHARN_PEAKS[0];
    return shot({x:top.x+6,z:top.z+126},{x:top.x,z:top.z},.10,3);}
  // From the crest's own bald, north along the massif to the north summit: the top of the range.
  if(view==='west-lotharn-bald'){const top=WEST_LOTHARN_PEAKS[0],north=WEST_LOTHARN_PEAKS[1];
    return shot({x:top.x-6,z:top.z+6},{x:north.x,z:north.z},.06,30);}
  if(view==='west-lotharn-ramp'){const ramp=WEST_LOTHARN_RAMPS.find(one=>one.id==='the-crest-ramp-3')??WEST_LOTHARN_RAMPS[0];
    const a=ramp.line.points[Math.round((ramp.line.points.length-1)*.5)],b=ramp.line.points[0];
    return shot({x:b.x+(b.x-a.x)*1.4,z:b.z+(b.z-a.z)*1.4},{x:a.x,z:a.z},.16,3);}
  if(view==='west-lotharn-valley'){const p=westLotharnPointOn(WEST_LONG_VALLEY.line,150),q=westLotharnPointOn(WEST_LONG_VALLEY.line,430);
    return shot({x:p.x,z:p.z},{x:q.x,z:q.z},.05,16);}
  // From Kemrath's floor on the East Lotharn's side, looking west at the gap and the West's east arm over it.
  if(view==='west-lotharn-col')return shot({x:WEST_LOTHARN_COL.x+90,z:WEST_LOTHARN_COL.z-10},{x:WEST_LOTHARN_COL.x-16,z:WEST_LOTHARN_COL.z-6},.06,16);
  if(view==='west-lotharn-notch'){const p=westLotharnPointOn(WEST_LOTHARN_NOTCH.line,40),q=westLotharnPointOn(WEST_LOTHARN_NOTCH.line,130);
    return shot({x:p.x+9,z:p.z},{x:q.x,z:q.z},.09,6);}
  if(view==='west-lotharn-north-valley'){const p=westLotharnPointOn(WEST_NORTH_VALLEY.line,24),q=westLotharnPointOn(WEST_NORTH_VALLEY.line,170);
    return shot({x:p.x,z:p.z},{x:q.x,z:q.z},.06,10);}
  // The Mithala plain. Worked out from the country's own numbers - the channels' own sample lines
  // and the landmark points - so a view cannot drift off the thing it shows when a course moves.
  // `along` is a point on a course's centre line and `beside` steps off it by its own normal.
  if(view.startsWith('mithala-')){
    const along=(course,t)=>{const s=course.samples,i=Math.max(0,Math.min(s.length-1,Math.round((s.length-1)*t)));return s[i];};
    const beside=(sample,out)=>({x:sample.x+sample.nx*out,z:sample.z+sample.nz*out});
    const mark=id=>MITHALA_MARKS.find(one=>one.id===id);
    // Standing on the levee of the main channel's braided reach, looking down it: the country.
    // Across the braided reach, from above the levee: two threads, a bar between them and the far
    // bank's gallery. This one took three tries and the two failures are both facts about the
    // country. Looking *along* the channel put the camera on the water and filled the frame with
    // it; and standing on the levee at eye height showed no river at all, because a levee stands a
    // pace and a half over a channel cut a metre into a plain with no relief in it - which is why
    // the lore's villages are on the banks and why the gallery is how a traveler finds the water.
    if(view==='mithala-main-channel'){const a=along(MITHALA_MAIN_CHANNEL,.52);
      return shot(beside(a,44),beside(a,-14),.30,1);}
    // The gallery from out on the grass: the dark line with nothing behind it that finds the river.
    if(view==='mithala-gallery'){const a=along(MITHALA_MAIN_CHANNEL,.62);
      return shot(beside(a,-165),{x:a.x,z:a.z},.05,10);}
    // The meeting of the arms, from the dry ground inside the fork.
    if(view==='mithala-meeting'){const m=mark('mithala-meeting');
      return shot({x:m.x+110,z:m.z+70},{x:m.x,z:m.z},.05,2);}
    // The round horizon: the middle of the upper grass, looking west at nothing at all.
    if(view==='mithala-horizon'){const m=mark('round-horizon');
      return shot({x:m.x,z:m.z},{x:m.x-400,z:m.z-40},.02,4);}
    // The apron, the only rise on the plain, seen from the flood plain below it.
    if(view==='mithala-apron'){const m=mark('south-mithala-apron');
      return shot({x:m.x+40,z:m.z+190},{x:m.x,z:m.z},.05,6);}
    // A summer channel: a cut bed with nothing in it, walked down the middle.
    if(view==='mithala-summer-channel'){const c=MITHALA_SUMMER[0],a=c.points[1],b=c.points[3];
      return shot({x:a.x,z:a.z},{x:b.x,z:b.z},.06,1.4);}
    // The fen margin going north into the Acor Wetlands, with no line anywhere to mark it.
    if(view==='mithala-fen'||view==='mithala-wet-tip'){
      const [eye,target]=view==='mithala-fen'
        ?[{x:-1830,z:-1966},{x:-1850,z:-1990}]
        :[{x:-1494,z:-2034},{x:-1522,z:-2070}];
      const ground=(x,z)=>world.renderedGroundHeight?.(x,z)??world.heightAt(x,z);
      const ty=ground(target.x,target.z)+.65,ey=ground(eye.x,eye.z)+2.1;
      const horizontal=Math.hypot(eye.x-target.x,eye.z-target.z),dy=ey-ty;
      return {...shot(eye,target,Math.atan2(dy,horizontal),ty-world.heightAt(target.x,target.z)),
        d:Math.hypot(horizontal,dy)};
    }
    // The north braid coming down off the shelf, from its own bank.
    if(view==='mithala-braid'){const a=along(MITHALA_BRAID,.58),b=along(MITHALA_BRAID,.80);
      return shot(beside(a,26),{x:b.x,z:b.z},.05,3);}
  }
  // The southwestern block. Worked out from the country's own numbers - the Vaellir's own sample
  // line, the washes' and the depressions' own points, and the landmarks - so a view cannot drift
  // off the thing it shows when a course or a landform moves.
  if(view.startsWith('southwest-')){
    const along=(course,t)=>{const s=course.samples,i=Math.max(0,Math.min(s.length-1,Math.round((s.length-1)*t)));return s[i];};
    const beside=(sample,out)=>({x:sample.x+sample.nx*out,z:sample.z+sample.nz*out});
    const mark=id=>SOUTHWEST_MARKS.find(one=>one.id===id);
    // The Ganesh: standing on the desert floor looking west along the wind grain at nothing at all.
    if(view==='southwest-ganesh'){const m=mark('ganesh-floor');
      return shot({x:m.x+60,z:m.z+40},{x:m.x-420,z:m.z-120},.02,5);}
    // The western rim of the Navarth plateau, from the desert below it: thirty metres of fall and
    // then a horizon with nothing on it.
    if(view==='southwest-rim'){const m=mark('navarth-west-rim');
      return shot({x:m.x-230,z:m.z+120},{x:m.x,z:m.z},.06,8);}
    // The plateau itself, from one swell looking across the sweeps to the next.
    if(view==='southwest-plateau'){const a=SOUTHWEST_CRESTS[5],b=SOUTHWEST_CRESTS[6];
      return shot({x:a.x,z:a.z},{x:b.x,z:b.z},.04,4);}
    // The Vaellir from its own bank, below the ford, where it is a wall of deep water. Two tries
    // were wrong and both are the same mistake: at +34 the camera stood in the middle of the
    // river, and at -62 it stood in East Pyros, which is not built and takes the default sky. The
    // West Pyros bank is the **positive** side of this course's normal, measured; the camera
    // stands sixty metres back on it and looks across.
    if(view==='southwest-vaellir'){
      return shot({x:-2735.464,z:1380.806},{x:-2718.752,z:1288.345},.12,16);}
    // The gallery from out on the plain: the dark line with nothing behind it that finds the river.
    if(view==='southwest-gallery'){const a=along(SOUTHWEST_VAELLIR,.62);
      return shot(beside(a,175),{x:a.x,z:a.z},.05,10);}
    // A wash: a cut bed with nothing in it, walked down the middle out of the wind.
    if(view==='southwest-wash'){const w=SOUTHWEST_WASHES[1],a=w.line[1],b=w.line[3];
      return shot({x:a.x,z:a.z},{x:b.x,z:b.z},.06,1.4);}
    // A depression on the Ganesh Plain, from the bare clay outside it: the only green there is.
    if(view==='southwest-depression'){const pan=SOUTHWEST_PANS[2];
      return shot({x:pan.x+pan.radius+90,z:pan.z+40},{x:pan.x,z:pan.z},.05,2.5);}
    // The gulf shore: a desert running out at the sea.
    if(view==='southwest-shore'){const m=mark('ganesh-shore');
      return shot({x:m.x+150,z:m.z+90},{x:m.x-90,z:m.z-60},.04,4);}
    // ----- The four Meroshe deserts. Each view shows one country's one surface, worked out from
    // that surface's own numbers - a bench's own line, the dune field's own bearing, the salt pan's
    // own ellipse, a fan's own down-slope - so none of them can drift off the thing it is for.
    // The hamada: crossing two bench risers, with the thorn in the joints and bare rock between.
    if(view==='southwest-hamada'){const b=SOUTHWEST_BENCHES[2];
      return shot({x:b.x+62,z:b.z-80},{x:b.x-46,z:b.z-215},.05,2.2);}
    // A corridor in the sand sea, looking along it: the only fast ground there is, and it runs
    // north-west to south-east because the ridges do. The bearing is the dune field's own.
    if(view==='southwest-erg'){const m=mark('meroshe-corridors');
      const a=SOUTHWEST_DUNES.bearing+Math.PI/2, dx=Math.cos(a), dz=Math.sin(a);
      return shot({x:m.x-dx*70,z:m.z-dz*70},{x:m.x+dx*260,z:m.z+dz*260},.04,1.8);}
    // From the crest of a ridge, across the grain: a dozen more of them and no horizon at all.
    if(view==='southwest-erg-crest'){const m=mark('meroshe-sand-sea');
      // South-west across the grain, not north-east: the first try looked out of the sand sea
      // altogether and photographed the hamada's thorn trees on the horizon.
      // Two hundred metres across the grain and no more: the crest under the camera, the corridor
      // below it and the next crest beyond. At three hundred and twenty it looked clean out of the
      // sand sea, over Hama, and photographed the ocean.
      const c=Math.cos(SOUTHWEST_DUNES.bearing), s=Math.sin(SOUTHWEST_DUNES.bearing);
      return shot({x:m.x,z:m.z},{x:m.x+c*200,z:m.z+s*200},.03,2.6);}
    // The Malhat from its own rim: three hundred paces of white floor, flat to the centimetre.
    if(view==='southwest-malhat'){
      // On the rim and no further: at two hundred and fifty metres through the coast's own haze the
      // crust washed out and the first photograph was of the sea beyond it.
      return shot({x:SOUTHWEST_SALT.x+SOUTHWEST_SALT.radiusX+22,z:SOUTHWEST_SALT.z+12},{x:SOUTHWEST_SALT.x-SOUTHWEST_SALT.radiusX*.6,z:SOUTHWEST_SALT.z},.03,2.1);}
    // The fan heads, looking down the skirt: cobbles under the camera, dust four hundred paces off.
    if(view==='southwest-fans'){
      return shot({x:-3560,z:2430},{x:-3690,z:2390},.14,3);}
    // The western shore: a desert running out at an open ocean, with the weather of half a world on it.
    if(view==='southwest-dry-shore'){const m=mark('meroshe-dry-shore');
      // Straight out to sea, low, and close enough that the fan skirt's own swell is behind the
      // camera rather than in front of it. Two tries stood fifty and a hundred metres inland and
      // photographed the swell; the shore is thirty-five metres from here.
      return shot({x:m.x-32,z:m.z+8},{x:m.x-170,z:m.z+8},.02,2.2);}
    // The reg under the fog: dark pavement, lichen in the lee of every pebble, and the only thorn
    // in the Meroshe standing close enough together to walk round.
    if(view==='southwest-reg'){
      return shot({x:-2715,z:2810},{x:-2910,z:2845},.12,2.5);}
    // ----- Cape Heth, the Dinelv Highlands and Hama. Every one is worked out from its own
    // landform's numbers - the spine's own axis, a hollow's own centre, a table's own reach, a gap's
    // own point, the ascent's own line, a bed's own points - so none can drift off its subject.
    // The point of the cape: the westernmost ground in Azhora, with water on three sides of it.
    // **Across the point from the north-east**, so the water is on both hands. The first try aimed
    // a hundred and twenty metres past the headland and the coast field's own beach filled three
    // quarters of the frame with the point itself somewhere in the middle of it.
    if(view==='southwest-heth-point'){const m=mark('heth-point');
      return shot({x:m.x+74,z:m.z-58},{x:m.x-30,z:m.z+34},.03,2.6);}
    // The weather face, looking out: bare bedding, salt crust, and the open western ocean.
    if(view==='southwest-heth-weather'){const m=mark('heth-weather-face');
      return shot({x:m.x+38,z:m.z+18},{x:m.x-160,z:m.z-30},.02,2.0);}
    // A drainage hollow on the lee flank: the only soil on the cape, from the open rock beside it.
    if(view==='southwest-heth-hollow'){const h=SOUTHWEST_HOLLOWS[2];
      return shot({x:h.x+h.radius+34,z:h.z+22},{x:h.x,z:h.z},.03,1.9);}
    // The escarpment from below, on the plateau's own foot: eighty metres of banded rock going up.
    if(view==='southwest-dinelv-scarp'){const m=mark('dinelv-escarpment');
      return shot({x:m.x-24,z:m.z+120},{x:m.x+150,z:m.z-40},.02,4);}
    // The tables, from the gap below them: flat tops, cliff sides, blocks at the foot.
    if(view==='southwest-dinelv-tables'){const t=SOUTHWEST_TABLES[0],m=mark('dinelv-massifs');
      return shot({x:m.x,z:m.z},{x:t.x,z:t.z},.05,3);}
    // Along the grain of the plateau: a ridge crest under the camera and the next swale beyond it.
    if(view==='southwest-dinelv-ridges'){const m=mark('dinelv-ridges'),g=SOUTHWEST_GAPS[3];
      return shot({x:m.x,z:m.z},{x:g.x,z:g.z},.04,3.4);}
    // The one way up, looking up it: the ascent's own line, from its foot to its head.
    if(view==='southwest-dinelv-pass'){const l=SOUTHWEST_ASCENT.line,a=l[1],b2=l[l.length-1];
      return shot({x:a.x,z:a.z},{x:b2.x,z:b2.z},.05,2.6);}
    // **The line**, from the dry side looking into the green: the picture of the whole job.
    // The first try looked three hundred metres past the line and photographed the open ocean with a
    // strip of grass in the corner: measured, the shore is only eighty metres beyond the line here.
    if(view==='southwest-hama-line'){const m=mark('hama-green-line');
      return shot({x:m.x+110,z:m.z-34},{x:m.x-55,z:m.z+22},.03,2.0);}
    // The seaward grass with the ocean behind it: the only green shore in the southwest.
    // Aimed at the corner itself rather than past it: the first try focused a hundred metres out to sea.
    if(view==='southwest-hama-grass'){const m=mark('hama-corner');
      return shot({x:m.x+95,z:m.z-58},{x:m.x,z:m.z},.03,2.2);}
    // A winter bed: a metre and a half of soft-banked cut with the greenest grass in the block in it.
    // Up-bed, where the cut is at its full metre and a half: the last point of every bed is where the
    // shore release has taken the cut back out again, so a view from there has no bed in it.
    if(view==='southwest-hama-bed'){const bed=SOUTHWEST_HAMA_BEDS[1],a=bed.line[0],c=bed.line[2];
      return shot({x:a.x,z:a.z},{x:c.x,z:c.z},.05,1.4);}
    // ----- Marosh and Trogo -----
    // **The wall, from the top of it looking west into the desert.** The crest's own line and the dry
    // side's landmark, so the camera stands on the ridge and looks down its own western fall.
    if(view==='southwest-marosh-crest'){const l=SOUTHWEST_MAROSH_RIDGE.line,a=l[6],m=mark('marosh-dry-side');
      return shot({x:a.x,z:a.z},{x:m.x-120,z:m.z+40},-.02,3.2);}
    // The water gap from the terrace below it, looking up through the notch: the crest stands ten metres
    // over the gap on either hand and the Nahr runs out of the bottom of it.
    if(view==='southwest-marosh-gap'){const g=SOUTHWEST_WATER_GAP;
      return shot({x:g.x+96,z:g.z+26},{x:g.x,z:g.z},.04,2.2);}
    // The terrace with the Iberos beyond it: ordinary Mediterranean country, which nothing else in
    // thirteen countries is. Aimed at the shore's own landmark from up the slope.
    if(view==='southwest-marosh-terrace'){const m=mark('marosh-shore');
      return shot({x:m.x-125,z:m.z+34},{x:m.x,z:m.z},.02,1.9);}
    // **Inside the thicket**, which is the picture the whole job is for: a hundred and twenty paces of
    // sight and a canopy over it. Standing in the trogo-forest landmark's own hex and looking at nothing
    // in particular, because there is nothing in particular to look at and that is the point.
    // **Twenty-two metres and no more.** The first round looked a hundred and six and came back a black
    // wall: the review camera backs off from its target until something stops it, and in a closed canopy
    // the thing that stops it is a crown. At .0144 a hundred metres is nine tenths haze anyway.
    if(view==='southwest-trogo-canopy'){const m=mark('trogo-forest');
      return shot({x:m.x+3,z:m.z+22},{x:m.x,z:m.z},.02,1.6);}
    // **A way through**, along the middle gully: a corridor with a wall of fern down both sides. Looked
    // along its own line from a fifth of the way up it, so the camera is in the cut and not above it.
    if(view==='southwest-trogo-way'){const l=SOUTHWEST_GULLIES[1].line,a=l[3],c=l[1];
      return shot({x:a.x,z:a.z},{x:c.x,z:c.z},.03,1.6);}
    // The forest wall from the desert side: the thing job 2's own Forest Wall landmark promised a job in
    // advance, and the steepest climate step on the atlas drawn as a picture.
    // **Stood in the desert and not in the forest.** The first round put the camera inside Trogo and the
    // harness could only back it three metres off its own target before a trunk stopped it; from the
    // Meroshe's own floor there is nothing between the camera and the wall for two hundred metres.
    // **Both the camera and the thing it looks at stand in the desert**, which took three tries. The
    // review camera backs off from its target until a collider stops it, so a target inside the forest
    // puts the camera against the first trunk west of it; the wall is the background of this frame
    // rather than its subject, a hundred and thirty metres beyond a point of open Meroshe.
    if(view==='southwest-trogo-wall'){const c=SOUTHWEST_TROGO_CREST.line[3];
      return shot({x:c.x-262,z:c.z+6},{x:c.x-142,z:c.z+6},-.07,34);}
    // A dry corridor on the crest: light, grass and a sky, in the only country that has none of those.
    if(view==='southwest-trogo-clearing'){const o=SOUTHWEST_CLEARINGS[1];
      return shot({x:o.x+o.radius+16,z:o.z+12},{x:o.x-14,z:o.z},.03,1.8);}
    // Where the forest stops, from the coastal grass looking into it: a wall of canopy standing nearly
    // forty metres over salt-pruned tussock, which is what the atlas puts on the exposed shore.
    if(view==='southwest-trogo-edge'){const m=mark('trogo-forest-edge');
      return shot({x:m.x+34,z:m.z+74},{x:m.x-10,z:m.z-56},.10,2.6);}
    // The estuary: prop roots down to the tideline and the southern ocean behind them.
    if(view==='southwest-trogo-estuary'){const m=mark('trogo-estuary');
      return shot({x:m.x-62,z:m.z-46},{x:m.x+30,z:m.z+34},.02,1.8);}
  }
  // Selemis. Worked out from the island's own numbers - the harbour the atlas's hexes make, the two
  // heads at the ends of its strand, the hills and the winter beds - so a view cannot drift off the
  // thing it shows when a landform moves.
  if(view.startsWith('selemis-')){
    const h=SELEMIS_HARBOUR,across=h.across[0];
    // The island from the tip of the Ascarth Peninsula: the cliff top of the peninsula's last hex,
    // looking down the harbour's own axis at the strand, the two heads and the hills behind them.
    if(view==='selemis-from-the-tip')
      return shot({x:across.x+h.axis.x*34,z:across.z+h.axis.z*34},{x:h.strand.x,z:h.strand.z},.1,2);
    // The other way: from the back of the strand across the bay, with the peninsula's cliffs
    // standing on the far side of the water and a head on either hand.
    if(view==='selemis-strand')
      return shot({x:h.strand.x+h.axis.x*16,z:h.strand.z+h.axis.z*16},{x:h.water.x,z:h.water.z},.035,7,true,{x:h.strand.x,z:h.strand.z});
    // The hollow, from high over the high hill: the slope the lore's city climbs, the strand at the
    // bottom of it and the channel beyond. High on purpose - the camera backs off from what it looks
    // at until something stops it, and at a lower angle the thing that stopped it was a pine.
    if(view==='selemis-hollow'){const hill=SELEMIS_HILLS[1];
      return shot({x:hill.x,z:hill.z},{x:h.strand.x,z:h.strand.z},.55,1);}
    // Headland to headland: from over the east head across the bay to the west head, and the
    // channel and the peninsula behind it. It looks at the west head's tip and not at its crown:
    // the camera backs off from what it looks at until something stops it, the crown has stone
    // standing out of it, and the first try at this view was a picture of one of them.
    if(view==='selemis-heads'){const east=SELEMIS_HEADS[1],west=SELEMIS_HEADS[0];
      return shot({x:east.x,z:east.z},{x:west.tip.x,z:west.tip.z},.09,3);}
    // The Nocveth, from the island's own cliff top on its southern shore, straight across to the
    // foot of the peninsula's cliffs.
    if(view==='selemis-channel'){const v=SELEMIS_CHANNEL_VIEW;
      return shot({x:v.x,z:v.z+6},{x:v.x-2,z:v.z-77},.08,4);}
    // The ocean face, from out over the water: thirteen metres of pale stone and the high hill
    // standing behind the top of it.
    if(view==='selemis-south-cliffs'){const c=SELEMIS_SOUTH_CLIFFS;
      return shot({x:c.x-58,z:c.z+52},{x:c.x,z:c.z},.05,-5);}
    // A winter bed, looked down from its head in the saddle to the strand it runs out on.
    if(view==='selemis-winter-bed'){const line=SELEMIS_BEDS[0].line,a=line[0],b=line[line.length-1];
      return shot({x:a.x,z:a.z},{x:b.x,z:b.z},.17,1);}
  }
  // Telemonia, stage 1. Worked out from the country's own numbers - the rock, its wall and gate, the
  // passes' cols, the terrace belt, the Rothkar and the Belketh - so a view cannot drift off the thing
  // it shows when a landform moves.
  if(view.startsWith('telemonia-')){
    const rock=TELEMONIA_KETHORN,gate=TELEMONIA_WALL.gate.centre,pass=id=>TELEMONIA_PASSES.find(p=>p.id===id);
    // **The country in one picture**: from high over the north-eastern rim, across the Galmeth to the
    // rock in the middle of it, the terraces round the plain and the western rim with the Rothkar beyond.
    if(view==='telemonia-galmeth')
      return shot({x:rock.x+150,z:rock.z-150},{x:rock.x,z:rock.z},.32,8);
    // The wall and the gate, from the spur below them: the only wall in the country, across the one
    // side of the rock that is not cliff.
    if(view==='telemonia-kethorn-gate'){const below=telemoniaRockPoint(78,0);
      return shot({x:below.x,z:below.z},{x:gate.x,z:gate.z},.1,5,true);}
    // The rock's cliffs from the plain north-east of it: twenty metres of stone on three sides.
    if(view==='telemonia-kethorn-cliffs'){const face=telemoniaRockPoint(-54,0);
      return shot({x:face.x+58,z:face.z-50},{x:face.x,z:face.z},.06,11);}
    // The terraces: from the plain up into the belt under the Rothkar, the walls in courses and a stair.
    if(view==='telemonia-terraces'){const t=TELEMONIA_TERRACES,dx=TELEMONIA_PLAIN.x-t.x,dz=TELEMONIA_PLAIN.z-t.z,n=Math.hypot(dx,dz);
      return shot({x:t.x+dx/n*34,z:t.z+dz/n*34},{x:t.x,z:t.z},.14,5);}
    // The Tarnel from the Oves Desert's side: the gorge up through the rim to its col.
    if(view==='telemonia-tarnel'){const p=pass('telemonia-tarnel'),mouth=p.points[0],col=telemoniaPassCol(p);
      return shot({x:mouth.x,z:mouth.z-26},{x:col.x,z:col.z},.12,6,true);}
    // The east pass from Gala: the gorge the Galmeth drains through, and the scarp either side of it.
    if(view==='telemonia-east-pass'){const p=pass('telemonia-east-pass'),mouth=p.points[0],col=telemoniaPassCol(p);
      return shot({x:mouth.x+34,z:mouth.z-10},{x:col.x,z:col.z},.1,6,true);}
    // The Rothkar from the western edge of the plain: the highest rock of the rim, stood over everything.
    if(view==='telemonia-rothkar'){const r=TELEMONIA_ROTHKAR;
      return shot({x:r.x+150,z:r.z-70},{x:r.x,z:r.z},.1,18);}
    // The Belketh from across the Treloss in Gala: the one wood, on the south-eastern corner of the rim.
    if(view==='telemonia-belketh'){const w=TELEMONIA_BELKETH;
      return shot({x:w.x+95,z:w.z+30},{x:w.x,z:w.z},.12,8);}
    // The rim from outside: the cliff bands of the northern rim from the Oves Desert.
    if(view==='telemonia-rim'){return shot({x:-2262,z:972},{x:-2236,z:1070},.12,14);}
    // The Rothkar way from the plain: up the western terraces, across the inner cliff on its shelf and into
    // its walled landing at the foot of the Rothkar.
    // Stage 2. **The review camera backs off from what it looks at until something stops it**, so every view looks
    // at a point in the open - never the middle of a hall or a hut, which put the camera inside its walls.
    // Kethorn from the plain north-east of the rock: aimed at the air over the cliff's foot, at the height of
    // the top, so the camera backs out over the plain with nothing in its way and the town shows over the lip.
    if(view==='telemonia-town'){const air=telemoniaRockPoint(-62,-6);
      return shot({x:air.x+70,z:air.z-62},air,.2,17);}
    // The street, from the hall at its far end down to the gate and its towers.
    if(view==='telemonia-street'){const a=telemoniaRockPoint(-30,0),b=telemoniaRockPoint(30,0);
      return shot(a,b,.12,2);}
    // Inside the gate, up the street toward the hall at the end of it: "whoever is nearest the gate is the gate".
    if(view==='telemonia-town-gate'){const a=telemoniaRockPoint(31,0),b=telemoniaRockPoint(-16,0);
      return shot(a,b,.05,2.2);}
    // A hall of the bands, from the street, at its door: looked at from between two granaries.
    if(view==='telemonia-band-hall'){const door=TelemoniaTown.TELEMONIA_TOWN_SITES.hallDoors.find(s=>s.building==='kethorn-band-hall-1')??telemoniaRockPoint(-22,15),a=telemoniaRockPoint(-24,-3);
      return shot(a,door,.08,2.2);}
    // The fields from the rim: the barley and the pulses in their blocks round the rock, the vine on the terraces.
    if(view==='telemonia-fields')
      return shot({x:-1960,z:1108},{x:-2070,z:1262},.3,2);
    // A row of the field people's huts at the foot of the terraces, from the field in front of their doors.
    if(view==='telemonia-huts'){const door=TelemoniaTown.TELEMONIA_TOWN_SITES.hutDoors.find(s=>s.hamlet==='telemonia-east-huts'&&/hut-2/.test(s.id))??{x:-1960,z:1251},dx=TELEMONIA_PLAIN.x-door.x,dz=TELEMONIA_PLAIN.z-door.z,n=Math.hypot(dx,dz);
      return shot({x:door.x+dx/n*22+dz/n*6,z:door.z+dz/n*22-dx/n*6},door,.12,1.4);}
    if(view==='telemonia-way'){const w=TELEMONIA_WAY,p=w.points[6],q=w.points[7];
      return shot({x:p.x+62,z:p.z+28},{x:(p.x+q.x)/2,z:(p.z+q.z)/2},.16,9);}
  }
  if(view==='west-vastos'){
    // The open range: a watering pan with the plain going on behind it.
    const pan=VASTOS_PANS[2];
    return shot({x:pan.x+10,z:pan.z-58},pan,.05,.6);
  }
  if(view==='west-vastos-braid'){
    // High enough above the bank to see all three channels and the bars between them.
    const {sample,spot}=beside(VASTOS_RIVER,(VASTOS_BRAID.from+VASTOS_BRAID.to)/2,46,-1);
    return shot(spot,sample,.34,.2);
  }
  if(view==='west-vastos-sinter'){
    // From the turf, across the line where the grass stops, to a vent breathing
    // on the far side of the crust. Aimed above the ground, or the crust fills
    // the frame and there is no horizon to see the line against.
    const vent=VASTOS_SINTER.vents[1];
    return shot({x:VASTOS_SINTER.x+34,z:VASTOS_SINTER.z+16},vent,.05,2.2);
  }
  if(view==='west-vastos-basin'){
    const basin=VASTOS_BASINS[0];
    return shot({x:basin.x+8,z:basin.z-basin.radius-34},basin,.12,.4);
  }
  if(view==='west-meneth'){
    // Down a valley floor, across the next two ridges. The floor is hay meadow,
    // so the camera is the one band of this region with nothing standing on it.
    const x=-1850,floor=menethTroughZ(1,x);
    return shot({x,z:floor+16},{x,z:floor-MENETH_RIDGES.wavelength*1.6},.09,6);
  }
  if(view==='west-meneth-beck'){
    const {sample,spot}=beside(MENETH_BECKS[1],.45,20);
    return shot(spot,sample,.20,.3);
  }
  if(view==='west-carica'){
    // From the Nesdor bank, across the water into the corridor's old growth. Far
    // enough back that the water is a band and not a floor, and aimed high enough
    // up the far bank to get the canopy in rather than a wall of trunks.
    const {sample,spot}=beside(CARICA,.62,46,-1);
    return shot(spot,sample,.10,7);
  }
  if(view==='west-carica-upper'){
    const {sample,spot}=beside(CARICA,.14,22);
    return shot(spot,sample,.22,.3);
  }
  if(view==='west-nesdor'){
    const {sample,spot}=beside(ELA_SOUTH_REACH,.72,54,-1);
    return shot(spot,sample,.20,.3);
  }
  if(view==='west-nesdor-flats'){
    // Away from the army's rope line, which crosses this ground: an Ambroni line in a country the Empire does not hold.
    return shot({x:-1560,z:760},{x:-1700,z:790},.04,4);
  }
  if(view==='west-lizeem'){
    const {sample,spot}=beside(LIZEEM,.42,40);
    return shot(spot,sample,.08,1.5);
  }
  // Eer, the first of the six south-western countries. Prefixed `south-` on the
  // brief's naming, and worked out the same way: from the country's own numbers.
  if(view==='south-eer'){
    // The line the whole country is: standing on the black loam of the humid half,
    // looking south-east down the fall, across the change, to the dry grass and the
    // standing olives beyond it. Aimed above the ground so the horizon is in frame,
    // because the thing to see here is the colour of the far half.
    //
    // The camera stands between the two channels and clear of both — the first take
    // was nineteen metres off the north one and had a gallery willow filling a third
    // of the lens. Nearest water from here is forty-five metres.
    //
    // It looks from nine metres up rather than from head height, and that is the
    // second correction rather than a taste: `cameraPullIn` drags a review camera
    // forward to whatever stands on its line, and on a plain scattered with olives
    // and cushion scrub something always does — the second take was hauled a hundred
    // and twenty metres into the dry half and lost the very line it was taking. A
    // focus above `heightAt + 7` is a focus nothing on the ground can clamp against,
    // and the whole of both halves is in the frame because of it.
    //
    // The distance is fog rather than framing: `FogExp2` at Eer's own .0049 leaves
    // about half the light at 184 m and a fifth at 250, so a longer look across this
    // plain would show haze and not a country.
    return shot({x:-1170,z:1080},{x:-1030,z:1200},.02,9);
  }
  // South Suval (src/content/regions/south-suval/south-suval-world.js): Imlamdris from the water it faces, the water from
  // the top of the city - "the lake is visible from most of the upper city" - the temple's open
  // face, and the southern cliffs from the sea. Placed in the city's own frame, so they follow it.
  if(view==='south-suval-city')return shot(imlamdrisPoint(-6,-64),imlamdrisPoint(0,40),.08,7);
  if(view==='south-suval-lake')return shot({x:-92,z:1302},imlamdrisPoint(0,10),.05,9);
  if(view==='south-suval-temple')return shot(imlamdrisPoint(0,-17),imlamdrisPoint(0,21),.02,4.5);
  if(view==='south-suval-cliffs')return shot({x:-150,z:1452},{x:-150,z:1362},.02,8);
  if(view==='south-eer-coast'){
    // The low bays from the grass behind one, out over the water. No cliff and no
    // beach to speak of: the point of the shot is that the grass gives out and the
    // sea is there. The dolphins' ground is out past the look.
    //
    // **Aimed at the waterline, not at the water.** Two takes aimed out to sea and
    // both lost it: a focus in the sea sits below sea level, which drags the whole
    // sight line down until it grazes the last few metres of shore and the sea is
    // behind the grass. Aiming at the last standable metre instead keeps the line
    // descending past it, so everything beyond — the bay, the far headlands and the
    // dolphins' water — falls below it and is in the frame.
    //
    // And looking from above the scrub rather than through it. `cameraPullIn` clamps
    // to whatever stands *nearest the focus*, so on a shore with cushion bushes right
    // down to the sand it does not nudge the camera, it hauls it to the waterline: one
    // take of this view came out as nothing but sea and sand. A focus above
    // `heightAt + 7` cannot be clamped against at all, and from sixteen metres the
    // shape of the bay is in the frame with the grass and the scrub in front of it,
    // which is what the lore means by "low headlands and small sheltered bays".
    return shot({x:-990,z:1176},{x:-900,z:1176},.05,11);
  }
  if(view==='south-eer-braids'){
    // The north channel where the gradient dies: three threads round bars of sand,
    // from far enough back and high enough up to see all three at once, which is the
    // same shot the Vastos braid takes and for the same reason.
    //
    // It differs from the Vastos one in the look height, and that is not taste: the
    // Vastos braid has nothing growing anywhere near it, and this one has a gallery
    // on both banks, so `cameraPullIn` clamped the camera to the first tamarisk and
    // took the view from twenty-five metres out with a crown across a third of it.
    // A focus ten metres up is above anything on this plain and cannot be clamped.
    const braid=WEST_BRAIDS.find(item=>item.id==='eer-north');
    const {sample,spot}=beside(EER_CHANNELS[0],(braid.from+braid.to)/2,58,-1);
    return shot(spot,sample,.22,10);
  }
  // Isareos, the second of the six and the first on the far bank of the Lizeem.
  if(view==='south-isareos'){
    // Across two valleys and the shoulder between them, which is the whole of what
    // this country is: the same modest rise over and over with thorn down in every
    // fold of it and grass to the top of all of them. Looked at from nine metres up
    // for the reason every view out here is — `cameraPullIn` clamps to whatever
    // stands nearest the focus, and a hollow full of blackthorn is exactly that.
    return shot({x:-2560,z:-120},{x:-2610,z:60},.03,9);
  }
  if(view==='south-isareos-river'){
    // The border river from the Isareos bank, with the gallery on it and the hills
    // behind. **Which bank that is, is measured and not assumed**: this course runs the
    // Nethereum line for the whole of its length, so one side of it is a country that
    // is not built and has nothing planted on it, and the first take stood there — a
    // bare slope with the water filling the bottom of the frame and no gallery at all.
    //
    // Taken below the ford rather than on it, because that is where the gallery is
    // thickest and where the river is a river, and from nine metres up for the reason
    // every view out here is: `cameraPullIn` clamps to whatever stands nearest the
    // focus, and a gallery is exactly that.
    // **Just outside the gallery, looking over it**, and that distance is measured
    // rather than chosen: the gallery is planted to `sample.half + 8`, so nothing in
    // it stands more than about fifteen metres off the water, and a camera at
    // twenty-four is behind the last tree with the whole ribbon in front of it. At
    // thirty-four it was *inside* the band a beck's own gallery makes where it comes
    // in, with a willow across half the lens; scoring the bank for clear ground
    // instead only moved it to a stretch that had no gallery to show.
    //
    // Ten metres up for the usual reason, and here for a second one: the subject is
    // a ribbon of trees, and a ribbon reads from above its own height and not from
    // under it.
    // Sixty per cent along, which is between two beck mouths and not on one. The three
    // becks come in at about a fifth, a half and seven tenths of the way down, each
    // trailing a gallery of its own across the bank, and forty-six per cent — chosen
    // for no better reason than being the middle — put the camera inside the middle
    // beck's, ten metres from where it joins.
    const bank=[1,-1].map(side=>beside(ISAREOS_RIVER,.60,24,side))
      .find(({spot})=>world.regionAt(spot.x,spot.z)?.name==='Isareos')
      ??beside(ISAREOS_RIVER,.60,24,-1);
    return shot(bank.spot,bank.sample,.12,10);
  }
  // Nethereum, the third of the six, and the one the atlas took a whole country away from.
  if(view==='south-nethereum'){
    // The dish, across its short axis, which is the only axis it fits on. Standing on the
    // northern shoulder and looking south, the ground falls away over a hundred and twenty
    // metres and does not stop; that fall is the whole of what this country is, and a lake
    // is what used to be at the bottom of it.
    //
    // **Across, and not along.** The long axis is six hundred metres and Nethereum's own
    // fog is .0071 - a shade thicker than the default, which is the lore's "muffled" light
    // and is deliberate - so at two hundred metres there is about a tenth of the light left
    // and the far rim is weather. The short axis is a hundred and twenty and reads.
    //
    // Nine metres up for the reason every landscape view out here is: `cameraPullIn` clamps
    // the camera to whatever stands nearest the focus, and a focus above `heightAt + 7`
    // cannot be clamped against at all. Worked out from the hollow's own numbers rather than
    // typed in, so it follows the dish if the dish ever moves.
    //
    // **And from well above it, which is the third correction and the one that made it a
    // picture.** Taken at .06 of pitch from nine metres up, a fall of seven and a half metres
    // over a hundred and twenty-five is four degrees of sight line and reads as flat green
    // carpet: the dish did not exist in the frame at all. A dish this shallow is only a dish
    // from above it, so the camera goes up to about thirty-five metres - `shot` puts it at
    // `distance * sin(pitch)` over the focus - and looks down at seventeen degrees.
    const H=NETHEREUM_HOLLOW;
    return shot({x:H.x,z:H.z-H.rz*.80},{x:H.x,z:H.z+H.rz*.15},.29,7);
  }
  if(view==='south-nethereum-hollow'){
    // Down on the floor, at a wet thread: where a hill-stream gives its channel up and what
    // runs on across the meadow is a line of rush and sedge in the grass. The subject is
    // knee-high, so the camera is low and near - the opposite of the view above, and the
    // reason there are two of them.
    //
    // **Out on the floor looking back up the thread**, and both halves of that are
    // corrections. The first take stood sixteen metres behind the stream's last sample and
    // photographed the inside of an alder: the gallery follows the water, so the ground
    // behind a stream's mouth is the one place in this country with trees on it. And the
    // thread itself is sown *forward* from there, out across the meadow, so looking back
    // along it puts the rush in the frame with the gallery and the rim behind it.
    const end=NETHEREUM_STREAMS[0].samples.at(-1);
    const to=Math.atan2(NETHEREUM_HOLLOW.x-end.x,NETHEREUM_HOLLOW.z-end.z);
    const along=(d)=>({x:end.x+Math.sin(to)*d,z:end.z+Math.cos(to)*d});
    return shot(along(112),along(34),.11,1.6);
  }
  if(view==='south-neth'){
    // The ford, from the Nethereum bank. **Which bank that is, is measured and not assumed**:
    // the Neth runs the Ovesos line for all of its length below the corner, and Ovesos is not
    // built, so one side of this river has nothing at all on it. Isareos's river view was
    // taken from exactly that empty side the first time it was taken.
    //
    // A fifth of the way along, which is inside the fordable third, and from twenty-two
    // metres out - just beyond the gallery, which is planted to `sample.half + 8` and so
    // stands about fifteen metres off the water.
    const bank=[1,-1].map(side=>beside(NETH,.20,22,side))
      .find(({spot})=>world.regionAt(spot.x,spot.z)?.name==='Nethereum')
      ??beside(NETH,.20,22,-1);
    return shot(bank.spot,bank.sample,.13,6);
  }
  if(view==='south-harrier'){
    // The one animal in this country that is never on the ground. The creature sweep below
    // works the front quarter at head height and would photograph nine metres of empty
    // meadow, so this one is worked out from the bird: settle it to a point of its own turn
    // where it is side on - which is where the wing V shows - stand well off, and aim at
    // where it then is. `look.y` is measured up from the ground under the subject, so for a
    // bird it is the whole of its height.
    let bird=westLife.snapshot().creatures.find(a=>a.species==='harrier');
    if(!bird)return null;
    for(let step=0;step<200;step++){
      westLife.update(1/30,{x:bird.x,z:bird.z},true);
      bird=westLife.snapshot().creatures.find(a=>a.id===bird.id);
      if(Math.abs(Math.sin(bird.yaw))>.96)break;
    }
    const off=bird.yaw+Math.PI/2;
    const from={x:bird.x+Math.sin(off)*30,z:bird.z+Math.cos(off)*30};
    return shot(from,bird,-.08,bird.y-world.heightAt(bird.x,bird.z),false,
      {x:bird.x+Math.sin(off)*34,z:bird.z+Math.cos(off)*34});
  }
  if(view==='southwest-tortoise-shut'){
    // **The one animal in the west a traveler can walk up to, photographed having been walked up to.**
    // Its companion view `southwest-tortoise` shows it open, which is how it stands when nobody is near;
    // this one runs its own band with somebody three metres off until it has shut, and then takes the
    // picture from where that somebody is standing. What the frame should hold is a patterned stone.
    let t=westLife.snapshot().creatures.find(a=>a.species==='canyon-tortoise');
    if(!t)return null;
    const at={x:t.x+2.3,z:t.z+1.7};
    for(let step=0;step<240;step++){
      westLife.update(1/30,at,true);
      t=westLife.snapshot().creatures.find(a=>a.id===t.id);
      if(t.action==='shut'&&step>30)break;
    }
    return shot(at,t,-.22,.34);
  }
  const creature={'west-longhorn':'longhorn','west-hare':'upland-hare','west-sheep':'hill-sheep',
    'west-fox':'river-fox','west-otter':'otter','west-wader':'wading-bird',
    'south-egret':'egret','south-stilt':'stilt','south-duck':'duck','south-boar':'boar',
    'south-gull':'gull','south-dolphin':'dolphin',
    'south-reddeer':'red-deer','south-vulture':'turkey-vulture',
    'south-nethrani':'nethrani-cattle',
    // The two animals the southwest's follow-up built: the ghubr on the Ganesh's northern pockets
    // and the canyon tortoise in the Dinelv Highlands' north gap basin, open, with nobody near it.
    'southwest-ghubr':'ghubr','southwest-tortoise':'canyon-tortoise'}[view];
  if(creature){
    let animal=westLife.snapshot().creatures.find(a=>a.species===creature);
    if(!animal)return null;
    /**
     * **A frozen review settles its subject before it takes the shot.** A dolphin is
     * under the water for most of its cycle, and photographed at whatever instant the
     * jump happened to land on it was a dark speck under the surface. So the pod is
     * run on until the one being looked at is up — which is the only moment anybody
     * has ever seen a dolphin in — and the camera is worked out from where it then is.
     * Nothing flees: `tickSea` does not look at the traveler at all.
     */
    if(creature==='dolphin')for(let step=0;step<300&&animal.y<SEA_LEVEL+.34;step++){
      westLife.update(1/30,{x:animal.x,z:animal.z},true);
      animal=westLife.snapshot().creatures.find(a=>a.id===animal.id);
    }
    const close=creature==='longhorn'||creature==='nethrani-cattle'?6:creature==='red-deer'?7:creature==='boar'?5:creature==='hill-sheep'?4.5:
      creature==='wading-bird'||creature==='egret'?4.5:creature==='dolphin'?9:
      // A bird a foot and a half tall and a tortoise half that need the camera in close or they are a speck.
      creature==='ghubr'||creature==='canyon-tortoise'?2.4:3.2;
    /**
     * **Round to the front quarter of it, and to the side with room.** Sweeping the
     * circle from due north and taking the first standable bearing photographed half
     * these animals from behind, and an egret from the tail is a white lump when the
     * bill and the neck are the whole bird. Dead ahead is no better: nose-on, a boar
     * has no length and no ridge. So the sweep runs over the front quarter on both
     * sides, keeps the bearings there is ground to stand on, and of those takes the
     * one with least between the camera and the animal — the first boar was shot
     * through a gallery trunk that filled a quarter of the frame.
     */
    let from=null;
    if(creature!=='dolphin'){
      const eye={x:animal.x,z:animal.z,y:animal.y+.4};
      let best=Infinity;
      for(let i=0;i<12;i++){
        const a=animal.yaw+(i%2?-1:1)*(.85+Math.floor(i/2)*.26);
        const spot={x:animal.x+Math.sin(a)*close,z:animal.z+Math.cos(a)*close};
        if(!canStand(spot.x,spot.z,world,.4))continue;
        const crowd=cameraCrowding(eye,close,a);
        if(crowd<best){best=crowd;from=spot;}
        if(!crowd)break;
      }
    }
    // A dolphin has no side with ground on it at all. The camera goes out over the
    // water, which is the only place its own shape can be looked at; `south-eer-coast`
    // is the view of one from where a traveler can actually be.
    if(creature==='dolphin')from={x:animal.x+Math.sin(animal.yaw+1.15)*close,z:animal.z+Math.cos(animal.yaw+1.15)*close};
    from=from??{x:animal.x+Math.sin(animal.yaw+.85)*close,z:animal.z+Math.cos(animal.yaw+.85)*close};
    const height=creature==='longhorn'?1.1:creature==='nethrani-cattle'?.85:creature==='red-deer'?1.25:creature==='wading-bird'||creature==='egret'?.9:
      creature==='boar'?.7:creature==='stilt'?.45:creature==='dolphin'?.5:.35;
    /**
     * `look.y` is measured up from the ground under the subject, and for a dolphin
     * the ground is five and a half metres of seabed: the first take aimed the camera
     * at the bottom of the sea and photographed an empty bay. `groundY` is what the
     * animal is actually standing — or floating, or swimming — on, so the offset
     * between the two lifts the aim to where the animal is and is nought for
     * everything that walks.
     */
    const lift=animal.groundY-world.heightAt(animal.x,animal.z);
    // The traveler goes well outside the flee distance of anything here (the widest is
    // the egret's twelve metres), so the bird in the frame is standing and not leaving.
    const back=Math.hypot(from.x-animal.x,from.z-animal.z)||1;
    const stand={x:animal.x+(from.x-animal.x)/back*22,z:animal.z+(from.z-animal.z)/back*22};
    return shot(from,animal,creature==='dolphin'?.22:.07,height+lift,false,
      creature==='dolphin'?{x:animal.x-90,z:animal.z}:stand);
  }
  return null;
}
