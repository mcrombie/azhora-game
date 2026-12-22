const assert=(v,m)=>{if(!v)throw Error(m);};
const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
const press=(code,shiftKey=false)=>{document.dispatchEvent(new KeyboardEvent('keydown',{code,shiftKey,bubbles:true,cancelable:true}));document.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));};
export async function checkFocus(a){
 window.dispatchEvent(new Event('focus'));a.practice.finish();document.querySelector('[data-combat-exercise="squad"]').click();
 const deadline=performance.now()+180000;
 const ready=()=>a.state().mode==='skirmish'&&a.practice.state().exercise==='squad'&&a.practice.state().encounter?.guards.length===3;
 while(!ready()&&performance.now()<deadline)await frame();
 const fight=()=>a.practice.state().encounter;
 assert(ready(),'Squad practice starts with all three opponents');a.look({yaw:0,pitch:.36,distance:10});
 const mana=a.sorcery.state().mana;
 for(const [code,side] of [['KeyQ',-1],['KeyE',1]]){
   const before=fight().hero;
   document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
   for(let i=0;i<4;i++)a.step(1/60);
   document.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));
   const after=fight().hero;
   assert((after.x-before.x)*side>0&&after.z<before.z,code+' moves diagonally during combat');
   assert(fight().presentation.focus.id===null&&a.sorcery.state().mana===mana,'Diagonal movement does not cast or change targets');
 }
 press('KeyT');a.step(1/60);
 let s=fight(),id=s.presentation.focus.id;assert(id!==null&&s.hero.focusId===id,'T locks a real opponent');
 assert(document.getElementById('combat-focus-toggle').getAttribute('aria-pressed')==='true','Focus toggle exposes its state');
 a.hold('KeyD',true);for(let i=0;i<30;i++)a.step(1/60);a.hold('KeyD',false);s=fight();
 const g=s.guards.find(g=>g.id===id),expected=Math.atan2(g.x-s.hero.x,g.z-s.hero.z);
 assert(Math.abs(Math.atan2(Math.sin(s.hero.heading-expected),Math.cos(s.hero.heading-expected)))<.08,'Strafing keeps Teresod facing his selected opponent');
 const screen=p=>a.project({x:p.x,y:a.testWorld.heightAt(p.x,p.z)+1,z:p.z});
 for(const p of [s.hero,g]){const q=screen(p);assert(Math.abs(q.x)<.85&&Math.abs(q.y)<.85&&q.z<1,'Hero and focused enemy stay comfortably in camera frame');}
 press('KeyT',true);a.step(1/60);assert(fight().presentation.focus.id!==id&&fight().presentation.focus.id!==null,'Shift+T cycles to another visible opponent');
 const visited=new Set([id,fight().presentation.focus.id]);press('KeyT',true);a.step(1/60);visited.add(fight().presentation.focus.id);assert(visited.size===3,'Cycling reaches all three opponents without bouncing between two');
 const locked=fight().presentation.focus.id;a.look({yaw:a.state().camera.yaw+.65});for(let i=0;i<15;i++)a.step(1/60);
 assert(fight().presentation.focus.id===locked&&fight().presentation.focus.manual,'Manual look temporarily overrides the camera without losing focus');
 const manualYaw=a.state().camera.yaw;for(let i=0;i<20;i++)a.step(1/60);assert(a.state().camera.yaw===manualYaw,'Automatic follow does not fight a recent manual look');
 press('KeyT');a.step(1/60);assert(fight().hero.focusId===null,'T releases focus');
 a.soundtrack.unlock();a.soundtrack.refresh();assert(a.soundtrack.state().cue==='battle','Active combat selects battle music');
 press('KeyT');a.step(1/60);const clock=fight().time;press('KeyH');press('KeyT',true);for(let i=0;i<30;i++)a.step(1/60);assert(fight().time===clock,'Help still freezes combat with a target locked');
 a.soundtrack.refresh();assert(fight().presentation.helpOpen&&a.soundtrack.state().cue===null,'Combat Help pauses the soundtrack as well as the fight');
 press('Escape');a.soundtrack.refresh();assert(!fight().presentation.helpOpen&&a.soundtrack.state().cue==='battle','Closing Help restores the combat score');
 document.getElementById('world-skirmish-retry').click();assert(fight().presentation.focus.id===null,'Retry resets focus without leaking the old target UI');
 assert(document.querySelectorAll('#combat-focus').length===1,'A single focus UI exists after retry');
 press('KeyT');for(let i=0;i<8;i++)a.step(1/60);window.dispatchEvent(new Event('blur'));await frame();
 assert(!a.state().frameErrors.length,'No targeting or camera renderer errors');
 return {checks:['T locks; Shift+T cycles; T releases','Strafing faces chosen opponent','Both fighters stay in camera frame','Manual look overrides camera without dropping target','Help freezes targeting and combat','Combat music pauses for Help and resumes on closing','Retry resets focus and disposes previous UI','No renderer errors'],focus:fight().presentation.focus};
}
