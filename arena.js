export function createArenaClient(base,project,version) {
  const request = async (path, {data,key} = {}) => {
    const headers = {};
    if (data) headers['Content-Type']='application/json';
    if (key) headers.Authorization='Bearer '+key;
    let response;
    try { response=await fetch(new URL('v1/'+path,base),{method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined,credentials:'omit',signal:AbortSignal.timeout(12000)}); }
    catch { throw Error('Arena could not connect. Check your connection and try again.'); }
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw Error(result.error||'Arena temporarily could not complete this request.');
    return result;
  };
  return {
    submit:(data,key)=>request('feedback',{data:{...data,project,version},key}),
    createProfile:username=>request('profiles',{data:{username}}),
    profile:key=>request('profiles/me',{key}),
    mine:key=>request('feedback/mine',{key}),
    reviews:params=>request('reviews?'+new URLSearchParams({project,...params})),
    votes:()=>request('votes'),
    vote:(data,key)=>request('votes',{data,key})
  };
}

function mountArena(root){
  const $=id=>document.getElementById(id);
  const api=createArenaClient(root.dataset.api,root.dataset.project,root.dataset.version);
  const dialog=$('arena');
  const panel=$('arena-content');
  const status=$('arena-status');
  const labels={design:'Visual design',usability:'Ease of use',functionality:'Functionality',performance:'Performance',accuracy:'Information accuracy',mobile:'Mobile experience',satisfaction:'Overall satisfaction'};
  const axisLabels={overall:'Overall preference',design:'Visual design',usability:'Ease of use',features:'Features',research:'Research depth',accuracy:'Information accuracy',performance:'Performance',mobile:'Mobile experience'};
  const projectNames={switchyard:'Switchyard',patchbay:'Patchbay'};
  const titles={share:'Share feedback',review:'Leave a review',bug:'Report a bug',feature:'Suggest a feature',correction:'Report outdated information',security:'Private security report',reviews:'Community reviews',votes:'Vote & compare',profile:'Reviewer profile',privacy:'Community privacy'};
  const options=object=>Object.entries(object).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
  const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
  const get=key=>{try{return localStorage.getItem('hiprex-arena-'+key)||'';}catch{return '';}};
  const put=(key,value)=>{try{localStorage.setItem('hiprex-arena-'+key,value);}catch{}};
  let key=get('reviewer');
  let voter=get('voter');
  if(!/^[a-f0-9]{64}$/.test(voter)){
    voter=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');put('voter',voter);
  }
  let current=0;
  let mode;
  let returnTo;
  function message(text){status.textContent=text;}
  async function act(form,execute,done) {
    const turn=current;
    const button=form.querySelector('button[type=submit]');
    const data=new FormData(form);
    button.disabled=true;message('Working…');
    try{const result=await execute(data);if(turn===current)await done(result);}
    catch(error){if(turn===current)message(error.message);}
    finally{button.disabled=false;}
  }
  function bind(execute,done){
    const form=panel.querySelector('form');
    form.addEventListener('submit',event=>{event.preventDefault();act(form,execute,done);});
  }
  function feedback(){
    const review=mode==='review';
    const security=mode==='security';
    const rating=review?'<fieldset><legend>Overall rating</legend><div class="arena-stars">'+[1,2,3,4,5].map(n=>'<label><input required name="rating" type="radio" value="'+n+'"><span aria-hidden="true">★</span><span class="sr">'+n+' stars</span></label>').join('')+'</div></fieldset><details><summary>Optional category ratings</summary><div class="arena-fields">'+Object.entries(labels).map(([key,title])=>'<label>'+title+'<select name="category-'+key+'"><option value="">Skip</option>'+[1,2,3,4,5].map(n=>'<option>'+n+'</option>').join('')+'</select></label>').join('')+'</div></details>':'';
    panel.innerHTML='<form>'+rating+'<label>'+ (review?'Your comments (optional)':'Describe the issue or idea') +'<textarea name="text" maxlength="6000" '+(review?'':'required')+' rows="5"></textarea></label>'
      +'<label>Visibility <select name="visibility" '+(security?'disabled':'')+'><option value="private">Private to Hiprex Labs</option>'+(security?'':'<option value="public">Public after moderation, with reviewer name</option><option value="anonymous">Public after moderation, no reviewer name</option>')+'</select></label>'
      +'<p class="arena-note">Only approved public submissions can appear in reviews. Contact stays private. Avoid sharing sensitive details unless needed.</p>'
      +'<label>Contact for follow-up (optional)<input name="contact" maxlength="200" autocomplete="off"></label>'
      +'<div hidden><label>Company<input name="company" tabindex="-1" autocomplete="off"></label></div>'
      +'<button class="primary" type="submit">Send to Hiprex Labs</button></form>';
    bind(data=>api.submit({type:mode,text:data.get('text'),contact:data.get('contact'),visibility:security?'private':data.get('visibility'),
      page:location.pathname.replace(/\/$/,'')+'/'+(/^#(map|directory|compare|workbench|evidence)(?:[?]|$)/.exec(location.hash)?.[1] || ''),rating:data.get('rating')?Number(data.get('rating')):null,categories:Object.fromEntries(Object.keys(labels).filter(x=>data.get('category-'+x)).map(x=>[x,Number(data.get('category-'+x))])),company:data.get('company')},key),
      result=>{panel.replaceChildren(el('p',result.visibility==='private'?'Your submission was received privately.':'Your submission was received and is awaiting moderation.'),el('p','Reference '+result.id));message('Submission received.');});
  }
  function meter(label,value,max){
    const div=el('div');div.className='arena-meter';
    const progress=el('progress');progress.max=max||1;progress.value=value;progress.setAttribute('aria-label',label);
    div.append(el('span',label),progress);return div;
  }
  async function showReviews(){
    panel.innerHTML='<form class="arena-fields"><label>Rating<select name="rating"><option value="">Any</option>'+[5,4,3,2,1].map(n=>'<option>'+n+'</option>').join('')+'</select></label><label>Type<select name="type"><option value="">All</option>'+options({review:'Review',bug:'Bug',feature:'Feature',correction:'Correction'})+'</select></label><label>Release<input name="version" placeholder="All releases"></label><label>Order<select name="sort">'+options({recent:'Most recent',highest:'Highest rating',lowest:'Lowest rating'})+'</select></label><button type="submit">Apply filters</button></form><section id="arena-reviews" aria-label="Review results"></section>';
    function render(data){
      message('');
      const out=$('arena-reviews');
      out.replaceChildren(el('h3',data.total ? data.average.toFixed(1)+' / 5 · '+data.total+' approved reviews':'No approved reviews yet'));
      if(data.total) for(const bin of data.distribution) out.append(meter(bin.rating+(bin.rating===1?' star · ':' stars · ')+bin.count,bin.count,data.total));
      for(const [key,value] of Object.entries(data.categories)) out.append(el('p',labels[key]+' · '+value.average.toFixed(1)+' / 5 ('+value.count+')'));
      if(data.themes.length) out.append(el('p','Themes in '+data.analysisSample+' recent approved submissions: '+data.themes.map(t=>t.name+' ('+t.count+')').join(', ')));
      if(data.trend.length) out.append(el('p','Monthly ratings: '+data.trend.map(t=>t.month+' '+t.average.toFixed(1)+' / 5 ('+t.count+')').join(' · ')));
      if(!data.rows.length){const button=el('button','Leave the first review');button.onclick=()=>open('review');out.append(el('p','Share what worked and what could improve.'),button);}
      for(const row of data.rows){
        const article=el('article');
        article.append(el('h4',(row.author||'Anonymous')+' · '+row.type+(row.rating?' · '+row.rating+'/5':'')),el('p',row.body||'Star rating only'),el('small',row.version+' · '+row.created_at+(row.resolved_version?' · Resolved in '+row.resolved_version:'')));
        out.append(article);
      }
    }
    bind(data=>api.reviews(Object.fromEntries(data)),render);
    const turn=current;message('Loading reviews…');
    const data=await api.reviews({});
    if(turn===current)render(data);
  }
  async function showVotes(){
    message('Loading votes…');
    const turn=current;
    const data=await api.votes();
    if(turn!==current)return;
    message('');
    panel.innerHTML='<p id="arena-versions"></p><form><div class="arena-fields"><label>Category<select name="axis">'+options(axisLabels)+'</select></label><label>Preferred project<select name="choice">'+options(projectNames)+'</select></label></div><label>Why? (optional, private)<textarea name="explanation" rows="2" maxlength="1000"></textarea></label><button class="primary" type="submit">Cast vote</button></form><p class="arena-note">Results count ballots from reviewer profiles and browsers. A browser vote does not identify a unique person.</p><div id="arena-vote-chart"></div>';
    $('arena-versions').textContent=Object.entries(data.releases).map(([p,v])=>projectNames[p]+' · '+v).join(' vs ');
    const form=panel.querySelector('form');
    const axis=form.elements.axis;
    const chart=$('arena-vote-chart');
    const render=()=>{
      const rows=data.counts.filter(r=>r.axis===axis.value);
      const total=rows.reduce((n,r)=>n+r.count,0);
      chart.replaceChildren(el('h3',axisLabels[axis.value]+' · '+total+' votes'));
      if(!total)chart.append(el('p','No votes yet in this category.'));
      for(const [id,title] of Object.entries(projectNames)){
        const row=rows.find(v=>v.choice===id);
        const count=row?.count||0;
        chart.append(meter(title+' · '+count+(count===1?' vote (':' votes (')+(total?Math.round(count/total*100):0)+'%) · '+(row?.profile_count||0)+' profile votes',count,total));
      }
    };
    axis.onchange=render;render();
    bind(fields=>api.vote({...Object.fromEntries(fields),voterKey:voter,release:data.release},key),async()=>{await showVotes();if(turn===current)message('Vote recorded.');});
  }
  async function showProfile(){
    panel.innerHTML='<p>Profiles are optional. A recovery key proves ownership of your username. Keep it private.</p><form><label>Claim a username<input name="username" minlength="3" maxlength="24" required></label><button type="submit">Create reviewer profile</button></form><form id="arena-restore"><label>Restore with recovery key<input name="recovery" type="password" maxlength="64" required></label><button type="submit">Restore profile</button></form><div id="arena-profile-info"></div>';
    const info=$('arena-profile-info');
    async function signedIn(token,recovery=false){
      const turn=current;
      const [reviewer,history]=await Promise.all([api.profile(token),api.mine(token)]);
      if(turn!==current)return;
      key=token;put('reviewer',token);
      info.replaceChildren(el('p','Signed in as '+reviewer.username+'.'));
      if(recovery){
        const input=Object.assign(el('input'),{value:token,readOnly:true});
        const label=el('label','Save this recovery key');label.append(input);info.append(label);
      }
      const leave=el('button','Forget profile on this browser');leave.onclick=()=>{key='';put('reviewer','');showProfile();};
      info.append(leave,el('h3','Your submissions'));
      for(const row of history.rows) info.append(el('p',row.type+' · '+row.version+' · '+row.status+' · '+row.id));
    }
    bind(data=>api.createProfile(data.get('username')),r=>signedIn(r.recoveryKey,true));
    const restore=$('arena-restore');restore.onsubmit=e=>{e.preventDefault();act(restore,async data=>data.get('recovery'),token=>signedIn(token));};
    if(key) await signedIn(key);
  }
  const feedbackOptions = [
    ['review','Rate your experience and tell us what worked.','<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>'],
    ['bug','Tell us what broke and how to reproduce it.','<rect x="7" y="6" width="10" height="14" rx="5"/><path d="M9 3l2 3m4-3-2 3M4 10l3 2m10 0 3-2M4 17l3-2m10 0 3 2M12 11v9"/>'],
    ['feature','Describe what you’d like Switchyard to do.','<path d="M9 18h6m-5 3h4m-5-6c0-2-3-3-3-7a6 6 0 1 1 12 0c0 4-3 5-3 7H9Z"/>'],
    ['correction','Flag a stale entry, claim, or source.','<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 13h8m-8 4h5"/>'],
    ['security','Report a vulnerability privately to Hiprex Labs.','<path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z"/><rect x="9.5" y="10" width="5" height="5" rx="1"/><path d="M11 10V8a1 1 0 0 1 2 0v2"/>']
  ];
  const back=$('arena-back');
  let lastOption;
  function showFeedbackMenu(){
    const list=el('div');
    list.className='arena-menu';
    for(const [id,description,icon] of feedbackOptions){
      const button=el('button');
      button.type='button';
      button.className='arena-option';
      button.dataset.feedbackOption=id;
      button.innerHTML='<span class="arena-option-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+icon+'</svg></span>';
      const text=el('span');
      text.append(el('strong',titles[id]),el('small',description));
      const arrow=el('span','›');
      arrow.setAttribute('aria-hidden','true');
      button.append(text,arrow);
      button.onclick=()=>{lastOption=id;open(id);};
      list.append(button);
    }
    panel.append(list);
  }
  function transitionPanel(){
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      panel.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:140,easing:'ease-out'});
  }
  async function open(next,opener,restoreOption=false){
    current++;const turn=current;mode=next;
    if(opener){returnTo=opener;lastOption=undefined;}
    $('arena-title').textContent=titles[next];
    message('');
    if(!dialog.open)dialog.showModal();
    panel.replaceChildren();
    back.hidden=!feedbackOptions.some(([id])=>id===next);
    dialog.scrollTop=0;
    $('arena-title').focus({preventScroll:true});
    transitionPanel();
    try{
      if(next==='share'){
        showFeedbackMenu();
        if(restoreOption && lastOption) panel.querySelector('[data-feedback-option="'+lastOption+'"]')?.focus();
      }else if(next==='reviews')await showReviews();
      else if(next==='votes')await showVotes();
      else if(next==='profile')await showProfile();
      else if(next==='privacy'){
        panel.append(el('p','Hiprex Labs stores your submission, page and release, and optional rating and contact in Cloudflare D1. Only approved public submissions display publicly. Private and security reports stay restricted to authorized administrators.'),
          el('p','Feedback and private voting explanations are retained for up to 365 days, subject to daily cleanup. Vote counts and pseudonymous ballot keys are kept by release. Reviewer names are reserved until removed by an administrator.'),
          el('p','A pseudonymous rate-limit key derived from your network address expires within 30 minutes and is cleaned up daily. This browser retains its voting key and any reviewer recovery key you choose to use.'),
          el('p','To request deletion, send a private report with your original receipt reference. Administrators may need to verify ownership.'));
      }
      else feedback();
    }catch(error){if(turn===current)message(error.message);}
  }
  back.onclick=()=>open('share',null,true);
  $('arena-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{current++;returnTo?.focus();returnTo=null;});
  for(const button of document.querySelectorAll('[data-arena]')) button.onclick=()=>open(button.dataset.arena,dialog.open?null:button);
}
const root=document.querySelector('[data-arena-root]');
if(root?.dataset.api) mountArena(root);
