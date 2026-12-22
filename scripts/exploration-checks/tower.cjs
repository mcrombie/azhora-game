// Plain language:
//   Exercise the tower, allegiance choices and combat camp.
// Technical role:
//   Run the selected native fixture in the isolated test window. Return true after handling a
//   check or false to continue dispatch.

const fs = require('node:fs');
const path = require('node:path');

async function checkTower({app, win, dir, errors, warTest, foodWorldTest, combatTest, waitReady}) {
  if(warTest&&process.argv.includes('--unified-war-checks')){
    const profile=process.argv.includes('--unified-war-profile'),reload=process.argv.includes('--unified-war-continue'),clockOnly=process.argv.includes('--unified-war-clock'),minoraOnly=process.argv.includes('--unified-war-minora'),bearOnly=process.argv.includes('--unified-war-bear'),results=[],prefix=profile?'unified-war-profile':reload?'unified-war-continue':clockOnly?'unified-war-clock':minoraOnly?'unified-war-minora':bearOnly?'unified-war-bear':'unified-war';
    results.push({method:'menu',...await win.webContents.executeJavaScript(`import('./src/dev/checks/unified-war-smoke.js').then(m=>m.menu())`)});await waitReady();
    for(const method of (profile?['openingTower','departure','lookout','legacyLookout','reviewedLookout','groundProfile','caricasProfile']:reload?['openingTower','departure','openingMarch','laterMarch']:clockOnly?['openingTower','departure','stationaryClock']:minoraOnly?['openingTower','departure','minoraRoutes','minoraOpening','minoraEast','minoraRetreat']:bearOnly?['openingTower','bearArrival','bearOffer','bearAccept','bearOwnership']:['openingTower','departure','stationaryClock','farmland','openingMarch','report','firstBattle','laterMarch','roadside','lookout','finish'])){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/unified-war-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_UNIFIED_WAR '+method+' '+JSON.stringify({checks:result.checks?.length,elapsed:result.clock?.elapsedSeconds,mode:result.mode,profile:result.profile}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    if(reload)for(const [prepare,verify]of [['prepareReload','continued'],['prepareLegacyReload','continuedLegacy']]){
      const expected=await win.webContents.executeJavaScript(`import('./src/dev/checks/unified-war-smoke.js').then(m=>m.${prepare}(window.__EXPLORATION__))`);
      const reloadURL=new URL(win.webContents.getURL());reloadURL.searchParams.set('menu','1');await win.loadURL(reloadURL.href);
      await win.webContents.executeJavaScript(`new Promise((resolve,reject)=>{const end=Date.now()+30000;const poll=()=>document.querySelector('[data-continue-mode="war"]')&&!document.querySelector('[data-continue-mode="war"]').disabled?resolve():Date.now()>end?reject(Error('Continue menu unavailable')):setTimeout(poll,50);poll();})`);
      results.push({method:'continueMenu',...await win.webContents.executeJavaScript(`import('./src/dev/checks/unified-war-smoke.js').then(m=>m.continueMenu())`)});await waitReady();
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/unified-war-smoke.js').then(m=>m.${verify}(window.__EXPLORATION__,${JSON.stringify(expected)}))`);
      results.push({method:verify,...result});console.log('EXPLORATION_UNIFIED_WAR '+verify+' '+JSON.stringify({checks:result.checks?.length,elapsed:result.clock?.elapsedSeconds,mode:result.mode}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));fs.writeFileSync(path.join(dir,prefix+'-'+verify+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--snero-window-checks')){
    const results=[],prefix='snero-windows';
    await win.webContents.executeJavaScript(`import('./src/dev/checks/snero-window-smoke.js').then(m=>m.menu('war'))`);await waitReady();
    for(const [name,method,args] of [['opening','opening',[]],['drent','view',['drent']],['drent-left','view',['drent',-1.1]],['drent-right','view',['drent',1.1]],['drent-close','view',['drent',0,1]],['north','view',['cold-stones']],['south','view',['azhor-stones']],['west','view',['west-oremindi']],['finish','finish',[]]]){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/snero-window-smoke.js').then(m=>m.${method}(window.__EXPLORATION__,...${JSON.stringify(args)})).then(r=>JSON.parse(JSON.stringify(r))).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method:name,...result});console.log('EXPLORATION_WINDOWS '+name+' '+JSON.stringify({checks:result.checks.length,cpuMs:result.windows.lastRenderMs,active:result.windows.views.filter(v=>v.active).map(v=>({id:v.id,loadMs:v.loadMs,drawCalls:v.drawCalls,triangles:v.triangles}))}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--guild-bird-checks')){
    const results=[],prefix='guild-birds';
    await win.webContents.executeJavaScript(`import('./src/dev/checks/guild-birds-smoke.js').then(m=>m.menu('war'))`);await waitReady();
    for(const id of ['opening','taleth','senro','hadrin','veyra','nessa','odran','helba','neris','oris','maelon','bolbur','finish']){
      const method=['opening','finish'].includes(id)?id:'review';
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/guild-birds-smoke.js').then(m=>m.${method}(window.__EXPLORATION__,'${id}')).then(r=>JSON.parse(JSON.stringify(r))).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method:id,...result});console.log('EXPLORATION_GUILD_BIRDS '+id+' '+JSON.stringify({checks:result.checks.length,render:result.render}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+id+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--guild-expansion-checks')){
    const hairReview=process.argv.includes('--guild-hair-checks'),dreamReview=process.argv.includes('--guild-dream-checks'),gardenReview=process.argv.includes('--guild-garden-checks'),mirrorReview=process.argv.includes('--guild-mirror-checks'),sanctuaryReview=process.argv.includes('--guild-sanctuary-only');
    const sanctuarySpecies=process.argv.find(a=>a.startsWith('--guild-sanctuary-species='))?.split('=')[1];
    const results=[],prefix=mirrorReview?'guild-mirror':gardenReview?'guild-garden':dreamReview?'guild-dream':hairReview?'guild-hair':sanctuaryReview?(sanctuarySpecies?'guild-sanctuary-detail':'guild-sanctuary'):'guild-expansion';
    await win.webContents.executeJavaScript(`import('./src/dev/checks/guild-expansion-smoke.js').then(m=>m.menu('war'))`);await waitReady();
    const stages=dreamReview?[['opening','opening'],['across','dreamRoom','across'],['ceiling','dreamRoom','ceiling'],['leave','dreamLeave']]:hairReview?[['opening','opening'],['nessa','hairReview',{id:'nessa'}],['nessa-above','hairReview',{id:'nessa',pitch:.8}],['veyra','hairReview',{id:'veyra'}],['helba','hairReview',{id:'helba'}]]:process.argv.includes('--guild-sanctuary-only')?[['setup','sanctuarySetup'],['sanctuary','sanctuary'],...['woodland','grassland','alpine','wetland'].map(id=>[id,'habitat',id]),['finish','finish']]:[['opening','opening'],...['veyra','nessa','odran','helba','neris','oris','maelon','bolbur'].flatMap(id=>[[id,id],[id+'-demo','demonstration']]),['sanctuary','sanctuary'],...['woodland','grassland','alpine','wetland'].map(id=>[id,'habitat',id]),['finish','finish']];
    const reviewStages=gardenReview?[['opening','opening'],['across','gardenRoom','across'],['beds','gardenRoom','beds'],['fungi','gardenRoom','fungi'],['canopy','gardenRoom','canopy'],['paths','gardenPaths'],['demonstration','demonstration']]:stages;
    const selectedStages=sanctuaryReview&&sanctuarySpecies?[['setup','setup'],['entry','enter'],[sanctuarySpecies,'animal',sanctuarySpecies]]:sanctuaryReview?[['setup','setup'],['entry','enter'],['north-trail','trail',0],['south-trail','trail',1],...['american-bison','moose','elk','white-tailed-deer','american-black-bear','gray-wolf','red-fox','raccoon','north-american-beaver','north-american-river-otter','bald-eagle','wild-turkey'].map(id=>[id,'animal',id]),['return','saveReturn']]:mirrorReview?[['opening','opening'],...['plain','elf','goblin','mask','restore'].map(kind=>[kind,'review',kind]),['walking','walking'],['hidden','hidden'],['leave','leave']]:reviewStages;
    for(const [name,method,arg] of selectedStages){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/${sanctuaryReview?'guild-sanctuary':mirrorReview?'guild-mirror':'guild-expansion'}-smoke.js').then(m=>m.${method}(window.__EXPLORATION__,${JSON.stringify(arg??null)})).then(r=>JSON.parse(JSON.stringify(r))).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method:name,...result});console.log('EXPLORATION_GUILD_EXPANSION '+name+' '+JSON.stringify({checks:result.checks?.length,render:result.render}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--tower-floors-checks')){
    const results=[],prefix='tower-floors';
    results.push({method:'menu',...await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-floors-smoke.js').then(m=>m.menu('war'))`)});await waitReady();
    if(process.argv.includes('--tower-sign-review')){
      const sheet=await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-floors-smoke.js').then(m=>m.landingSignSheet())`);
      fs.writeFileSync(path.join(dir,'guild-sign-sheet.png'),Buffer.from(sheet.split(',')[1],'base64'));
      for(const id of ['helba','odran','nessa','veyra','senro','taleth','hadrin','neris','oris','maelon','bolbur']){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-floors-smoke.js').then(m=>m.landingSignReview(window.__EXPLORATION__,'${id}'))`);
        results.push({method:id,...result});fs.writeFileSync(path.join(dir,`guild-sign-${id}.png`),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,'guild-sign-review.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--tower-stair-window-review')){
      for(const args of [{floor:'helba',view:'up'},{floor:'helba',view:'wall'},{floor:'helba',view:'down'},{floor:'taleth',view:'up'},{floor:'maelon',view:'up'}]){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-floors-smoke.js').then(m=>m.stairWindowReview(window.__EXPLORATION__,${JSON.stringify(args)}))`);
        results.push({method:args.floor+'-'+args.view,...result});
        fs.writeFileSync(path.join(dir,`stair-window-${args.floor}-${args.view}.png`),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,'stair-window-review.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    const stages=process.argv.includes('--tower-threshold-checks')?['opening','thresholds','thresholdLeft','thresholdRight']:process.argv.includes('--tower-conversation-checks')?['opening','conversationVeyra','conversationSnero','conversationHadrin','conversationReturnView','conversationBear']:['opening','stairway','lower','lowerConversation','senroDetails','sneroNorth','sneroSouth','sneroEast','sneroWest','senroLuggage','upper','upperConversation','workshop','workshopBench','workshopArmor','workshopBroom','returnAndRegressions'];
    for(const method of stages){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-floors-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_TOWER_FLOORS '+method+' '+JSON.stringify({checks:result.checks?.length,render:result.render}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if((warTest||foodWorldTest)&&process.argv.includes('--tower-training-checks')){
    const results=[],prefix=foodWorldTest?'food-world-tower-training':'tower-training';
    results.push({method:'menu',...await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-training-smoke.js').then(m=>m.menu('${foodWorldTest?'food-world':'war'}'))`)});await waitReady();
    for(const method of ['opening','lobbyView','staffReady','staff','fireballReady','fireball','counter','sparringFailure','returnAndRepeat','committed','concluded',...(process.argv.includes('--tower-training-lookout')?['lookout']:[]),'finish']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-training-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_TOWER_TRAINING '+method+' '+JSON.stringify({...result,checks:result.checks?.length}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--army-marker-checks')){
    const results=[],prefix='army-marker';
    results.push({method:'menu',...await win.webContents.executeJavaScript(`import('./src/dev/checks/army-marker-smoke.js').then(m=>m.menu())`)});await waitReady();
    for(const method of ['prepare','westDeparture','westMarch','westPhysical','westBattle','eastDeparture','eastMarch','eastPhysical','eastBattle']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/army-marker-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_ARMY_MARKER '+method+' '+JSON.stringify({...result,checks:result.checks?.length}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if((warTest||foodWorldTest)&&process.argv.includes('--tower-allegiance-checks')){
    const prefix=foodWorldTest?'food-world-tower-allegiance':'tower-allegiance',results=[];
    const menu=await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-allegiance-smoke.js').then(m=>m.menu('${foodWorldTest?'food-world':'war'}'))`);
    results.push({method:'menu',...menu});await waitReady();
    for(const method of ['explore','history','westChoice','eastChoice',...(process.argv.includes('--tower-exterior')?['exterior']:[])]){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/tower-allegiance-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});console.log('EXPLORATION_TOWER_ALLEGIANCE '+method+' '+JSON.stringify({...result,checks:result.checks?.length}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      fs.writeFileSync(path.join(dir,prefix+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--campaign-allegiance-menu-checks')){
    const menu=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-directive-smoke.js').then(m=>m.menu())`);
    await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    fs.writeFileSync(path.join(dir,'campaign-allegiance-menu.png'),(await win.webContents.capturePage()).toPNG());
    if(process.argv.includes('--campaign-allegiance-menu-only')){
      fs.writeFileSync(path.join(dir,'campaign-allegiance-menu-only.json'),JSON.stringify({menu,errors},null,2));
      console.log(JSON.stringify({checks:menu.checks,errors}));app.exit(errors.length?1:0);return true;
    }
    await waitReady();
    const launched=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-directive-smoke.js').then(m=>m.menuLaunch(window.__EXPLORATION__))`);
    fs.writeFileSync(path.join(dir,'campaign-allegiance-start.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'campaign-allegiance-menu-checks.json'),JSON.stringify({menu,launched,errors},null,2));
    console.log(JSON.stringify({checks:launched.checks,errors}));app.exit(errors.length?1:0);return true;
  }
  if(combatTest){
    await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-testing-smoke.js').then(m=>m.checkCombatMenu())`);
    fs.writeFileSync(path.join(dir,'combat-testing-menu.png'),(await win.webContents.capturePage()).toPNG());
    if(!process.argv.includes('--combat-tempo-checks'))await win.webContents.executeJavaScript(`document.getElementById('combat-tempo').value='classic';document.getElementById('combat-tempo').dispatchEvent(new Event('change'))`);
    const trialControls=process.argv.includes('--trial-controls-checks'),trialMusic=process.argv.includes('--trial-music-checks');
    const firstExercise=process.argv.includes('--combat-trials-checks')||process.argv.includes('--advanced-trials-checks')||process.argv.includes('--frontier-trials-checks')||trialControls||trialMusic?'trials':'lesson';
    await win.webContents.executeJavaScript(`document.querySelector('[data-combat-exercise="${firstExercise}"]').click()`);
    await waitReady();
    await win.webContents.executeJavaScript(`new Promise(resolve=>{const poll=()=>window.__EXPLORATION__.state().mode==='skirmish'?requestAnimationFrame(()=>requestAnimationFrame(resolve)):setTimeout(poll,50);poll();})`);
    fs.writeFileSync(path.join(dir,'combat-testing-camp.png'),(await win.webContents.capturePage()).toPNG());
    if(process.argv.includes('--movement-controls-checks')){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-focus-smoke.js').then(m=>m.checkFocus(window.__EXPLORATION__))`);
      fs.writeFileSync(path.join(dir,'movement-combat-controls.json'),JSON.stringify({result,errors},null,2));
      console.log(JSON.stringify({result,errors},null,2));app.exit(errors.length?1:0);return true;
    }
    if(trialMusic){
      win.webContents.setAudioMuted(true);
      const results=await win.webContents.executeJavaScript(`import('./src/dev/checks/trial-music-smoke.js').then(m=>m.check(window.__EXPLORATION__))`,true);
      fs.writeFileSync(path.join(dir,'trial-music-menu.png'),(await win.webContents.capturePage()).toPNG());
      const preview=await win.webContents.executeJavaScript(`import('./src/dev/checks/music-smoke.js').then(m=>m.renderPreview({stillroom:true}))`);
      fs.writeFileSync(path.join(dir,'stillroom-music-pass.wav'),Buffer.from(preview.wav,'base64'));delete preview.wav;
      const maximum=await win.webContents.executeJavaScript(`import('./src/dev/checks/music-smoke.js').then(m=>m.renderPreview({stillroom:true,settings:{music:1,nature:1},encode:false}))`);
      fs.writeFileSync(path.join(dir,'trial-music-checks.json'),JSON.stringify({results,preview,maximum,errors,complete:true},null,2));
      console.log('TRIAL_MUSIC '+JSON.stringify({checks:results.checks.length,preview,maximumPeak:maximum.peak,errors}));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--frontier-trials-checks')){
      const known=await win.webContents.executeJavaScript(`import('./src/gameplay/combat/combat-trials.js').then(m=>m.COMBAT_TRIALS.map(t=>t.id))`),selection=process.argv.find(a=>a.startsWith('--trial-check-ids='))?.split('=')[1],ids=selection?selection.split(','):known,results=[];
      if(ids.some(id=>!known.includes(id)))throw Error('Unknown selected trial ID');
      const report=selection?'selected-trials-native.json':'frontier-trials-native.json';
      for(const id of ids){
        const inspect=await win.webContents.executeJavaScript(`import('./src/dev/checks/frontier-trials-smoke.js').then(m=>m.inspect(window.__EXPLORATION__,${JSON.stringify(id)}))`);
        fs.writeFileSync(path.join(dir,'trial-'+id+'.png'),(await win.webContents.capturePage()).toPNG());
        const finish=await win.webContents.executeJavaScript(`import('./src/dev/checks/frontier-trials-smoke.js').then(m=>m.finish(window.__EXPLORATION__,${JSON.stringify(id)}))`);
        results.push({id,inspect,finish});console.log('FRONTIER_TRIAL '+JSON.stringify(finish));
        fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:false},null,2));
      }
      fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--advanced-trials-checks')){
      const results=[];
      for(const method of ['elf','dwarf','mage','troll','knight','interruptAndFinish']){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/advanced-trials-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
        results.push({method,...result});console.log('ADVANCED_TRIALS '+method+' '+result.checks.length);
        fs.writeFileSync(path.join(dir,'advanced-trials-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
        fs.writeFileSync(path.join(dir,'advanced-trials-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,'advanced-trials-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--combat-trials-checks')||trialControls){
      const results=[],report=trialControls?'trial-controls-native.json':'combat-trials-native.json';
      for(const method of trialControls?['room','chooseOpponent','fireballControls','controlsCleanup']:['room','goblin','wolf','bandit','militia','raider','soldier','warrior','veteran','orcVeteran','ogre','ogreStomp','result','cleanup','statsMenu','statsBriefing','statsRounds','statsCleanup','militiaWeapons','chooseOpponent','fireballControls','controlsCleanup']){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-trials-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
        results.push({method,...result});console.log('COMBAT_TRIALS '+method+' '+JSON.stringify(result));
        fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:false},null,2));
        fs.writeFileSync(path.join(dir,'combat-trials-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,report),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--combat-tempo-checks')){
      const results=[];
      for(const method of ['warning','opening','comparison','menu']){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-tempo-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
        results.push({method,...result});console.log('COMBAT_TEMPO '+method+' '+JSON.stringify(result));
        fs.writeFileSync(path.join(dir,'combat-tempo-native.json'),JSON.stringify({results,errors,complete:false},null,2));
        fs.writeFileSync(path.join(dir,'combat-tempo-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,'combat-tempo-native.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--session-performance-checks')){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/session-performance-smoke.js').then(m=>m.profileCombat(window.__EXPLORATION__))`);
      fs.writeFileSync(path.join(dir,process.argv.includes('--profile-before')?'combat-performance-before.json':'combat-performance-after.json'),JSON.stringify({...result,errors},null,2));
      console.log(JSON.stringify({...result,errors},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--assault-comparison-checks')){
      const results=[];
      for(const method of ['prepare','transition','result','compare']){
        const check=await win.webContents.executeJavaScript(`import('./src/dev/checks/assault-comparison-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
        if(check)results.push(check);
        fs.writeFileSync(path.join(dir,'assault-comparison-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,'assault-comparison-checks.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({checks:results.at(-1).checks,runs:results.at(-1).runs,errors},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--allied-cue-checks')){
      const results=[];
      for(const method of ['formation','reaction','breaking']){
        results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/allied-assault-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`));
        fs.writeFileSync(path.join(dir,'allied-assault-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,'allied-cue-checks.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({checks:results.at(-1).checks,errors},null,2));app.exit(errors.length?1:0);return true;
    }
    if(process.argv.includes('--allied-resource-checks')){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/allied-assault-smoke.js').then(async m=>{const a=window.__EXPLORATION__,solo=await m.solo(a),allied=await m.formation(a),cleanup=await m.disposal(a);return {...cleanup,comparison:{solo:solo.render,allied:allied.render}};}).catch(e=>{console.error(e.stack);throw e;})`);
      fs.writeFileSync(path.join(dir,'allied-resource-checks.json'),JSON.stringify({...result,errors},null,2));console.log(JSON.stringify({...result,errors},null,2));app.exit(errors.length?1:0);return true;
    }
    await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-testing-smoke.js').then(m=>m.checkCombatHelp(window.__EXPLORATION__))`);
    fs.writeFileSync(path.join(dir,'combat-testing-help.png'),(await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript(`document.getElementById('world-skirmish-help').click()`);
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-testing-smoke.js').then(m=>m.checkCombatExercises(window.__EXPLORATION__))`);
    if(process.argv.includes('--combat-focus-checks')){
      const focus=await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-focus-smoke.js').then(m=>m.checkFocus(window.__EXPLORATION__))`);
      result.checks.push(...focus.checks);fs.writeFileSync(path.join(dir,'combat-focus.png'),(await win.webContents.capturePage()).toPNG());
    }
    if(process.argv.includes('--combat-readability-checks')){
      for(const method of ['thrust','opening','sweep','hurt','comeback','crowd']){
        const cues=await win.webContents.executeJavaScript(`import('./src/dev/checks/combat-readability-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
        result.checks.push(...cues.checks);fs.writeFileSync(path.join(dir,'combat-readability-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
    }
    if(process.argv.includes('--allied-assault-checks')){
      result.allied=[];
      for(const method of ['solo','formation','fighting','reaction','breaking','result','passive','disposal']){
        const check=await win.webContents.executeJavaScript(`import('./src/dev/checks/allied-assault-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
        result.allied.push({method,...check});fs.writeFileSync(path.join(dir,'allied-assault-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
    }
    fs.writeFileSync(path.join(dir,'combat-testing-checks.json'),JSON.stringify({...result,errors},null,2));console.log(JSON.stringify({...result,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  return false;
}

module.exports={checkTower};
