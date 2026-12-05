/* Admin-only mutations and summaries. Only publicRoster is readable without sign-in. */
function rosterStoreV2_(book){
  var log=book.getSheetByName('SiteRosterEvents');
  if(log&&log.getLastRow()>1){var record=JSON.parse(log.getRange(log.getLastRow(),1).getValue());return {revision:record.revision,data:record.data,updatedAt:record.at,updatedBy:record.email};}
  var cache=CacheService.getScriptCache(),raw=cache.get('SITE_ROSTER_SEED');
  if(!raw){var response=UrlFetchApp.fetch('https://raw.githubusercontent.com/NJHitz/njhitz.github.io/main/data/teams.json');if(response.getResponseCode()!==200)throw new Error('Roster source is unavailable.');raw=JSON.stringify(NJHitzAdminCore.roster(JSON.parse(response.getContentText())));cache.put('SITE_ROSTER_SEED',raw,300);}
  return {revision:0,data:JSON.parse(raw),updatedAt:null,updatedBy:null};
}
function rosterPlayerV2_(book,slug){
  var data=rosterStoreV2_(book).data,found;
  data.teams.forEach(function(t){t.roster.forEach(function(p){if(p.slug===slug)found={playerName:p.name,jerseyNumber:p.number,teamName:t.name,gradYear:String(p.gradYear||''),primaryPosition:p.positions[0]||'',positions:p.positions.slice(1).join(', '),photoUrl:p.defaultPhoto||''};});});return found;
}
function rosterIdentityV2_(profile,identity){
  if(!identity)return profile;
  ['playerName','jerseyNumber','teamName','gradYear'].forEach(function(k){profile[k]=identity[k];});
  if(identity.photoUrl)profile.photoUrl=identity.photoUrl;
  // Parent edits to positions stay part of the existing approval workflow.
  if(!profile.primaryPosition)profile.primaryPosition=identity.primaryPosition;
  if(!profile.positions)profile.positions=identity.positions;
  return profile;
}
function adminStatesV2_(book){
  var source=book.getSheetByName('Profiles_2026'),rows=source.getDataRange().getDisplayValues(),headers=rows.shift(),profiles={},duplicates={};
  rows.forEach(function(row){var slug=row[headers.indexOf('Player Slug')];if(!slug||row[headers.indexOf('Status')]!=='Active')return;if(profiles[slug])duplicates[slug]=true;var p={};Object.keys(HEADERS_V2_).forEach(function(k){p[k]=row[headers.indexOf(HEADERS_V2_[k])]||'';});var photo=headers.indexOf('Photo URL');if(photo>=0)p.photoUrl=row[photo];profiles[slug]=p;});
  var events={},log=book.getSheetByName('ProfileV2Events');
  if(log&&log.getLastRow()>1)log.getRange(2,1,log.getLastRow()-1,1).getValues().forEach(function(row){var e=JSON.parse(row[0]);if(!events[e.slug])events[e.slug]=[];events[e.slug].push(e);});
  return {profiles:profiles,events:events,duplicates:duplicates};
}
function adminDashboardV2_(book,store){
  var loaded=adminStatesV2_(book),players=[];
  store.data.teams.forEach(function(team){team.roster.forEach(function(player){
    var identity={playerName:player.name,jerseyNumber:player.number,teamName:team.name,gradYear:String(player.gradYear||''),primaryPosition:player.positions[0]||'',positions:player.positions.slice(1).join(', '),photoUrl:player.defaultPhoto||''};
    var events=loaded.events[player.slug]||[],seed=events.find(function(e){return e.type==='seed';});
    var state=ProfileV2Core.empty(seed?seed.playerId:'',player.slug,seed?seed.payload:(loaded.profiles[player.slug]||identity));
    events.filter(function(e){return e.type!=='seed';}).forEach(function(e){state=ProfileV2Core.apply(state,e);});
    var published=rosterIdentityV2_(Object.assign({},state.published),identity);
    var pub=ProfileV2Core.publicProfile(state);published.seasonStats=pub.seasonStats;published.videos=pub.videos;
    if(state.hiddenLegacy.batting)['avg','obp','slg','ops','hr','rbi'].forEach(function(k){published[k]='';});
    if(state.hiddenLegacy.pitching)['ip','k','bb','era','whip'].forEach(function(k){published[k]='';});
    var owners=Object.keys(state.access).map(function(uid){var claim=state.claims[uid]||{};return {email:claim.email||'Approved account',approvedAt:(events.filter(function(e){return e.type==='grant'&&e.payload.uid===uid;}).pop()||{}).at||null};});
    var pending=Object.values(state.submissions).filter(function(r){return r.status==='pending';});
    var drafts=Object.keys(state.drafts).map(function(uid){var d=state.drafts[uid];return {uid:uid,at:d.savedAt,fields:d.fields,kind:'Draft',stale:d.base!==state.publishedVersion};});
    pending.forEach(function(r){drafts.push({uid:r.uid,at:r.at,fields:r.fields,kind:'Awaiting review',submission:r,stale:r.base!==state.publishedVersion});});
    drafts.sort(function(a,b){return String(b.at).localeCompare(String(a.at));});var latest=drafts[0],work=null;
    if(latest){var working=Object.assign({},published,latest.fields);var seasons=latest.submission?latest.submission.seasonStats:Object.values(state.statsDrafts[latest.uid]||{});working.seasonStats=published.seasonStats.filter(function(s){return !seasons.some(function(x){return x.key===s.key;});}).concat(seasons);
      var removals=latest.submission?(latest.submission.statRemovals||[]):Object.values(state.statRemovals[latest.uid]||{});
      working.seasonStats=working.seasonStats.filter(function(s){return !removals.some(function(r){return r.key===s.key;});});
      removals.forEach(function(r){if(r.key==='legacy:batting')['avg','obp','slg','ops','hr','rbi'].forEach(function(k){working[k]='';});if(r.key==='legacy:pitching')['ip','k','bb','era','whip'].forEach(function(k){working[k]='';});});
      working.videos=Object.values(state.videos).filter(function(v){return v.status==='approved'||(v.uid===latest.uid&&['draft','pending'].indexOf(v.status)>=0);});
      var videoChanges=latest.submission?(latest.submission.videoChanges||[]):Object.values((state.videoChanges||{})[latest.uid]||{});
      working.videos=working.videos.filter(function(v){return !videoChanges.some(function(c){return c.id===v.id&&c.remove;});});
      work={kind:latest.kind,at:latest.at,stale:latest.stale,readiness:NJHitzAdminCore.evaluate(rosterIdentityV2_(working,identity))};}
    players.push({slug:player.slug,name:player.name,number:player.number,teamId:team.id,teamName:team.name,gradYear:player.gradYear,readiness:NJHitzAdminCore.evaluate(published),work:work,owners:owners,claimRequests:Object.values(state.claims).filter(function(c){return c.status==='pending';}).map(function(c){return {email:c.email,at:c.at};}),pendingSubmissions:pending.length,profileAvailable:!!seed||!!loaded.profiles[player.slug],sourceIssue:loaded.duplicates[player.slug]?'Duplicate active profile source rows':null,lastActivity:(events.filter(function(e){return e.at;}).pop()||{}).at||null});
  });});return players;
}
function adminRequestV2_(req,actor,c){
  if(actor.admin!==true)throw new Error('Staff access required.');
  var lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw new Error('Service busy. Please retry.');
  try{
    var book=SpreadsheetApp.openById(c.sheetId),store=rosterStoreV2_(book);
    if(req.action==='adminDashboard')return {ok:true,roster:store,players:adminDashboardV2_(book,store)};
    if(req.action!=='adminSaveRoster')throw new Error('Unknown admin action.');
    if(!Number.isInteger(req.revision)||req.revision!==store.revision)throw new Error('The roster changed. Reload the dashboard before saving.');
    var data=NJHitzAdminCore.roster(req.data),sheet=book.getSheetByName('SiteRosterEvents');
    if(!sheet){sheet=book.insertSheet('SiteRosterEvents');sheet.getRange(1,1).setValue('Roster revision JSON');sheet.setFrozenRows(1);}
    var record={revision:store.revision+1,data:data,at:new Date().toISOString(),uid:actor.uid,email:actor.email};
    sheet.getRange(sheet.getLastRow()+1,1).setValue(JSON.stringify(record));SpreadsheetApp.flush();
    return {ok:true,roster:{revision:record.revision,data:data,updatedAt:record.at,updatedBy:record.email}};
  }finally{lock.releaseLock();}
}
