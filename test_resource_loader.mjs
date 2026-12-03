import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fetchJson,reportFailure} from './dist/resource-loader.mjs';
import {discoverSource} from './dist/timing-client.mjs';
test('resource errors are classified and sanitized',async()=>{
 assert.deepEqual(await fetchJson('x',{fetcher:async()=>Response.json({ok:true})}),{ok:true});
 await assert.rejects(fetchJson('x',{fetcher:async()=>new Response('',{status:503})}),{code:'HTTP_FAILURE'});
 await assert.rejects(fetchJson('x',{fetcher:async()=>new Response('bad')}),{code:'INVALID_JSON'});
 await assert.rejects(fetchJson('x',{fetcher:async()=>{throw Error('secret')}}),{code:'NETWORK_FAILURE'});
 let log;reportFailure('track','load',Error('secret'),{error:v=>log=v});assert.ok(!log.includes('secret'));
});
test('timing client falls back only to explicitly synthetic fixture',async()=>{
 const fixture={provider:'fixture',revision:'r',laps:[{driver_number:1,lap:1},{driver_number:4,lap:1}]};
 const source=await discoverSource({catalogUrl:new URL('https://example.test/api'),fixtureUrl:new URL('https://example.test/fixture'),load:async url=>{if(url.pathname==='/api')throw Error('offline');return fixture}});
 assert.equal(source.provider,'fixture');
 await assert.rejects(discoverSource({catalogUrl:new URL('https://example.test/api'),fixtureUrl:new URL('https://example.test/fixture'),load:async url=>{if(url.pathname==='/api')throw Error('offline');return {...fixture,provider:'OpenF1'}}}));
});
