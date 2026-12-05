/* Shared, pure roster validation and profile completeness rules. */
var NJHitzAdminCore=(function(){
  'use strict';
  function fail(s){throw new Error(s);}
  function text(v,max,label){if(typeof v!=='string'||v.length>max||/[\u0000-\u001f]/.test(v))fail('Invalid '+label+'.');return v.trim();}
  function id(v,label){v=text(v,120,label);if(!/^[a-z0-9][a-z0-9-]{0,119}$/.test(v))fail('Invalid '+label+'.');return v;}
  function external(v,label){v=text(v||'',120,label);if(v&&!/^[A-Za-z0-9_-]+$/.test(v))fail('Enter only the '+label+', not a URL.');return v;}
  function roster(input){
    if(!input||!Array.isArray(input.teams)||input.teams.length>30)fail('Choose up to 30 teams.');
    var ids={},slugs={},count=0;
    var teams=input.teams.map(function(t){
      var out={id:id(t.id,'team ID'),name:text(t.name,160,'team name'),season:text(t.season||'',80,'season'),level:text(t.level||'',30,'age level'),classYears:text(t.classYears||'',80,'class years'),usaSoftballId:external(t.usaSoftballId,'USA Softball team ID'),gameChangerId:external(t.gameChangerId,'GameChanger team ID')};
      if(!out.name||ids[out.id])fail('Team names are required and team IDs must be unique.');ids[out.id]=true;
      if(!Array.isArray(t.coaches)||t.coaches.length>20)fail('Invalid coaches.');
      out.coaches=t.coaches.map(function(c){if(typeof c==='string')return text(c,160,'coach');if(!c||typeof c!=='object'||Array.isArray(c))fail('Invalid coach.');var r={};Object.keys(c).forEach(function(k){if(!['name','role','title','slug','photo','email','phone','id'].includes(k))fail('Unsupported coach field: '+k);r[k]=text(c[k],250,'coach '+k);});return r;});
      if(!Array.isArray(t.roster)||t.roster.length>60)fail('Choose up to 60 players per team.');
      out.roster=t.roster.map(function(p){
        var r={slug:id(p.slug,'player link'),name:text(p.name,160,'player name'),number:text(String(p.number==null?'':p.number),4,'jersey number'),positions:[],gradYear:p.gradYear===''||p.gradYear==null?'':Number(p.gradYear),defaultPhoto:text(p.defaultPhoto||'',250,'photo filename'),gameChangerId:external(p.gameChangerId,'GameChanger player ID')};
        if(!r.name||slugs[r.slug])fail('Player names are required; a player link can appear on only one current team.');slugs[r.slug]=true;
        if(r.number&&!/^\d{1,3}$/.test(r.number))fail('Jersey numbers must contain 1 to 3 digits.');
        if(r.gradYear!==''&&(!Number.isInteger(r.gradYear)||r.gradYear<2000||r.gradYear>2099))fail('Enter a graduation year from 2000 to 2099.');
        if(!Array.isArray(p.positions)||p.positions.length>12)fail('Invalid positions.');r.positions=p.positions.map(function(s){return text(s,30,'position');}).filter(Boolean);
        if(r.defaultPhoto&&!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|jpe?g|webp)$/i.test(r.defaultPhoto))fail('Use a photo filename from images/players.');
        count++;return r;
      });return out;
    });
    if(count>500)fail('Choose up to 500 current players.');
    var result={teams:teams};if(JSON.stringify(result).length>40000)fail('Roster data exceeds the current storage limit.');return result;
  }
  function filled(v){return v!=null&&String(v).trim()!==''&&!/^(n\/?a|none|unknown|tbd|-+)$/i.test(String(v).trim());}
  function evaluate(p){
    p=p||{};var groups=[
      ['identity','Player basics',[['playerName','Player name'],['jerseyNumber','Jersey number'],['teamName','Team'],['gradYear','Graduation year'],['primaryPosition','Primary position'],['positions','Other positions'],['batsThrows','Bats / throws'],['height','Height'],['cityState','City and state'],['photoUrl','Player photo']]],
      ['academics','Academics',[['schoolName','School'],['gpa','Reported GPA'],['honors','Honors and activities'],['intendedMajor','Intended major'],['academics','Courses and academic interests']]],
      ['story','Bio and recruiting',[['bio','Player bio'],['playerEmail','Private recruiting contact email'],['recruitingProfileUrl','External recruiting profile'],['additionalLinks','Additional links']]],
      ['measurables','Measurables',[['homeToFirst','Home-to-first time'],['firstToThird','First-to-third time'],['overhandVelo','Overhand velocity'],['exitVelo','Exit velocity']]],
      ['media','Video',[['video','At least one highlight clip or video link']]],
      ['batting','Batting statistics',['avg','obp','slg','ops','singles','doubles','triples','hr','rbi','runs'].map(function(k){return ['batting.'+k,k.toUpperCase()];})]
    ];
    var seasons=(p.seasonStats||[]).filter(function(s){return !s.removed;}).slice().sort(function(a,b){return String(b.seasonEndDate||'').localeCompare(String(a.seasonEndDate||''));});
    var bat=seasons.find(function(s){return s.batting;}),pit=seasons.find(function(s){return s.pitching;});
    var isPitcher=/(^|[,/\s])(p|pitcher|pitching)(?=$|[,/\s])/i.test([p.primaryPosition,p.positions].join(' '));
    if(isPitcher)groups.push(['pitching','Pitching statistics',['ip','bf','k','bb','era','whip'].map(function(k){return ['pitching.'+k,k.toUpperCase()];})]);
    var get=function(key){if(key==='video')return (p.videos||[]).some(function(v){return v.status!=='removed';})||filled(p.highlightVideoUrl);if(key.indexOf('batting.')===0){var k=key.split('.')[1];return filled(bat?bat.batting[k]:p[k]);}if(key.indexOf('pitching.')===0){var k=key.split('.')[1];return filled(pit?pit.pitching[k]:p[k]);}return filled(p[key]);};
    var result={complete:0,total:0,groups:[],missing:[]};
    groups.forEach(function(g){var done=0,missing=[];g[2].forEach(function(f){if(get(f[0]))done++;else missing.push(f[1]);});result.complete+=done;result.total+=g[2].length;result.groups.push({id:g[0],label:g[1],complete:done,total:g[2].length,missing:missing});result.missing=result.missing.concat(missing);});
    result.percent=Math.round(result.complete/result.total*100);return result;
  }
  return {roster:roster,evaluate:evaluate};
})();
if(typeof module!=='undefined')module.exports=NJHitzAdminCore;
