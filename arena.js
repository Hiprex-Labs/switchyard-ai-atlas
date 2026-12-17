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
    votes:release=>request('votes'+(release?'?'+new URLSearchParams({release}):'')),
    myVotes:(voterKey,key)=>request('votes/mine',{data:{voterKey},key}),
    manageVote:(action,data,key)=>request('votes/'+action,{data,key}),
    claimVotes:(data,key)=>request('votes/claim',{data,key}),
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
  // A retry of unchanged content reuses its id, so a submission whose answer was lost is stored once. Memory only.
  let sent;
  const withRetryId=(body,key)=>{
    const sig=JSON.stringify([body,!!key]);
    if(sent?.sig!==sig) sent={sig,id:crypto.randomUUID()};
    return {...body,clientId:sent.id};
  };
  function feedback(){
    const review=mode==='review';
    const security=mode==='security';
    const stars='<span>★</span>'.repeat(5);
    const rating=review?'<fieldset><legend>Overall rating</legend><div class="arena-star-rating"><div class="arena-star-art" aria-hidden="true"><div class="arena-star-row">'+stars+'</div><div class="arena-star-row arena-star-fill">'+stars+'</div></div><input id="arena-rating" name="rating" type="range" min="0" max="5" step="0.5" value="0" aria-label="Overall rating" aria-describedby="arena-rating-hint"></div><output id="arena-rating-hint" for="arena-rating">Choose a rating from half a star to five.</output></fieldset><details><summary>Optional category ratings</summary><div class="arena-fields">'+Object.entries(labels).map(([key,title])=>'<label>'+title+'<select name="category-'+key+'"><option value="">Skip</option>'+[1,2,3,4,5].map(n=>'<option>'+n+'</option>').join('')+'</select></label>').join('')+'</div></details>':'';
    panel.innerHTML='<form>'+rating+'<label>'+ (review?'Your comments (optional)':'Describe the issue or idea') +'<textarea name="text" maxlength="6000" '+(review?'':'required')+' rows="5"></textarea></label>'
      +'<label>Visibility <select name="visibility" '+(security?'disabled':'')+'><option value="private">Private to Hiprex Labs</option>'+(security?'':'<option value="public">Public after moderation, with reviewer name</option><option value="anonymous">Public after moderation, no reviewer name</option>')+'</select></label>'
      +'<p class="arena-note">Only approved public submissions can appear in reviews. Contact stays private. Avoid sharing sensitive details unless needed.</p>'
      +'<label>Contact for follow-up (optional)<input name="contact" maxlength="200" autocomplete="off"></label>'
      +'<div hidden><label>Company<input name="company" tabindex="-1" autocomplete="off"></label></div>'
      +'<button class="primary" type="submit">Send to Hiprex Labs</button></form>';
    if(review){
      const input=$('arena-rating');
      const update=()=>{
        const value=Number(input.value);
        panel.querySelector('.arena-star-fill').style.clipPath='inset(0 '+(100-value*20)+'% 0 0)';
        $('arena-rating-hint').textContent=value ? value+' out of 5 stars' : 'Choose a rating from half a star to five.';
        input.setAttribute('aria-valuetext',value ? value+' out of 5 stars' : 'No rating selected');
        input.setCustomValidity(value ? '' : 'Choose at least half a star.');
      };
      let pointerStart;
      let dragging=false;
      const setRating=(event,whole)=>{
        const rect=input.getBoundingClientRect();
        const fraction=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
        input.value=String(whole?Math.min(5,Math.floor(fraction*5)+1):Math.max(.5,Math.round(fraction*10)/2));
        update();
      };
      input.addEventListener('input',update);
      input.addEventListener('pointerdown',event=>{
        if(event.button!==0) return;
        event.preventDefault();
        input.focus();
        input.setPointerCapture(event.pointerId);
        pointerStart=event.clientX;
        dragging=false;
      });
      input.addEventListener('pointermove',event=>{
        if(!input.hasPointerCapture(event.pointerId)) return;
        dragging ||= Math.abs(event.clientX-pointerStart)>=5;
        if(dragging)setRating(event,false);
      });
      input.addEventListener('pointerup',event=>{
        if(input.hasPointerCapture(event.pointerId))setRating(event,!dragging);
      });
      update();
    }
    bind(data=>api.submit(withRetryId({type:mode,text:data.get('text'),contact:data.get('contact'),visibility:security?'private':data.get('visibility'),
      page:location.pathname.replace(/\/$/,'')+'/'+(/^#(map|directory|compare|workbench|evidence)(?:[?]|$)/.exec(location.hash)?.[1] || ''),rating:data.get('rating')?Number(data.get('rating')):null,categories:Object.fromEntries(Object.keys(labels).filter(x=>data.get('category-'+x)).map(x=>[x,Number(data.get('category-'+x))])),company:data.get('company')},key),key),
      result=>{panel.replaceChildren(el('p',result.visibility==='private'?'Your submission was received privately.':'Your submission was received and is awaiting moderation.'),el('p','Reference '+result.id));message('Submission received.');});
  }
  function meter(label,value,max){
    const div=el('div');div.className='arena-meter';
    const progress=el('progress');progress.max=max||1;progress.value=value;progress.setAttribute('aria-label',label);
    div.append(el('span',label),progress);return div;
  }
  async function showReviews(){
    panel.innerHTML='<form class="arena-fields"><label>Rating<select name="rating"><option value="">Any</option>'+Array.from({length:10},(_,i)=>(10-i)/2).map(n=>'<option>'+n+'</option>').join('')+'</select></label><label>Type<select name="type"><option value="">All</option>'+options({review:'Review',bug:'Bug',feature:'Feature',correction:'Correction'})+'</select></label><label>Release<input name="version" placeholder="All releases"></label><label>Order<select name="sort">'+options({recent:'Most recent',highest:'Highest rating',lowest:'Lowest rating'})+'</select></label><button type="submit">Apply filters</button></form><section id="arena-reviews" aria-label="Review results"></section>';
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
  let voteView=0;
  async function showVotes({requested,activeAxis,notice=''}={}){
    const turn=current;
    const view=++voteView;
    message('Loading votes…');
    const [active,own]=await Promise.all([api.votes(requested),api.myVotes(voter,key)]);
    if(turn!==current || view!==voteView)return;
    const axisKey=activeAxis || own.ballots.find(row=>row.release===active.release)?.axis || 'overall';
    message(notice);
    panel.replaceChildren();
    const label=(title,control)=>{const wrapper=el('label',title);wrapper.append(control);return wrapper;};
    const select=(choices,selected)=>{
      const field=el('select');
      for(const [value,title] of Object.entries(choices)) field.append(Object.assign(el('option',title),{value,selected:value===selected}));
      return field;
    };
    const meta=el('p',projectNames.switchyard+' · '+active.releases.switchyard+' vs '+projectNames.patchbay+' · '+active.releases.patchbay);
    meta.className='arena-note';
    panel.append(meta);
    const filters=el('div');filters.className='arena-fields arena-vote-filters';
    const releases=[...new Set([active.currentRelease,active.release,...own.ballots.map(row=>row.release),...own.browserBallots.map(row=>row.release)])];
    const releaseField=select(Object.fromEntries(releases.map(release=>[release,release.replace('~',' vs ')+(release===active.currentRelease?' (current)':'')])),active.release);
    const axisField=select(axisLabels,axisKey);
    filters.append(label('Release pair',releaseField),label('Category',axisField));
    panel.append(filters);
    const editor=el('section');editor.className='arena-ballot';
    editor.setAttribute('aria-label','Your ballot');
    const chart=el('section');chart.id='arena-vote-chart';chart.setAttribute('aria-label','Community vote results');
    const note=el('p','Counts reflect browser and reviewer ballots. Anonymous browser keys do not establish unique people.');
    note.className='arena-note';
    if(own.linked && !key) panel.append(el('p','This browser is linked to a reviewer profile. Restore that profile to view or manage its votes.'));
    panel.append(editor,chart,note);
    const refresh=async(msg,release=releaseField.value,axis=axisField.value)=>{
      try{await showVotes({requested:release,activeAxis:axis,notice:msg});}
      catch(error){if(turn===current)message(error.message);}
    };
    releaseField.onchange=()=>refresh('',releaseField.value,axisField.value);
    axisField.onchange=()=>render();
    const button=(title,fn,primary=false)=>{
      const control=el('button',title);control.type='button';
      if(primary)control.className='primary';
      control.onclick=fn;
      return control;
    };
    const submit=(form,title,execute,done)=>{
      const control=el('button',title);control.type='submit';control.className='primary';
      form.append(control);
      form.onsubmit=event=>{event.preventDefault();act(form,execute,done);};
    };
    function formFor(action,ballot){
      editor.replaceChildren(el('h3',action==='reason'?'Edit private reason':action==='change'?'Change vote':'Cast a vote'));
      const form=el('form');
      const data={release:active.release,axis:axisField.value,voterKey:voter,revision:ballot?.revision};
      let choiceField,reason;
      if(action!=='reason'){
        choiceField=select(projectNames,ballot?.choice ?? 'switchyard');
        form.append(label('Preferred project',choiceField));
      }
      if(action!=='change'){
        reason=el('textarea');reason.rows=3;reason.maxLength=1000;reason.value=ballot?.explanation||'';
        form.append(label('Reason (optional, private)',reason));
      if(action==='cast'&&active.voterNotice)form.append(el('p','When you vote we record your approximate country and region, browser and operating system type, a masked IP address and a keyed code derived from it, to count voters and spot possible duplicates. The address-based details are deleted within 30 days, and all of it when you remove the vote. We do not store your full IP address.'));
        if(action==='reason')form.append(el('p','Clear the field and save to remove the reason.'));
      }
      editor.append(form);
      const labelText=action==='reason'?'Save reason':action==='change'?'Save vote':'Cast vote';
      submit(form,labelText,()=>{
        if(action==='cast')return api.vote({...data,choice:choiceField.value,explanation:reason.value},key);
        return api.manageVote(action,{...data,...choiceField&&{choice:choiceField.value},...reason&&{explanation:reason.value}},key);
      },()=>refresh(action==='cast'?'Vote recorded.':action==='change'?'Vote changed.':'Reason updated.'));
      if(action!=='cast'){
        form.append(button('Cancel',render));
        (choiceField||reason).focus();
      }
    }
    function confirmRemove(ballot){
      editor.replaceChildren(el('h3','Remove your vote?'),el('p','This permanently removes the ballot and its private reason from this release pair.'));
      const form=el('form');editor.append(form);
      submit(form,'Confirm removal',()=>api.manageVote('withdraw',{release:ballot.release,axis:ballot.axis,revision:ballot.revision,voterKey:voter,confirm:true},key),()=>refresh('Vote removed.'));
      const cancel=button('Cancel',render);form.prepend(cancel);cancel.focus();
    }
    function claimForm(){
      editor.replaceChildren(el('h3','Move browser votes to your profile'),el('p','Choose which ballot to keep wherever this browser and your profile both voted. This applies to every listed release pair. The browser will then require your profile to vote.'));
      const form=el('form');
      const decisions={};
      const selectors=[];
      for(const browserBallot of own.browserBallots){
        const profileBallot=own.ballots.find(row=>row.release===browserBallot.release && row.axis===browserBallot.axis);
        if(!profileBallot){
          const line=el('p',browserBallot.release.replace('~',' vs ')+' · '+axisLabels[browserBallot.axis]+' · Move '+projectNames[browserBallot.choice]+' vote');
          form.append(line);
          continue;
        }
        const field=select({'':'Choose a ballot to keep',browser:'Browser · '+projectNames[browserBallot.choice],profile:'Profile · '+projectNames[profileBallot.choice]},'');
        field.required=true;
        const item=el('fieldset');item.append(el('legend',browserBallot.release.replace('~',' vs ')+' · '+axisLabels[browserBallot.axis]));
        for(const [source,ballot] of [['Browser',browserBallot],['Profile',profileBallot]]) item.append(el('p',source+' reason: '+(ballot.explanation||'None')));
        item.append(label('Keep ballot',field));form.append(item);
        selectors.push([browserBallot,profileBallot,field]);
      }
      editor.append(form);
      submit(form,'Link browser and apply choices',()=>{
        for(const [b,p,field] of selectors) decisions[b.release+':'+b.axis]={keep:field.value,browserRevision:b.revision,profileRevision:p.revision};
        return api.claimVotes({voterKey:voter,decisions},key);
      },()=>refresh('Browser votes linked to your reviewer profile.'));
      form.append(button('Cancel',render));
      form.querySelector('select,button')?.focus();
    }
    function render(){
      const axis=axisField.value;
      const ballot=own.ballots.find(row=>row.release===active.release && row.axis===axis);
      const rows=active.counts.filter(row=>row.axis===axis);
      const total=rows.reduce((n,r)=>n+r.count,0);
      chart.replaceChildren(el('h3',axisLabels[axis]+' · '+total+(total===1?' vote':' votes')));
      if(!total)chart.append(el('p','No votes yet in this category.'));
      for(const [id,title] of Object.entries(projectNames)){
        const row=rows.find(v=>v.choice===id);
        const count=row?.count||0;
        chart.append(meter(title+' · '+count+(count===1?' vote (':' votes (')+(total?Math.round(count/total*100):0)+'%) · '+(row?.profile_count||0)+' profile votes',count,total));
      }
      editor.replaceChildren(el('h3','Your vote'));
      if(ballot)editor.append(el('p',projectNames[ballot.choice]+' is your current selection.'),el('p',ballot.explanation?'Private reason: '+ballot.explanation:'No private reason added.'));
      else editor.append(el('p','You haven’t voted in this category and release pair.'));
      if(own.canClaim && own.browserBallots.length){
        editor.append(el('p','This browser has '+own.browserBallots.length+' existing ballot'+(own.browserBallots.length===1?'':'s')+'. Link them before voting as your profile.'),button('Review browser votes',claimForm,true));
      }else if(ballot){
        const actions=el('div');actions.className='arena-vote-actions';
        actions.append(button('Change vote',()=>formFor('change',ballot),true),button(ballot.explanation?'Edit reason':'Add reason',()=>formFor('reason',ballot)),button('Remove vote',()=>confirmRemove(ballot)));
        editor.append(actions);
      }else if(active.release===active.currentRelease && !(own.linked && !key)) {
        editor.append(button('Cast vote',()=>formFor('cast'),true));
      }else if(active.release!==active.currentRelease) editor.append(el('p','New ballots are closed for this historical release pair.'));
    }
    render();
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
