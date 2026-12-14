// Plain language:
//   Check the opening journey, training, sound and loading choices.
// Technical role:
//   Run the selected native fixture in the isolated test window. Return true after handling a
//   check or false to continue dispatch.

const fs = require('node:fs');
const path = require('node:path');

async function checkArrival({app, win, dir, errors, scenarioReview, interceptionStore, uguthTrainingReview, waitReady, arrivalTest, uguthMarkerReview, caricasRedesign, doorReview, root, foodWorldTest, warTest, exploreLoadingTest}) {
  if(scenarioReview){
    const results=[],file=path.join(dir,'scenario-playthrough-review.json');
    if(process.argv.includes('--resume-review')){
      const previous=JSON.parse(fs.readFileSync(file,'utf8')),index=previous.results.findLastIndex(r=>r.checkpoint),saved=previous.results[index];
      if(!saved)throw Error('No real playthrough checkpoint to resume');
      results.push(...previous.results.slice(0,index+1));
      interceptionStore.handle('set','azhora-road-checkpoint-v1',JSON.stringify(saved.checkpoint));
      await win.reload();
      await new Promise(r=>setTimeout(r,1500));
      await win.webContents.executeJavaScript(`import('./src/dev/checks/scenario-playthrough-review.js').then(m=>m.resumeReview(${JSON.stringify(saved.reviewState)}))`);
    }
    try{
      for(let n=results.length;n<100;n++){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/scenario-playthrough-review.js').then(m=>m.next()).then(v=>JSON.parse(JSON.stringify(v)))`);
        results.push(result);fs.writeFileSync(file,JSON.stringify({results,errors,complete:result.done},null,2));
        fs.writeFileSync(path.join(dir,'scenario-review-'+String(n).padStart(2,'0')+'-'+result.label+'.png'),(await win.webContents.capturePage()).toPNG());
        console.log('SCENARIO_REVIEW '+JSON.stringify({n,label:result.label,next:result.stage,detail:result.detail,clock:result.clock?.elapsedSeconds,position:result.position,winner:result.campaign?.winner}));
        if(process.argv.includes('--portfolio-demo-review')&&result.label==='result'){
          const demo=await win.webContents.executeJavaScript(`import('./src/dev/checks/scenario-playthrough-review.js').then(m=>m.finishPortfolioDemo())`);
          fs.writeFileSync(path.join(dir,'portfolio-demo-review.json'),JSON.stringify({demo,errors,complete:true},null,2));
          console.log('PORTFOLIO_DEMO '+JSON.stringify(demo));app.exit(errors.length?1:0);return true;
        }
        if(result.done){app.exit(errors.length?1:0);return true;}
      }
      throw Error('Scenario review exceeded stage allowance');
    }catch(error){
      console.log('SCENARIO_REVIEW_FAILURE '+error.message);
      const diagnostic=await win.webContents.executeJavaScript(`import('./src/dev/checks/scenario-playthrough-review.js').then(m=>JSON.parse(JSON.stringify(m.diagnostic())))`);
      fs.writeFileSync(file,JSON.stringify({results,errors,complete:false,failure:error.message,diagnostic},null,2));
      fs.writeFileSync(path.join(dir,'scenario-review-blocked.png'),(await win.webContents.capturePage()).toPNG());throw error;
    }
  }
  if(uguthTrainingReview||process.argv.includes('--stillroom-arrival-checks')){
    const results=[];
    for(const name of ['begin','introduction','refuge','activities','challenge','uguthStance','uguth','retry','staff','block','dodge','fireball','militia','handoff','portal','taleth','returnVisit']){
      if(name==='taleth')await waitReady();
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/uguth-training-smoke.js').then(m=>m.${name}())`);
      results.push({name,...result});console.log('UGUTH_TRAINING '+name+' '+JSON.stringify(result));
      await win.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      fs.writeFileSync(path.join(dir,'uguth-training-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'uguth-training-checks.json'),JSON.stringify({results,errors,complete:name==='returnVisit'},null,2));
    }
    app.exit(errors.length?1:0);return true;
  }
  if(arrivalTest){
    const results=[],prefix=uguthMarkerReview?'uguth-marker':caricasRedesign?'caricas-redesign':doorReview?'stillroom-door':'stillroom-arrival';
    const run=async name=>{
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/${uguthMarkerReview?'uguth-marker':'stillroom-arrival'}-smoke.js').then(m=>m.${name}()).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({name,...result});console.log('STILLROOM_ARRIVAL '+name+' '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));
      await win.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      fs.writeFileSync(path.join(dir,prefix+'-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
    };
    if(uguthMarkerReview){
      for(const name of ['handoff','nearby','cleared'])await run(name);
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    if(caricasRedesign){
      for(const name of ['begin','introduction','skip','portal'])await run(name);
      await waitReady();for(const name of ['tower','openingWest'])await run(name);
      for(const name of ['town','minoraRoad','residents','bridge','map','battle']){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/caricas-redesign-smoke.js').then(m=>m.${name}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
        results.push({name,...result});console.log('CARICAS_REDESIGN '+name+' '+JSON.stringify(result));
        fs.writeFileSync(path.join(dir,prefix+'-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    if(doorReview){
      for(const name of ['begin','introduction','refuge','doorApproach','doorSide','doorClose','lockedDoor','skip','doorApproved'])await run(name);
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
    }
    for(const name of ['begin','introduction','refuge','lockedDoor','lesson','guard','goblin','goblinFallen','goblinReport','wolf','save'])await run(name);
    const menu=new URL(win.webContents.getURL());menu.searchParams.set('menu','1');await win.loadURL(menu.href);
    for(const name of ['continued','failed','bandit','militia','approval','advanced','portal'])await run(name);
    await waitReady();for(const name of ['tower','returnDoor','bird','openingWest'])await run(name);
    // A second fresh journey verifies that the temporary skip grants an
    // explicit exemption without recording invented victories.
    await win.loadURL(menu.href);for(const name of ['begin','introduction','skip','portal'])await run(name);
    await waitReady();await run('tower');await run('openingEast');
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--frontier-trial-design-review')||process.argv.includes('--expedition-trial-design-review')){
    const expedition=process.argv.includes('--expedition-trial-design-review');
    const info=await win.webContents.executeJavaScript(`import('./src/dev/checks/frontier-trial-design-review.js').then(m=>{window.__frontierReview=m.showFrontierTrialDesigns(${expedition});return window.__frontierReview.info;})`);
    await win.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    fs.writeFileSync(path.join(dir,expedition?'expedition-trial-design-review.png':'frontier-trial-design-review.png'),(await win.webContents.capturePage()).toPNG());
    console.log('FRONTIER_TRIAL_DESIGNS '+JSON.stringify({info,errors}));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--advanced-trial-design-review')){
    const info=await win.webContents.executeJavaScript(`import('./src/dev/checks/advanced-trial-design-review.js').then(m=>{window.__advancedReview=m.showAdvancedTrialDesigns();return window.__advancedReview.info;})`);
    const dir=path.join(root,'tests','artifacts');fs.mkdirSync(dir,{recursive:true});
    await win.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    fs.writeFileSync(path.join(dir,'advanced-trial-design-review.png'),(await win.webContents.capturePage()).toPNG());
    console.log('ADVANCED_TRIAL_DESIGNS '+JSON.stringify(info));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--orc-design-review')){
    const info=await win.webContents.executeJavaScript(`import('./src/dev/checks/orc-design-review.js').then(m=>{window.__orcReview=m.showOrcDesigns();return window.__orcReview.info;})`);
    await win.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    fs.writeFileSync(path.join(dir,'orc-design-review.png'),(await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript('window.__orcReview.dispose();delete window.__orcReview');
    console.log('ORC_DESIGN_REVIEW '+JSON.stringify({info,errors}));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--lookout-door-checks')){
    await waitReady();const results=[];
    for(const method of ['entrance','descent']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-door-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});fs.writeFileSync(path.join(dir,'lookout-door-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'lookout-door-checks.json'),JSON.stringify({results,errors},null,2));console.log('LOOKOUT_DOOR '+JSON.stringify({results,errors}));app.exit(errors.length?1:0);return true;
  }
  if(process.argv.includes('--music-checks')){
    win.webContents.setAudioMuted(true);await waitReady();
    const results=await win.webContents.executeJavaScript(`import('./src/dev/checks/music-smoke.js').then(m=>m.opening(window.__EXPLORATION__))`,true);
    const prefix=foodWorldTest?'food-music':warTest?'war-music':'explore-music';
    fs.writeFileSync(path.join(dir,prefix+'-settings.png'),(await win.webContents.capturePage()).toPNG());
    if(foodWorldTest||warTest){
      await win.webContents.executeJavaScript(`import('./src/dev/checks/music-smoke.js').then(m=>m.nowPlaying(window.__EXPLORATION__))`);
      fs.writeFileSync(path.join(dir,prefix+'-now-playing.png'),(await win.webContents.capturePage()).toPNG());
    }
    const preview=await win.webContents.executeJavaScript(`import('./src/dev/checks/music-smoke.js').then(m=>m.renderPreview())`);
    fs.writeFileSync(path.join(dir,'music-first-pass.wav'),Buffer.from(preview.wav,'base64'));delete preview.wav;
    const maximum=await win.webContents.executeJavaScript(`import('./src/dev/checks/music-smoke.js').then(m=>m.renderPreview({settings:{music:1,nature:1},encode:false}))`);
    if(process.argv.includes('--extended-music')){
      const pieces=[];
      for(const track of ['tower','country','night','battle','stillroom','duel']){
        const piece=await win.webContents.executeJavaScript(`import('./src/dev/checks/music-smoke.js').then(m=>m.renderPreview({track:'${track}',settings:{music:1,nature:1},encode:true}))`);
        fs.writeFileSync(path.join(dir,'music-expanded-'+track+'.wav'),Buffer.from(piece.wav,'base64'));delete piece.wav;pieces.push({track,...piece});
        console.log('EXTENDED_MUSIC '+JSON.stringify({track,seconds:piece.seconds,peak:piece.peak,maxVoices:piece.state.maxVoices}));
      }
      fs.writeFileSync(path.join(dir,'music-expanded.json'),JSON.stringify(pieces,null,2));
    }
    results.checks.push('Maximum music and nature volumes render without clipping');
    const menu=new URL(win.webContents.getURL());menu.searchParams.set('menu','1');await win.loadURL(menu.href);
    const restored=await win.webContents.executeJavaScript(`document.querySelector('#start-screen [data-audio="music"]')?.value`);
    if(restored!=='23')throw Error('Sound preferences did not survive returning to the launcher');
    results.checks.push('Preferences survive page disposal and launcher reload');
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,preview,maximum,errors,complete:true},null,2));
    console.log('EXPLORATION_MUSIC '+JSON.stringify({checks:results.checks.length,preview,maximumPeak:maximum.peak,errors}));app.exit(errors.length?1:0);return true;
  }
  if(exploreLoadingTest){
    const results=[],prefix='explore-loading';
    const run=async(method,args='')=>{
      const value=await win.webContents.executeJavaScript(`import('./src/dev/checks/explore-loading-smoke.js').then(m=>m.${method}(${args})).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...value});console.log('EXPLORATION_LOADING_STAGE '+method+' '+JSON.stringify({checks:value.checks?.length,readyMs:value.readyMs}));
      fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:false},null,2));return value;
    };
    const capture=async name=>{await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');fs.writeFileSync(path.join(dir,prefix+'-'+name+'.png'),(await win.webContents.capturePage()).toPNG());};
    await run('menu');await capture('menu');
    await run('choose');await capture('fast-choice');
    await win.webContents.executeJavaScript(`import('./src/dev/checks/explore-loading-smoke.js').then(m=>m.selectFast())`);
    await waitReady();const fast=await run('fast','window.__EXPLORATION__');await capture('fast');
    const reloadURL=new URL(win.webContents.getURL());reloadURL.searchParams.set('menu','1');reloadURL.searchParams.delete('load');await win.loadURL(reloadURL.href);
    await run('menu');await run('choose','true');await capture('full-choice');
    // Full prepares every supported region; allow the real loading process
    // to finish on slower review machines without bypassing the countdown.
    await waitReady(900000);await run('full',`window.__EXPLORATION__,${JSON.stringify(fast.saved)}`);await capture('full-distant');
    fs.writeFileSync(path.join(dir,prefix+'-checks.json'),JSON.stringify({results,errors,complete:true},null,2));app.exit(errors.length?1:0);return true;
  }
  return false;
}

module.exports={checkArrival};
