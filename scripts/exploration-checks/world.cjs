// Plain language:
//   Check farming, travel, residents and scenes in the campaign world.
// Technical role:
//   Run the selected native fixture in the isolated test window. Return true after handling a
//   check or false to continue dispatch.

const fs = require('node:fs');
const path = require('node:path');

async function checkWorld({app, win, dir, errors, warTest, foodWorldTest, hearthfallTest, waitReady, interceptionStore}) {
  if(warTest&&process.argv.includes('--stable-care-checks')){
    const results=[];
    for(const method of ['greeting','departure','rounds','contact']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/stable-care-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('STABLE_CARE '+method+' '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'stable-care-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,'stable-care-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'stable-care-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if((warTest||foodWorldTest)&&process.argv.includes('--livestock-checks')){
    const results=[];
    for(const method of ['prepare','grazing','collision','paused']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/livestock-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_LIVESTOCK '+method+' '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'livestock-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,'livestock-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'livestock-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if((warTest||foodWorldTest)&&process.argv.includes('--farm-clearance-checks')){
    const results=[];
    for(const method of ['prepare','whiteBridge','whiteApproach','upper','lower']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/farm-clearance-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_FARM_CLEARANCE '+method+' '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'farm-clearance-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,'farm-clearance-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'farm-clearance-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if((warTest||foodWorldTest)&&process.argv.includes('--lizeem-bridge-checks')){
    const results=[],prefix=foodWorldTest?'food-lizeem-bridges':'world-lizeem-bridges';
    for(const method of ['prepare','upper','lower','routes',...(process.argv.includes('--bridges-only')?[]:['openingWest','laterEast','retreat'])]){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/lizeem-crossings-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_BRIDGES '+method+' '+JSON.stringify({checks:result.checks?.length,routes:result.routes}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if((warTest||foodWorldTest)&&process.argv.includes('--marching-column-checks')){
    const results=[],prefix=(foodWorldTest?'food-world-marching':'world-war-marching')+(process.argv.includes('--convoy-only')?'-convoy':'');
    const methods=process.argv.includes('--convoy-only')?['prepare','convoy','laterEast','westApproach','westVictory','westResult','finish']:process.argv.includes('--roadside-only')?['prepare','alliedApproach','eastApproach','eastBattle','westApproach','westBattle','finish']:
      ['prepare','openingWest','openingEast','laterWest','laterEast','easternPlain','retreat','convoy',...(process.argv.includes('--columns-only')?[]:['alliedApproach','westApproach','westBattle','eastApproach','eastBattle']),'finish'];
    for(const method of methods){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/marching-columns-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_MARCHING '+method+' '+JSON.stringify({...result,checks:result.checks?.length}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if((warTest||foodWorldTest)&&process.argv.includes('--horse-jump-checks')){
    const results=[],prefix=foodWorldTest?'food-world-horse-jump':'horse-jump';
    for(const method of ['prepare','normalApex','normalLanding','developerApex','developerLanding','water']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/horse-jump-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_HORSE_JUMP '+method+' '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(foodWorldTest){
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/food-world-smoke.js').then(m=>m.checkFoodWorld(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
    fs.writeFileSync(path.join(dir,'food-world-map.png'),(await win.webContents.capturePage()).toPNG());
    for(const id of ['isareos','nethereum','caricas','ovesos','nesdor']){
      await win.webContents.executeJavaScript(`import('./src/dev/checks/food-world-smoke.js').then(m=>m.viewFoodRegion(window.__EXPLORATION__,'${id}'))`);
      fs.writeFileSync(path.join(dir,'food-world-'+id+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    result.demo=[await win.webContents.executeJavaScript(`import('./src/dev/checks/food-world-smoke.js').then(m=>m.startFoodDemo(window.__EXPLORATION__))`)];
    for(let index=1;index<=6;index++){
      result.demo.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/food-world-smoke.js').then(m=>m.foodDemoStage(window.__EXPLORATION__,${index}))`));
      fs.writeFileSync(path.join(dir,'food-demo-'+index+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    result.demoRestored=await win.webContents.executeJavaScript(`import('./src/dev/checks/food-world-smoke.js').then(m=>m.finishFoodDemo(window.__EXPLORATION__))`);
    result.battle=await win.webContents.executeJavaScript(`import('./src/dev/checks/food-world-smoke.js').then(m=>m.enterFoodBattle(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
    fs.writeFileSync(path.join(dir,'food-world-battle.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'food-world-checks.json'),JSON.stringify({...result,errors},null,2));
    console.log(JSON.stringify({...result,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--minora-river-checks')){
    const results=[];
    await win.webContents.executeJavaScript(`import('./src/dev/checks/minora-river-smoke.js').then(m=>m.prepare(window.__EXPLORATION__))`);
    const names=process.argv.includes('--river-exterior-only')?['waterfront','bridge','galley']:['waterfront','bridge','galley','lookout'];
    for(const name of names){
      results.push({name,...await win.webContents.executeJavaScript(`import('./src/dev/checks/minora-river-smoke.js').then(m=>m.${name}(window.__EXPLORATION__))`)});
      fs.writeFileSync(path.join(dir,`minora-river-${name}.png`),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'minora-river.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--river-connections-checks')){
    const results=[];
    await win.webContents.executeJavaScript(`import('./src/dev/checks/river-connections-smoke.js').then(m=>m.prepare(window.__EXPLORATION__))`);
    for(let i=0;i<7;i++){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/river-connections-smoke.js').then(m=>m.view(window.__EXPLORATION__,${i}))`);
      results.push(result);fs.writeFileSync(path.join(dir,`river-confluence-${i}.png`),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'river-connections.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--settlement-quality-checks')){
    const results=[],tag=process.argv.includes('--profile-before')?'before':'after';
    await win.webContents.executeJavaScript(`import('./src/dev/checks/settlement-quality-smoke.js').then(m=>m.prepare(window.__EXPLORATION__))`);
    for(const name of ['minora','caricas','nethereum','nethereumWide','nesdor','nesdorInn','nesdorWide','ovesos','ovesosWide','isareos']){
      const r=await win.webContents.executeJavaScript(`import('./src/dev/checks/settlement-quality-smoke.js').then(m=>m.view(window.__EXPLORATION__,'${name}')).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({name,...r});console.log('SETTLEMENT_PROFILE '+JSON.stringify({name,...r}));
      fs.writeFileSync(path.join(dir,`settlement-${tag}-${name}.png`),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,`settlement-${tag}.json`),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--frontier-terrain-checks')){
    const results=[],tag=process.argv.includes('--profile-before')?'before':'after';
    for(const name of ['laketown','camp','meneth','menethGround','vastos','vastosGround','lotharn','lotharnGround']){
      const r=await win.webContents.executeJavaScript(`import('./src/dev/checks/frontier-terrain-smoke.js').then(m=>m.view(window.__EXPLORATION__,'${name}')).catch(e=>{console.error(e.stack);throw e;})`);
      results.push(r);console.log('TERRAIN_PROFILE '+JSON.stringify(r));
      fs.writeFileSync(path.join(dir,`frontier-${tag}-${name}.png`),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,`frontier-${tag}.json`),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&(process.argv.includes('--caricas-polish-checks')||process.argv.includes('--countryside-polish-checks'))){
    const results=[],tag=process.argv.includes('--profile-before')?'before':'after';
    const rural=process.argv.includes('--countryside-polish-checks'),prefix=rural?'countryside':'caricas';
    for(const method of ['prepare',...(rural?['river','nethereum','nesdor','ovesos','isareos',...(tag==='after'?['navigation','riverAccess']:[])]:['approach','square','granary','overview',...(tag==='after'?['navigation']:[])])]){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/caricas-polish-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      if(result){results.push({method,...result});console.log('CARICAS_PROFILE '+JSON.stringify({method,...result}));}
      fs.writeFileSync(path.join(dir,`${prefix}-${tag}-${method}.png`),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,`${prefix}-${tag}.json`),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(hearthfallTest){
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/hearthfall-smoke.js').then(m=>m.checkHearthfall(window.__EXPLORATION__))`);
    fs.writeFileSync(path.join(dir,'hearthfall-feradom.png'),(await win.webContents.capturePage()).toPNG());
    const navigated=new Promise(resolve=>win.webContents.once('did-finish-load',resolve));
    await win.webContents.executeJavaScript(`window.__EXPLORATION__.pause();document.getElementById('return-start').click()`);await navigated;
    const menu=await win.webContents.executeJavaScript(`new Promise((resolve,reject)=>{const end=Date.now()+10000;const poll=()=>{const b=document.getElementById('new-exploration');if(b?.onclick)return resolve({visible:!document.getElementById('start-screen').hidden,exploreDisabled:document.getElementById('continue-exploration').disabled,warDisabled:document.querySelector('[data-continue-mode="war"]').disabled,hearthfallHidden:!document.querySelector('[data-start-mode="hearthfall"],[data-continue-mode="hearthfall"]')});if(Date.now()>end)return reject(Error('Main menu unavailable'));setTimeout(poll,50);};poll();})`);
    if(!menu.visible||!menu.exploreDisabled||!menu.warDisabled||!menu.hearthfallHidden)throw Error('Main menu save isolation failed');
    fs.writeFileSync(path.join(dir,'hearthfall-continue-menu.png'),(await win.webContents.capturePage()).toPNG());
    const hearthfallURL=new URL(win.webContents.getURL());hearthfallURL.searchParams.set('mode','hearthfall');hearthfallURL.searchParams.delete('menu');await win.loadURL(hearthfallURL.href);await waitReady();
    const restored=await win.webContents.executeJavaScript(`window.__EXPLORATION__.store.read().data`);
    if(JSON.stringify(restored)!==JSON.stringify(result.saved))throw Error('Hearthfall changed on reload');
    result.checks.push('Exit returns to three-choice menu without exposing Hearthfall','Direct test launch restores the isolated checkpoint in a fresh renderer');
    fs.writeFileSync(path.join(dir,'hearthfall-checks.json'),JSON.stringify({...result,errors},null,2));
    console.log(JSON.stringify({...result,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&(process.argv.includes('--taleth-story-checks')||process.argv.includes('--taleth-lookout-checks'))){
    const results=[];
    const methods=process.argv.includes('--taleth-lookout-checks')?['settled','river','politics','east','complete']:['battle','letter','summons','river','politics','east','complete'];
    for(const method of methods){
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/taleth-story-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`));
      fs.writeFileSync(path.join(dir,'taleth-story-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    const navigated=new Promise(resolve=>win.webContents.once('did-finish-load',resolve));
    await win.webContents.executeJavaScript(`document.getElementById('return-start').click()`);await navigated;
    await win.webContents.executeJavaScript(`new Promise((resolve,reject)=>{const end=Date.now()+10000;const poll=()=>{const b=document.querySelector('[data-continue-mode="war"]');if(b&&!b.disabled){b.click();resolve();}else if(Date.now()>end)reject(Error('Lookout Continue unavailable'));else setTimeout(poll,50);};poll();})`);
    await waitReady();results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/taleth-story-smoke.js').then(m=>m.continued(window.__EXPLORATION__))`));
    fs.writeFileSync(path.join(dir,'taleth-story-continued.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'taleth-story-checks.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({checks:[...new Set(results.flatMap(r=>r.checks))],errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--battle-review-checks')){
    const results=[],run=async method=>{const r=await win.webContents.executeJavaScript(`import('./src/dev/checks/battle-review-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);results.push(r);fs.writeFileSync(path.join(dir,'battle-review-'+method+'.png'),(await win.webContents.capturePage()).toPNG());};
    for(const method of ['stable','briefing','victory'])await run(method);
    for(const [width,height] of [[1024,600],[390,844],[844,390]]){win.setContentSize(width,height);await new Promise(r=>setTimeout(r,150));await run('layout');fs.writeFileSync(path.join(dir,`battle-review-${width}x${height}.png`),(await win.webContents.capturePage()).toPNG());}
    win.setContentSize(1280,720);await new Promise(r=>setTimeout(r,150));
    for(let i=0;i<6;i++){win.webContents.sendInputEvent({type:'keyDown',keyCode:'Tab'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'Tab'});await new Promise(r=>setTimeout(r,20));await run('layout');}
    await win.webContents.executeJavaScript(`document.getElementById('world-skirmish-continue').focus()`);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'Return'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'Return'});
    for(const method of ['continued','soldiers','mounted'])await run(method);
    fs.writeFileSync(path.join(dir,'battle-review.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({checks:results.at(-1).checks,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--allied-retreat-checks')){
    const results=[];
    for(const method of ['rout','evacuated','secure']){
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/allied-assault-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`));
      fs.writeFileSync(path.join(dir,'allied-retreat-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'allied-retreat-checks.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({checks:results.at(-1).checks,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&(process.argv.includes('--allied-campaign-checks')||process.argv.includes('--allied-reaper-checks'))){
    const result=process.argv.includes('--allied-reaper-checks')?{}:await win.webContents.executeJavaScript(`import('./src/dev/checks/allied-assault-smoke.js').then(m=>m.campaign(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
    const recovery=await win.webContents.executeJavaScript(`import('./src/dev/checks/allied-assault-smoke.js').then(m=>m.reaper(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);result.checks=recovery.checks;
    fs.writeFileSync(path.join(dir,'allied-campaign.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,process.argv.includes('--allied-reaper-checks')?'allied-reaper-checks.json':'allied-campaign-checks.json'),JSON.stringify({...result,errors},null,2));console.log(JSON.stringify({checks:result.checks,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--surrounding-map-checks')){
    const results=[];
    for(const method of ['before','countries','nomads','stability']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/surrounding-map-smoke.js').then(m=>m.${method}(window.__EXPLORATION__))`);
      results.push({method,...result});console.log('EXPLORATION_SURROUNDINGS '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'surrounding-map-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    if(interceptionStore.handle('get','azhora-road-checkpoint-v1').value)throw Error('Surrounding chart wrote a normal save');
    fs.writeFileSync(path.join(dir,'surrounding-map-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--campaign-map-time-checks')){
    const results=[];
    for(const method of ['tower','playback','reading','returning','battle','waiting']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-map-time-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});
      fs.writeFileSync(path.join(dir,'campaign-map-time-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'campaign-map-time-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
    }
    fs.writeFileSync(path.join(dir,'campaign-map-time-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--combat-hero-visibility-checks')){
    const results=[];
    for(const method of ['opening','mounted','reentry']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-hero-visibility-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});
      fs.writeFileSync(path.join(dir,'combat-hero-visibility-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,'combat-hero-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'combat-hero-visibility-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--taleth-guidance-checks')){
    const results=[];
    for(const method of process.argv.includes('--guidance-early-only')?['opening','earlyWin']:['opening','secondFront','manualTracking','battle','journal','reload','ignoredFront','earlyWin']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/taleth-guidance-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('TALETH_GUIDANCE '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'taleth-guidance-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'taleth-guidance-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
    }
    fs.writeFileSync(path.join(dir,'taleth-guidance-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--weather-checks')){
    const results=[];
    for(const method of ['clear','partlyCloudy','overcast','rain','shelter','recovery']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/weather-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_WEATHER '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'weather-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'weather-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
    }
    fs.writeFileSync(path.join(dir,'weather-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--canerd-life-checks')){
    const results=[];
    for(const method of ['arrival','sleepingOak','talkingOak','closedOak','civilianLife','wizardJournal']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/canerd-life-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('CANERD_LIFE '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'canerd-life-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'canerd-life-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
    }
    fs.writeFileSync(path.join(dir,'canerd-life-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--tree-scenery-review')){
    const preparation=await win.webContents.executeJavaScript(`import('./src/dev/checks/tree-scenery-review.js').then(m=>m.prepareTreeSceneryReview(window.__EXPLORATION__))`),results=[];
    for(const shot of preparation.shots){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/tree-scenery-review.js').then(m=>m.reviewTreeScenery(window.__EXPLORATION__,${JSON.stringify(shot)}))`);
      results.push({shot,...result});console.log('TREE_SCENERY '+JSON.stringify({shot,...result}));
      fs.writeFileSync(path.join(dir,'tree-scenery-'+shot+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'tree-scenery-review.json'),JSON.stringify({preparation,results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--tree-observation-checks')){
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/tree-observation-smoke.js').then(m=>m.observeTrees(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
    console.log('TREE_OBSERVATION '+JSON.stringify(result));
    fs.writeFileSync(path.join(dir,'tree-observation.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'tree-observation-checks.json'),JSON.stringify({result,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--harbor-checks')){
    const results=[];
    for(const method of ['harbor','conversation','voyage','crewCloseup','destinations','battleGuide','missedBattle','horseAndSave']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/harbor-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_HARBOR '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'harbor-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'harbor-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
    }
    fs.writeFileSync(path.join(dir,'harbor-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--field-battle-checks')){
    const results=[];
    const methods=process.argv.includes('--field-shoreline-only')?['nesdorFormation','nesdorShoreline']:['clockTransitions','retryClock','briefing','formation','readability','victory','aftermath','noChampion','ovesos','ovesosVictory','optionalDuel','nesdorFormation','nesdorShoreline'];
    const report=process.argv.includes('--field-shoreline-only')?'field-shoreline-checks.json':'field-battle-checks.json';
    for(const method of methods){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/field-battle-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_FIELD_BATTLE '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'field-battle-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:false},null,2));
    }
    fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--scenario-combat-checks')){
    const results=[];
    const reentry=process.argv.includes('--scenario-reentry-only'),report=reentry?'scenario-reentry-checks.json':'scenario-combat-checks.json';
    for(const method of reentry?['savedWounds']:['duelControls','duelResult','formationWest','victoryWest','formationEast','victoryEast','savedWounds']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/scenario-combat-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_SCENARIO_COMBAT '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'scenario-combat-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:false},null,2));
    }
    fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--champion-duel-checks')){
    const results=[];
    for(const method of process.argv.includes('--caricas-commander-only')?[]:['opening','challenge','combat','overhead','victory','assault','withdrawal','death','retry','combinedWest','combinedEast']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/champion-duel-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_DUEL '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'champion-duel-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      if(method==='opening'){
        const original=win.getContentSize();
        for(const [w,h]of [[390,844],[844,390]]){
          win.setContentSize(w,h);await new Promise(r=>setTimeout(r,250));
          results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/champion-duel-smoke.js').then(m=>m.compact())`));
          fs.writeFileSync(path.join(dir,`champion-duel-${w}x${h}.png`),(await win.webContents.capturePage()).toPNG());
        }
        win.setContentSize(...original);await new Promise(r=>setTimeout(r,250));
      }
    }
    for(const method of ['commanders','morale','aftermath','eastDuel','withdrawal']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/caricas-commander-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method:'caricas-'+method,...result});console.log('EXPLORATION_CARICAS '+JSON.stringify({method,...result}));
      fs.writeFileSync(path.join(dir,'caricas-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      if(method==='commanders'){
        const original=win.getContentSize();
        for(const [w,h]of [[390,844],[844,390]]){
          win.setContentSize(w,h);await new Promise(r=>setTimeout(r,250));
          results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/caricas-commander-smoke.js').then(m=>m.compact())`));
          fs.writeFileSync(path.join(dir,`caricas-commanders-${w}x${h}.png`),(await win.webContents.capturePage()).toPNG());
        }
        win.setContentSize(...original);await new Promise(r=>setTimeout(r,250));
      }
    }
    results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/allied-assault-smoke.js').then(m=>m.reaper(window.__EXPLORATION__))`));
    fs.writeFileSync(path.join(dir,'champion-duel-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--corris-checks')){
    const results=[];
      const modelOnly=process.argv.includes('--corris-model-only');
      for(const method of modelOnly?['introduction']:['introduction','arrival','conversation','persistence','river','southern','pigeons']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/corris-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_CORRIS '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'corris-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
        if(method==='conversation'||modelOnly){
        for(const [width,height] of [[390,844],[844,390]]){
          win.setContentSize(width,height);await new Promise(r=>setTimeout(r,150));
          results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/corris-smoke.js').then(m=>m.layout())`));
          fs.writeFileSync(path.join(dir,`corris-${width}x${height}.png`),(await win.webContents.capturePage()).toPNG());
        }
        win.setContentSize(1424,921);await new Promise(r=>setTimeout(r,150));
      }
    }
      fs.writeFileSync(path.join(dir,modelOnly?'corris-model-checks.json':'corris-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--guidance-clarity-checks')){
    const results=[];
    for(const method of ['opening','battlefield','finale','details','civilian','resumed']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-guidance-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_GUIDANCE '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'guidance-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    for(const [width,height] of [[1024,600],[390,844],[844,390]]){
      win.setContentSize(width,height);await new Promise(r=>setTimeout(r,200));
      const layout=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-guidance-smoke.js').then(m=>m.finale(window.__EXPLORATION__))`);results.push(layout);
      fs.writeFileSync(path.join(dir,`guidance-${width}x${height}.png`),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'guidance-clarity.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--horse-contact-checks')){
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/horse-contact-smoke.js').then(m=>m.checkHorseContact(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
    fs.writeFileSync(path.join(dir,'horse-contact.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'horse-contact-checks.json'),JSON.stringify({result,errors},null,2));console.log(JSON.stringify({result,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--resident-grounding-checks')){
    const survey=await win.webContents.executeJavaScript(`import('./src/dev/checks/resident-grounding-smoke.js').then(m=>m.survey(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`),views=[];
    for(const id of ['ilmarinen','consus']){
      views.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/resident-grounding-smoke.js').then(m=>m.view(window.__EXPLORATION__,'${id}')).catch(e=>{console.error(e.stack);throw e;})`));
      fs.writeFileSync(path.join(dir,'resident-grounding-'+id+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    const verification=await win.webContents.executeJavaScript(`import('./src/dev/checks/resident-grounding-smoke.js').then(m=>m.verify(window.__EXPLORATION__,${JSON.stringify(survey.rows)})).catch(e=>{console.error(e.stack);throw e;})`);
    fs.writeFileSync(path.join(dir,'resident-grounding-checks.json'),JSON.stringify({survey,views,verification,errors},null,2));console.log(JSON.stringify({rows:survey.rows,checks:verification.checks,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--minora-civic-checks')){
    const results=[];
    for(const method of process.argv.includes('--minora-hall-only')?['hall','mayor','saves']:['city','building','relief','hall','mayor','saves']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/minora-civic-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('MINORA_CIVIC '+JSON.stringify({method,checks:result.checks}));
      fs.writeFileSync(path.join(dir,'minora-civic-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'minora-civic-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--population-checks')){
    const results=[];
    const visualOnly=process.argv.includes('--population-visual-only');
    for(const method of (visualOnly?['survey','town','shelter','returned','conversation']:['survey','contact','town','shelter','returned','performanceCheck','conversation'])){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/resident-population-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_POPULATION '+method+' '+JSON.stringify(result));
      await new Promise(resolve=>setTimeout(resolve,180));
      fs.writeFileSync(path.join(dir,'resident-population-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,visualOnly?'resident-population-visual.json':'resident-population-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--resident-dialogue-checks')){
    const results=[];
    for(const method of ['residents','spellFocus']){
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/resident-dialogue-smoke.js').then(m=>m.${method}(window.__EXPLORATION__))`));
      fs.writeFileSync(path.join(dir,'resident-dialogue-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    const report={checks:results.flatMap(r=>r.checks),results,errors};fs.writeFileSync(path.join(dir,'resident-dialogue-checks.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));app.exit(errors.length?1:0);return true;
  }
  return false;
}

module.exports={checkWorld};
