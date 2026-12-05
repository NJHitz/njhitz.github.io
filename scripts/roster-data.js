/* Public roster data only. Private dashboard endpoints are never called here. */
(function(root){
  async function load(file='data/teams.json',fetcher=fetch){
    if(file==='data/teams.json'&&root.NJHitzProfileV2?.endpoint){
      try{const response=await fetcher(root.NJHitzProfileV2.endpoint+'?action=publicRoster',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(6000)});const result=await response.json();if(response.ok&&result.ok&&Array.isArray(result.data?.teams))return result.data;}catch{}
    }
    const response=await fetcher(file,{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(!response.ok)throw new Error('Roster unavailable.');return response.json();
  }
  root.NJHitzRosterData={load};
})(typeof window==='undefined'?globalThis:window);
