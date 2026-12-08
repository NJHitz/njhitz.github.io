const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const service=fs.readFileSync(path.join(__dirname,'../backend/profile-v2/Service.js'),'utf8');
function setup(events,actor){
 let eventReads=0,verifications=0;
 const rows=events.map(e=>[JSON.stringify(e)]);
 const log={getLastRow:()=>rows.length+1,getRange:()=>({getValues:()=>{eventReads++;return rows;}})};
 const book={getSheetByName:name=>{assert.equal(name,'ProfileV2Events');return log;}};
 const context=vm.createContext({console,rosterStoreV2_:()=>({data:{teams:[{name:'12U',roster:[{slug:'leah-taylor-31',name:'Leah Taylor'},{slug:'other-player-2',name:'Other Player'}]}]}}),SpreadsheetApp:{openById:()=>book}});
 vm.runInContext(service,context);
 context.configV2_=()=>({sheetId:'test'});
 context.actorV2_=token=>{verifications++;if(token!=='valid')throw Error('Please sign in again.');return actor;};
 context.jsonV2_=data=>data;
 const call=body=>context.doPost({postData:{contents:JSON.stringify(body)}});
 return {call,reads:()=>eventReads,checks:()=>verifications};
}
test('account lookup resolves grants and revocations for only the verified UID',()=>{
 const event=(type,slug,uid)=>({type,slug,payload:{uid}});
 const env=setup([event('grant','leah-taylor-31','parent'),event('grant','other-player-2','someone-else'),event('revoke','leah-taylor-31','parent'),event('grant','leah-taylor-31','parent')],{uid:'parent',admin:false});
 const result=env.call({action:'accountPlayers',idToken:'valid',uid:'someone-else',admin:true});
 assert.equal(result.ok,true);assert.equal(result.accessScope,'linked');
 assert.deepEqual(Array.from(result.players,p=>p.slug),['leah-taylor-31']);
 assert.equal(env.reads(),1);assert.equal(env.checks(),1);
});
test('revoked and pending associations do not appear',()=>{
 const env=setup([{type:'grant',slug:'leah-taylor-31',payload:{uid:'parent'}},{type:'revoke',slug:'leah-taylor-31',payload:{uid:'parent'}},{type:'claim',slug:'other-player-2',payload:{uid:'parent'}}],{uid:'parent',admin:false});
 assert.equal(env.call({action:'accountPlayers',idToken:'valid'}).players.length,0);
});
test('verified admins get the roster without scanning access events',()=>{
 const env=setup([],{uid:'staff',admin:true});
 const result=env.call({action:'accountPlayers',idToken:'valid'});
 assert.equal(result.accessScope,'admin');assert.equal(result.players.length,2);
 assert.equal(env.reads(),0);assert.equal(env.checks(),1);
 assert.ok(result.players.every(p=>Object.keys(p).sort().join(',')==='name,slug,team'));
});
test('invalid authentication returns no player list',()=>{
 const env=setup([],{uid:'parent',admin:false});
 const result=env.call({action:'accountPlayers',idToken:'invalid'});
 assert.equal(result.ok,false);assert.equal(result.players,undefined);assert.equal(env.reads(),0);
});
