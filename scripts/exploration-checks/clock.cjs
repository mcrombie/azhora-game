// Plain language:
//   Exercise campaign time, lookout views and unattended play.
// Technical role:
//   Run the selected native fixture in the isolated test window. Return true after handling a
//   check or false to continue dispatch.

const fs = require('node:fs');
const path = require('node:path');
const {nativeImage}=require('electron');

async function checkClock({app, win, dir, errors, warTest, interceptionStore}) {
  if(warTest&&process.argv.includes('--campaign-directive-checks')){
    const results=[];
    for(const method of ['prepare','westInvitation','westResult','eastInvitation','eastResult','ignoredWest','ignoredEast','finale','legacy']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-directive-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});
      await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
      fs.writeFileSync(path.join(dir,'campaign-directive-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'campaign-directive-checks.json'),JSON.stringify({results,errors},null,2));
      console.log('CAMPAIGN_DIRECTIVE_STAGE '+method+' '+result.checks.length+' checks');
    }
    console.log(JSON.stringify({methods:results.map(r=>r.method),checks:results.at(-1)?.checks.length,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--adventure-war-checks')){
    const results=[],uiOnly=process.argv.includes('--adventure-war-ui-only');
    const stages=uiOnly?[['prepare','ui-dawn'],['polish','ui-polish'],['returnToTaleth','ui-lookout']]:[['prepare','dawn'],['west','west-result'],['returnToTaleth','west-lookout'],['east','east-result'],['returnToTaleth','east-lookout']];
    for(const [method,image]of stages){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/adventure-war-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
      results.push({method,...result});
      await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
      fs.writeFileSync(path.join(dir,'adventure-war-'+image+'.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,uiOnly?'adventure-war-ui-checks.json':'adventure-war-checks.json'),JSON.stringify({results,errors},null,2));
      console.log('ADVENTURE_WAR_STAGE '+image+' '+result.checks.length+' checks');
    }
    console.log(JSON.stringify({methods:results.map(r=>r.method),checks:results.at(-1)?.checks.length,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--opening-clock-checks')){
    const run=method=>win.webContents.executeJavaScript(`import('./src/dev/checks/opening-clock-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`),results=[],uiOnly=process.argv.includes('--opening-clock-ui-only'),deathOnly=process.argv.includes('--opening-clock-death-only');
    const stage=async(method,image)=>{
      const result=await run(method);results.push({method,...result});
      await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
      if(image)fs.writeFileSync(path.join(dir,'opening-clock-'+image+'.png'),(await win.webContents.capturePage()).toPNG());
    };
    if(uiOnly){
      const layouts=async(method,scene)=>{
        for(const [width,height]of [[1920,1080],[1440,900],[1024,768],[390,844]]){
          win.setContentSize(width,height);await new Promise(resolve=>setTimeout(resolve,150));
          await stage(method,`hud-${scene}-${width}x${height}`);
        }
        win.setContentSize(1440,900);await new Promise(resolve=>setTimeout(resolve,150));
      };
      await stage('prepare');await layouts('hudLayout','foot');
      await stage('hudMounted');await layouts('hudLayout','mounted');
      await stage('hudReading');await stage('waitDialog');await layouts('waitLayout','wait');
      await stage('arrival');await stage('unattended');await stage('aftermath');await layouts('noticeLayout','taleth');
      await stage('message','hud-message');
    }else{
      const stages=deathOnly?[['prepare',null],['waitDialog',null],['arrival',null],['death','death-retry']]:[['prepare','clock'],['waitDialog','wait'],['arrival','arrival'],['west','west-aftermath'],['aftermath','explore-aftermath'],['message','message'],['east','east-aftermath'],['aftermath',null],['unattended','unattended-aftermath']];
      for(const [method,image]of stages)await stage(method,image);
    }
    const report={results,errors};fs.writeFileSync(path.join(dir,deathOnly?'opening-clock-death-checks.json':uiOnly?'opening-clock-ui-checks.json':'opening-clock-checks.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({methods:results.map(r=>r.method),checks:results.at(-1)?.checks,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--day-night-checks')){
    const run=(method,arg)=>win.webContents.executeJavaScript(`import('./src/dev/checks/day-night-smoke.js').then(m=>m.${method}(window.__EXPLORATION__,${JSON.stringify(arg??null)})).then(r=>JSON.parse(JSON.stringify(r))).catch(e=>{console.error(e.stack);throw e;})`);
    await run('prepare');const views=[];
    if(process.argv.includes('--day-night-combat-only')){
      const profile=await run('profile',{place:'caricas'}),combat=await run('battle');
      fs.writeFileSync(path.join(dir,'day-night-combat.png'),(await win.webContents.capturePage()).toPNG());
      const cleanup=await run('finishBattle');
      fs.writeFileSync(path.join(dir,'day-night-combat-checks.json'),JSON.stringify({profile,combat,cleanup,errors},null,2));
      console.log(JSON.stringify({profile,combat,cleanup,errors},null,2));app.exit(errors.length?1:0);return true;
    }
    for(const place of ['minora','caricas'])for(const [label,hour,enabled] of [['original',12,false],['dawn',6.5,true],['noon',12,true],['dusk',18.5,true],['night',0,true]]){
      views.push({place,label,...await run('view',{place,hour,enabled})});
      fs.writeFileSync(path.join(dir,`day-night-${place}-${label}.png`),(await win.webContents.capturePage()).toPNG());
    }
    for(const [label,hour] of [['dusk',18.5],['night',0]]){
      views.push({place:'river',label,...await run('view',{place:'river',hour,enabled:true})});
      fs.writeFileSync(path.join(dir,`day-night-river-${label}.png`),(await win.webContents.capturePage()).toPNG());
    }
    for(const [body,hour] of [['sun',17.5],['sova',18.5],['vel',2.5]]){
      views.push({body,...await run('sky',{body,hour})});
      fs.writeFileSync(path.join(dir,`day-night-${body}.png`),(await win.webContents.capturePage()).toPNG());
    }
    const result=await run('verify');
    const combat=await run('battle');
    fs.writeFileSync(path.join(dir,'day-night-combat.png'),(await win.webContents.capturePage()).toPNG());
    await run('finishBattle');result.combat=combat;
    fs.writeFileSync(path.join(dir,'day-night-checks.json'),JSON.stringify({views,result,errors},null,2));
    console.log(JSON.stringify({views:views.map(v=>({place:v.place,label:v.label,body:v.body,render:v.render,frameMedianMs:v.frameMedianMs,frameP95Ms:v.frameP95Ms})),checks:result.checks,combat:result.combat,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--camera-cost-checks')){
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/camera-cost-smoke.js').then(m=>m.compareCamera(window.__EXPLORATION__))`);
    fs.writeFileSync(path.join(dir,'camera-cost-checks.json'),JSON.stringify({...result,errors},null,2));console.log(JSON.stringify({...result,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--war-resource-checks')){
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/war-resource-smoke.js').then(m=>m.resources())`);
    fs.writeFileSync(path.join(dir,'war-resource-checks.json'),JSON.stringify({...result,errors},null,2));console.log(JSON.stringify({...result,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--campaign-wait-checks')){
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-journey-smoke.js').then(m=>m.waitFixture(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`);
    fs.writeFileSync(path.join(dir,'campaign-wait.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'campaign-wait.json'),JSON.stringify({result,errors},null,2));console.log(JSON.stringify({result,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--lookout-performance-checks')){
    const results=[],label=process.argv.includes('--profile-before')?'before':'after';
    for(const method of ['river','ambron','pyra','north']){
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-performance-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`));
      fs.writeFileSync(path.join(dir,'lookout-performance-'+label+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'lookout-performance-'+label+'.json'),JSON.stringify({results,errors},null,2));
    console.log(JSON.stringify({results:results.map(r=>({name:r.name,readyMs:r.readyMs,calls:r.render.calls,triangles:r.render.triangles,cpuMs:r.cpuMs,frameMs:r.frameMs})),errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--lookout-landscape-checks')){
    const results=[];
    for(const method of ['river','east','south','pyra','west','north','freeEast','lifecycle']){
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-landscape-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`));
      fs.writeFileSync(path.join(dir,'lookout-landscape-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      if(['east','south','pyra','west'].includes(method)){
        await win.webContents.executeJavaScript(`window.__EXPLORATION__.testWorld.testLookoutReference(true).then(()=>window.__EXPLORATION__.renderStats())`);
        await new Promise(r=>setTimeout(r,500));
        const refImage=await win.webContents.capturePage();
        fs.writeFileSync(path.join(dir,'lookout-reference-'+method+'.png'),refImage.toPNG());
        const actual=nativeImage.createFromPath(path.join(dir,'lookout-landscape-'+method+'.png'));
        const first=actual.toBitmap(),second=refImage.toBitmap();let delta=0,changed=0,pixels=0;
        const {width,height}=actual.getSize();
        for(let y=160;y<Math.min(height-160,520);y++)for(let x=0;x<width;x++){
          if(method==='east'?x>width*.64:x>width*.37&&x<width*.64)continue;
          const k=(y*width+x)*4;let max=0;for(let c=0;c<3;c++){const d=Math.abs(first[k+c]-second[k+c]);delta+=d;max=Math.max(max,d);}pixels++;if(max>12)changed++;
        }
        results.at(-1).referenceComparison={meanChannelDifference:delta/(pixels*3),changedOver12Percent:changed/pixels*100,pixels};
        await win.webContents.executeJavaScript(`window.__EXPLORATION__.testWorld.testLookoutReference(false).then(()=>window.__EXPLORATION__.renderStats())`);
      }
    }
    if(interceptionStore.handle('get','azhora-road-checkpoint-v1').value)throw Error('Lookout landscape check wrote the normal save');
    fs.writeFileSync(path.join(dir,'lookout-landscape.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results:results.map(r=>({name:r.name,render:r.render,comparison:r.referenceComparison})),errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--lookout-life-checks')){
    const results=[];
    for(const method of ['conclusion','pigeons','flight','archive','descent','bear','mayor','priest','residents','returnLookout']){
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-life-smoke.js').then(m=>m.${method}(window.__EXPLORATION__)).catch(e=>{console.error(e.stack);throw e;})`));
      fs.writeFileSync(path.join(dir,'lookout-life-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      if(method==='pigeons'){
        for(const [w,h]of [[1024,600],[390,844]]){
          win.setContentSize(w,h);await new Promise(r=>setTimeout(r,250));
          results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-life-smoke.js').then(m=>m.compact(window.__EXPLORATION__))`));
          fs.writeFileSync(path.join(dir,`lookout-life-${w}x${h}.png`),(await win.webContents.capturePage()).toPNG());
        }
        win.setContentSize(1280,720);await new Promise(r=>setTimeout(r,250));
      }
      console.log('EXPLORATION_CHECK '+method);
    }
    if(interceptionStore.handle('get','azhora-road-checkpoint-v1').value)throw Error('Lookout life check wrote a normal save');
    fs.writeFileSync(path.join(dir,'lookout-life.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--lookout-tour-checks')){
    const results=[];
    const tour=async(method,...args)=>win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-tour-smoke.js').then(m=>m.${method}(window.__EXPLORATION__,...${JSON.stringify(args)})).catch(e=>{console.error(e.stack);throw e;})`);
    if(process.argv.includes('--chart-only')){
      results.push(await tour('quickChart'));fs.writeFileSync(path.join(dir,'lookout-chart-expanded.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'lookout-chart.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));app.exit(errors.length?1:0);return true;
    }
    for(const method of ['river','chartBefore','impact','ambron','chartAfter']){results.push(await tour(method));fs.writeFileSync(path.join(dir,'lookout-tour-'+method+'.png'),(await win.webContents.capturePage()).toPNG());if(method==='chartBefore')await tour('returnToReview');if(method==='chartAfter')await tour('resumeTour');}
    const regionCount=await tour('regionCount');
    for(let i=0;i<regionCount;i++){const r=await tour('region',i);results.push(r);fs.writeFileSync(path.join(dir,'lookout-tour-'+r.view+'.png'),(await win.webContents.capturePage()).toPNG());}
    results.push(await tour('navigation'));
    for(const [w,h]of [[1024,600],[390,844]]){win.setContentSize(w,h);await new Promise(r=>setTimeout(r,250));results.push(await tour('compact'));fs.writeFileSync(path.join(dir,`lookout-tour-${w}x${h}.png`),(await win.webContents.capturePage()).toPNG());}
    results.push(await tour('complete'));
    if(interceptionStore.handle('get','azhora-road-checkpoint-v1').value)throw Error('Tour check wrote a normal save');
    fs.writeFileSync(path.join(dir,'lookout-tour.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--lookout-preview-checks')){
    const results=[];
    for(const method of ['river','east','complete']){
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-preview-smoke.js').then(m=>m.${method}(window.__EXPLORATION__))`));
      await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-preview-smoke.js').then(m=>m.paint(window.__EXPLORATION__))`);fs.writeFileSync(path.join(dir,'lookout-preview-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    if(interceptionStore.handle('get','azhora-road-checkpoint-v1').value)throw Error('Lookout preview wrote the normal save');
    fs.writeFileSync(path.join(dir,'lookout-preview.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&(process.argv.includes('--autoplay-realtime-checks')||process.argv.includes('--autoplay-resilience-checks'))){
    const recovery=process.argv.includes('--autoplay-resilience-checks');
    if(recovery){
      await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-loading-smoke.js').then(m=>m.waitForDoor(window.__EXPLORATION__))`);
      win.webContents.sendInputEvent({type:'keyDown',keyCode:'P'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'P'});
      const stopped=await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-loading-smoke.js').then(m=>m.outsidePaused(window.__EXPLORATION__))`);
      fs.writeFileSync(path.join(dir,'autoplay-loading-paused.json'),JSON.stringify(stopped,null,2));
      fs.writeFileSync(path.join(dir,'autoplay-loading-paused.png'),(await win.webContents.capturePage()).toPNG());
      win.webContents.sendInputEvent({type:'keyDown',keyCode:'P'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'P'});
    }
    win.webContents.sendInputEvent({type:'mouseDown',x:600,y:300,button:'left',clickCount:1});win.webContents.sendInputEvent({type:'mouseUp',x:600,y:300,button:'left',clickCount:1});
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'F2'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'F2'});
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-realtime-smoke.js').then(m=>m.watch(window.__EXPLORATION__,{full:${process.argv.includes('--full-campaign')}}))`);
    fs.writeFileSync(path.join(dir,'autoplay-realtime'+(recovery?'-recovery':'')+(process.argv.includes('--full-campaign')?'-full-'+(process.argv.includes('--east-side')?'east':'west'):'')+'.json'),JSON.stringify({result,errors},null,2));
    fs.writeFileSync(path.join(dir,'autoplay-realtime'+(recovery?'-recovery':'')+(process.argv.includes('--full-campaign')?'-full-'+(process.argv.includes('--east-side')?'east':'west'):'')+'.png'),(await win.webContents.capturePage()).toPNG());console.log(JSON.stringify({result,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--autoplay-modal-checks')){
    await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-modal-smoke.js').then(m=>m.ready(window.__EXPLORATION__))`);
    for(const [key,method]of [['P','paused'],['P','resumed'],['button:Enter','paused'],['button:Space','resumed'],['Enter','continued'],['P','resumedBriefing']]){
      const buttonKey=key.startsWith('button:'),inputKey=buttonKey?key.slice(7):key;
      await win.webContents.executeJavaScript(buttonKey?`document.getElementById('world-autoplay').focus()`:`document.getElementById('world-skirmish-continue')?.focus()`);
      win.webContents.sendInputEvent({type:'keyDown',keyCode:inputKey});win.webContents.sendInputEvent({type:'keyUp',keyCode:inputKey});
      await new Promise(r=>setTimeout(r,100));
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-modal-smoke.js').then(m=>m.${method}(window.__EXPLORATION__))`);
      if(result)fs.writeFileSync(path.join(dir,'autoplay-modal.json'),JSON.stringify({result,errors},null,2));
      if(method==='paused')for(const [width,height] of [[1280,720],[1024,600],[390,844],[844,390]]){
        win.setContentSize(width,height);await new Promise(r=>setTimeout(r,150));
        fs.writeFileSync(path.join(dir,`autoplay-modal-${width}x${height}.png`),(await win.webContents.capturePage()).toPNG());
        await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-modal-smoke.js').then(m=>m.layout())`);
      }

    }
    await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-modal-smoke.js').then(m=>m.finalResult(window.__EXPLORATION__))`);
    for(const [key,method]of [['Enter','finalContinued'],['P','resumedCampaign']]){
      if(key==='Enter')await win.webContents.executeJavaScript(`document.getElementById('world-skirmish-continue').focus()`);
      win.webContents.sendInputEvent({type:'keyDown',keyCode:key});win.webContents.sendInputEvent({type:'keyUp',keyCode:key});
      await new Promise(r=>setTimeout(r,100));
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-modal-smoke.js').then(m=>m.${method}(window.__EXPLORATION__))`);
      fs.writeFileSync(path.join(dir,'autoplay-final-handoff-'+method+'.json'),JSON.stringify({result,errors},null,2));
    }
    fs.writeFileSync(path.join(dir,'autoplay-final-handoff.png'),(await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-modal-smoke.js').then(m=>m.legacyResult(window.__EXPLORATION__))`);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'P'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'P'});
    await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-modal-smoke.js').then(m=>m.legacyStopped(window.__EXPLORATION__))`);
    fs.writeFileSync(path.join(dir,'autoplay-modal.png'),(await win.webContents.capturePage()).toPNG());
    if(interceptionStore.handle('get','azhora-road-checkpoint-v1').value)throw Error('Rehearsal touched the normal native save');
    console.log('EXPLORATION_CHECK Native modal pause, resume and manual Continue passed');app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--autoplay-takeover-checks')){
    await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-takeover-smoke.js').then(m=>m.ready(window.__EXPLORATION__))`);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'P'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'P'});
    await new Promise(r=>setTimeout(r,100));
    await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-takeover-smoke.js').then(m=>m.paused(window.__EXPLORATION__))`);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'P'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'P'});
    await new Promise(r=>setTimeout(r,100));
    await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-takeover-smoke.js').then(m=>m.resumed(window.__EXPLORATION__))`);
    win.webContents.sendInputEvent({type:'keyDown',keyCode:'P'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'P'});
    await new Promise(r=>setTimeout(r,100));
    const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/autoplay-takeover-smoke.js').then(m=>m.verify(window.__EXPLORATION__))`);
    if(interceptionStore.handle('get','azhora-road-checkpoint-v1').value)throw Error('Rehearsal touched the normal native save');
    await win.webContents.executeJavaScript(`window.__EXPLORATION__.pause();document.getElementById('return-start').click()`);
    await new Promise((resolve,reject)=>{let tries=0;const check=async()=>{try{if(await win.webContents.executeJavaScript(`!document.getElementById('start-screen')?.hidden&&!new URL(location.href).searchParams.has('autoplay')&&document.querySelectorAll('#start-screen [data-watch-war]').length===2`))return resolve();}catch{}if(tries++>100)return reject(Error('Rehearsal did not return to its menu'));setTimeout(check,100);};check();});
    await win.webContents.executeJavaScript(`document.querySelector('#start-screen [data-watch-war]').closest('article').scrollIntoView({block:'center'});new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`);
    fs.writeFileSync(path.join(dir,'autoplay-menu.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'autoplay-takeover.json'),JSON.stringify({result,errors},null,2));console.log(JSON.stringify({result,errors}));app.exit(errors.length?1:0);return true;
  }
  if(warTest&&process.argv.includes('--lookout-checks')){
      const results=[];
      for(const method of ['settled','river','politics','east','complete']){
        results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/lookout-panorama-smoke.js').then(m=>m.${method}(window.__EXPLORATION__))`));
        fs.writeFileSync(path.join(dir,'lookout-'+method+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      const stats=await win.webContents.executeJavaScript('JSON.parse(JSON.stringify({state:window.__EXPLORATION__.state(),world:window.__EXPLORATION__.tower.state(),render:window.__EXPLORATION__.renderStats()}))');
      fs.writeFileSync(path.join(dir,'lookout-checks.json'),JSON.stringify({results,stats,errors},null,2));console.log(JSON.stringify({stats,errors}));app.exit(errors.length?1:0);return true;
    }
    if(warTest&&process.argv.includes('--campaign-ending-checks')){
      const results=[];
      results.push(await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-ending-smoke.js').then(m=>m.strategy(window.__EXPLORATION__))`));
      fs.writeFileSync(path.join(dir,'campaign-current-strategy.png'),(await win.webContents.capturePage()).toPNG());
      await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-ending-smoke.js').then(m=>m.closeStrategy(window.__EXPLORATION__))`);
      for(const side of ['west','east',null]){
        const label=side??'unattended';
        for(const [method,arg] of [['setup',side],['council','mayor'],['council','temple'],['civilian',null],['lookout',null],['persisted',null]]){
          const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-ending-smoke.js').then(m=>m.${method}(window.__EXPLORATION__,${JSON.stringify(arg)})).catch(e=>{console.error(e.stack);throw e;})`);
          results.push({side:label,method,...result});console.log('EXPLORATION_ENDING '+JSON.stringify(results.at(-1)));
          fs.writeFileSync(path.join(dir,`ending-${label}-${method}${method==='council'?'-'+arg:''}.png`),(await win.webContents.capturePage()).toPNG());
          if(['council','civilian'].includes(method))await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-ending-smoke.js').then(m=>m.closeConversation(window.__EXPLORATION__))`);
        }
      }
      fs.writeFileSync(path.join(dir,'campaign-endings.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
    }
    if(warTest&&process.argv.includes('--campaign-autoplay-checks')){
      const side=process.argv.includes('--east-side')?'east':'west',results=[];
      for(let n=0;n<50;n++){
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-autoplay-smoke.js').then(m=>m.next(window.__EXPLORATION__,{conversationResume:${process.argv.includes('--autoplay-dialogue-checks')}}))`);
        results.push(result);console.log('EXPLORATION_WATCH '+JSON.stringify(result));
        fs.writeFileSync(path.join(dir,'autoplay-'+side+'-'+n+'.png'),(await win.webContents.capturePage()).toPNG());
        if(result.done)break;
      }
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/campaign-autoplay-smoke.js').then(m=>m.verify(window.__EXPLORATION__,${JSON.stringify(side)})).then(v=>JSON.parse(JSON.stringify(v)))`);
      fs.writeFileSync(path.join(dir,'autoplay-'+side+'.json'),JSON.stringify({results,result,errors},null,2));console.log(JSON.stringify({result,errors}));app.exit(errors.length?1:0);return true;
    }
    if(warTest&&process.argv.includes('--campaign-journey-checks')){
    const results=[],side=process.argv.includes('--east-side')?'east':'west';
    const check=async(module,method)=>{
      console.log('EXPLORATION_JOURNEY '+method);
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/${module}.js').then(m=>m.${method}(window.__EXPLORATION__,${JSON.stringify(side)})).catch(e=>{console.error(e.stack);throw e;})`);
      results.push(result);fs.writeFileSync(path.join(dir,'journey-'+side+'-'+method+'.png'),(await win.webContents.capturePage()).toPNG());return result;
    };
    for(const method of ['departure','ride','battle'])await check('first-session-smoke',method);
    for(const method of ['firstLetter','secondRide','secondBattle','secondResult','quietWait','choices','alternate'])await check('campaign-journey-smoke',method);
    fs.writeFileSync(path.join(dir,'journey-'+side+'.json'),JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  return false;
}

module.exports={checkClock};
