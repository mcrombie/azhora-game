// Plain language:
//   Play through the Yunethre and Oremindi fixtures.
// Technical role:
//   Run the selected native fixture in the isolated test window. Return true after handling a
//   check or false to continue dispatch.

const fs = require('node:fs');
const path = require('node:path');

async function checkChapters({app, win, dir, errors, oremindiTest, yunethreTest, waitReady}) {
  if(oremindiTest&&process.argv.includes('--oremindi-cinematic-checks')){
    const results=[],deadline=setTimeout(()=>{console.error('EXPLORATION_OREMINDI_CINEMATIC_TIMEOUT');app.exit(1);},600000);
    try{
      await waitReady(600000);
      for(const stage of ['column','gate','standards','messenger','complete']){
        console.log('EXPLORATION_OREMINDI_CINEMATIC_STAGE '+stage);
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/oremindi-cinematic-checks.js').then(m=>m.review(window.__EXPLORATION__,${JSON.stringify(stage)}))`);
        results.push(result);fs.writeFileSync(path.join(dir,'oremindi-cinematic-'+stage+'.png'),(await win.webContents.capturePage()).toPNG());
        fs.writeFileSync(path.join(dir,'oremindi-cinematic-checks.json'),JSON.stringify({results,errors},null,2));
      }
      console.log('EXPLORATION_OREMINDI_CINEMATIC_COMPLETE '+JSON.stringify({stages:results.length,errors}));app.exit(errors.length?1:0);return true;
    }finally{clearTimeout(deadline);}
  }
  if(oremindiTest&&process.argv.includes('--oremindi-refuge-checks')){
    const results=[],deadline=setTimeout(()=>{console.error('EXPLORATION_OREMINDI_REFUGE_TIMEOUT');app.exit(1);},600000);
    try{
      await waitReady(600000);
      for(const stage of ['tower-lake','lookout-mountains','lookout-lake','alpine-wildlife','traverse']){
        console.log('EXPLORATION_OREMINDI_REFUGE_STAGE '+stage);
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/oremindi-refuge-visual.js').then(m=>m.review(window.__EXPLORATION__,${JSON.stringify(stage)}))`);
        results.push(result);fs.writeFileSync(path.join(dir,'oremindi-refuge-'+stage+'.png'),(await win.webContents.capturePage()).toPNG());
        fs.writeFileSync(path.join(dir,'oremindi-refuge-checks.json'),JSON.stringify({results,errors},null,2));
      }
      console.log('EXPLORATION_OREMINDI_REFUGE_COMPLETE '+JSON.stringify({stages:results.length,errors}));app.exit(errors.length?1:0);return true;
    }finally{clearTimeout(deadline);}
  }
  if(oremindiTest){
    const results=[],deadline=setTimeout(()=>{fs.writeFileSync(path.join(dir,'oremindi-checks-timeout.json'),JSON.stringify({reason:'Chapter 3 review exceeded ten minutes',results,errors},null,2));console.error('EXPLORATION_OREMINDI_TIMEOUT');app.exit(1);},600000);
    try{
      await waitReady(600000);
      for(const stage of ['opening','refuge-exterior','refuge','lookout','rangers','combat-controls','combat-return','ambush-briefing','ambush-result','proof','rendezvous','battle-result','report','journal','map']){
        console.log('EXPLORATION_OREMINDI_STAGE '+stage);
        const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/oremindi-checks.js').then(m=>m.review(window.__EXPLORATION__,${JSON.stringify(stage)}))`);
        results.push(result);fs.writeFileSync(path.join(dir,'oremindi-'+stage+'.png'),(await win.webContents.capturePage()).toPNG());
        fs.writeFileSync(path.join(dir,'oremindi-checks.json'),JSON.stringify({results,errors},null,2));
      }
      const expected=await win.webContents.executeJavaScript('window.__EXPLORATION__.store.read().data');
      await win.loadURL(win.webContents.getURL());await waitReady(600000);
      const restored=await win.webContents.executeJavaScript(`import('./src/dev/checks/oremindi-checks.js').then(m=>m.restored(window.__EXPLORATION__,${JSON.stringify({chapter:expected.chapter,history:expected.history})}))`);
      fs.writeFileSync(path.join(dir,'oremindi-restored.png'),(await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(path.join(dir,'oremindi-checks.json'),JSON.stringify({results,restored,errors},null,2));
      console.log('EXPLORATION_OREMINDI_COMPLETE '+JSON.stringify({stages:results.length,restored:restored.reported,errors}));app.exit(errors.length?1:0);return true;
    }finally{clearTimeout(deadline);}
  }
  if(yunethreTest&&(process.argv.includes('--yunethre-cavalry-checks')||process.argv.includes('--yunethre-camp-checks'))){
    await waitReady();const results=[];
    const campOnly=process.argv.includes('--yunethre-camp-checks');
    for(const stage of campOnly?['camp','conversation','bane']:['camp','conversation','briefing','controls','field','result','mounted-return','campaign']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/yunethre-cavalry-smoke.js').then(m=>m.review(window.__EXPLORATION__,${JSON.stringify(stage)}))`);
      results.push(result);console.log('EXPLORATION_CAVALRY '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'yunethre-cavalry-'+stage+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,campOnly?'yunethre-camp-checks.json':'yunethre-cavalry-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(yunethreTest&&process.argv.includes('--laketown-checks')){
    await waitReady();const results=[];
    for(const stage of ['town','conversation','rowan','waterfront','fishing']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/laketown-smoke.js').then(m=>m.review(window.__EXPLORATION__,${JSON.stringify(stage)}))`);
      results.push(result);console.log('EXPLORATION_LAKETOWN '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'laketown-'+stage+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'laketown-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(yunethreTest&&process.argv.includes('--yunethre-journal-checks')){
    await waitReady();const results=[];
    for(const stage of ['initial','progress','chapter-two','chapter-one','celder']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/yunethre-journal-smoke.js').then(m=>m.review(window.__EXPLORATION__,${JSON.stringify(stage)}))`);
      results.push(result);console.log('EXPLORATION_YUNETHRE_JOURNAL '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'yunethre-journal-'+stage+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'yunethre-journal.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(yunethreTest&&process.argv.includes('--yunethre-resident-checks')){
    await waitReady();
    const result=await win.webContents.executeJavaScript("import('./src/dev/checks/yunethre-residents-smoke.js').then(m=>m.conversations(window.__EXPLORATION__))");
    fs.writeFileSync(path.join(dir,'yunethre-residents.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'yunethre-residents.json'),JSON.stringify({result,errors},null,2));
    console.log('EXPLORATION_YUNETHRE_RESIDENTS '+JSON.stringify({result,errors}));app.exit(errors.length?1:0);return true;
  }
  if(yunethreTest&&process.argv.includes('--yunethre-art-checks')){
    await waitReady();const results=[];
    for(const name of ['departure','map','town','fields','camp','celder']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/yunethre-art-smoke.js').then(m=>m.visit(window.__EXPLORATION__,${JSON.stringify(name)}))`);
      results.push(result);console.log('EXPLORATION_YUNETHRE_ART '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'yunethre-art-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir,'yunethre-art-checks.json'),JSON.stringify({results,errors},null,2));app.exit(errors.length?1:0);return true;
  }
  if(yunethreTest&&process.argv.includes('--yunethre-horse-checks')){
    await waitReady();
    const result=await win.webContents.executeJavaScript("import('./src/dev/checks/yunethre-autoplay-smoke.js').then(m=>m.horseReview(window.__EXPLORATION__))");
    fs.writeFileSync(path.join(dir,'yunethre-horse-review.png'),(await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir,'yunethre-horse-review.json'),JSON.stringify({result,errors},null,2));
    console.log('EXPLORATION_YUNETHRE_HORSE '+JSON.stringify({result,errors}));app.exit(errors.length?1:0);return true;
  }
  if(yunethreTest&&process.argv.includes('--yunethre-autoplay-checks')){
    await waitReady();const results=[];
    for(let i=0;i<50;i++){
      const result=await win.webContents.executeJavaScript("import('./src/dev/checks/yunethre-autoplay-smoke.js').then(m=>m.next(window.__EXPLORATION__))");
      results.push(result);console.log('EXPLORATION_YUNETHRE_AUTOPLAY '+JSON.stringify(result));
      fs.writeFileSync(path.join(dir,'yunethre-autoplay-checks.json'),JSON.stringify({results,errors},null,2));
      fs.writeFileSync(path.join(dir,'yunethre-autoplay-'+i+'.png'),(await win.webContents.capturePage()).toPNG());
      if(result.done){
        const horse=await win.webContents.executeJavaScript("import('./src/dev/checks/yunethre-autoplay-smoke.js').then(m=>m.horse(window.__EXPLORATION__))");
        fs.writeFileSync(path.join(dir,'yunethre-horse-summon.png'),(await win.webContents.capturePage()).toPNG());
        const savedHorse=await win.webContents.executeJavaScript("import('./src/dev/checks/yunethre-autoplay-smoke.js').then(m=>m.saveHorse(window.__EXPLORATION__))");
        await win.reload();await waitReady();
        const restored=await win.webContents.executeJavaScript("import('./src/dev/checks/yunethre-autoplay-smoke.js').then(m=>m.restored(window.__EXPLORATION__))");
        if(JSON.stringify(savedHorse)!==JSON.stringify(restored.horse))throw Error('The summoned horse changed on reload');
        fs.writeFileSync(path.join(dir,'yunethre-autoplay-checks.json'),JSON.stringify({results,horse,restored,errors},null,2));
        console.log('EXPLORATION_YUNETHRE_RESTORED '+JSON.stringify(restored));app.exit(errors.length?1:0);return true;
      }
    }
    throw Error('Chapter 2 autoplay did not finish within its milestone budget');
  }
  if(yunethreTest){
    await waitReady();const results=[];
    for(const name of ['tower','laketown','centaurs','canerd','peace','accession','handoff']){
      const result=await win.webContents.executeJavaScript(`import('./src/dev/checks/yunethre-chapter-smoke.js').then(m=>m[${JSON.stringify(name)}](window.__EXPLORATION__))`);
      results.push({name,...result});console.log('YUNETHRE '+name+' '+JSON.stringify(result));
      await win.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      fs.writeFileSync(path.join(dir,'yunethre-'+name+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    await win.reload();await waitReady();
    const restored=await win.webContents.executeJavaScript("import('./src/dev/checks/yunethre-chapter-smoke.js').then(m=>m.restored(window.__EXPLORATION__))");
    fs.writeFileSync(path.join(dir,'yunethre-checks.json'),JSON.stringify({results,restored,errors},null,2));
    console.log('YUNETHRE restored '+JSON.stringify(restored));app.exit(errors.length?1:0);return true;
  }
  return false;
}

module.exports={checkChapters};
