import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {available, programs, provinces, bookings, costs, isPublic, matches,
        distance, origin, position, nearbyPins, nightfinderLink} from '../web/model.mjs';

const {sites,featured} = JSON.parse(readFileSync(new URL('../web/sites.json', import.meta.url)));
const one = id => sites.find(site => site.id === id);
const search = opts => matches(sites, opts).map(s=>s.id);

test('the curated records have supported labels, map locations and source links',()=>{
  assert.ok(isPublic(one(featured)));
  for(const site of sites) {
    assert.ok(site.province in provinces);
    assert.ok(site.types.every(t=>t in programs));
    assert.ok(site.booking in bookings && site.cost in costs);
    assert.equal(isPublic(site), !site.types.some(t=>['research','members'].includes(t)));
    assert.equal(isPublic(site),site.cost!=='none');
    assert.equal(new URL(site.source).protocol,'https:');
    if(site.mpc) assert.match(site.mpc,/^[0-9A-Z]{3}$/);
    const {x,y}=position(site);
    assert.ok(x>=0 && y>=0 && x<=1 && y<=1,site.id);
  }
});
test('combine case, accents, program, cost, booking, city and station terms',()=>{
  assert.deepEqual(search({query:'mPc 851',cost:'free',booking:'book'}),['burke-gaffney']);
  assert.deepEqual(search({query:'montreal',province:'QC'}),['mcgill']);
  assert.deepEqual(search({query:'Queen’s ON open'}),['queens']);
  assert.deepEqual(search({query:'Trottier',program:'online',province:'BC'}),['trottier']);
  assert.deepEqual(search({query:'Trottier',program:'online',province:'ON'}),[]);
  assert.ok(search({query:'Québec',program:'tour'}).includes('megantic'));
});
test('only explicit selection can include private or membership-only facilities',()=>{
  assert.deepEqual(search({program:'public',query:'Glenlea'}),[]);
  assert.ok(search({program:'members'}).includes('glenlea'));
  assert.ok(search({program:'research'}).includes('anarchist'));
  assert.ok(!search({program:'public'}).includes('anarchist'));
  assert.ok(!search({program:'observe'}).includes('radio'));
  assert.ok(!search({program:'observe'}).includes('dome-home'));
});
test('a new listing is discoverable and the province options reflect its presence',()=>{
  const record={...sites[0],id:'test',name:'Example Dome',province:'YT'};
  const expanded=[...sites,record];
  assert.deepEqual(matches(expanded,{query:'example dome',province:'YT'}),[record]);
  assert.ok(available(expanded,'province',provinces).some(([key])=>key==='YT'));
  assert.equal(matches(expanded,{program:'public'}).length, matches(sites,{program:'public'}).length+1);
});
test('reject blank, partial, non-finite and out of range coordinates',()=>{
  for(const [lat,lon] of [['','2'],['',''],['5','  '],['3x','-2'],['Infinity','3'],['-90.5','0'],['0','181']]) {
    assert.equal(origin(lat,lon),null);
  }
  assert.deepEqual(origin('0','0'),{lat:0,lon:0});
});
test('distance and order reflect great circles, with no mutation',()=>{
  const originPoint={lat:0,lon:0};
  assert.equal(distance(originPoint,originPoint),0);
  assert.ok(Math.abs(distance(originPoint,{lat:0,lon:90}) - 10007.54)<.02);
  const before=sites.slice();
  assert.equal(search({start:{lat:49.28,lon:-122.92}})[0],'trottier');
  assert.equal(search({start:{lat:44.65,lon:-63.57}})[0],'burke-gaffney');
  assert.deepEqual(before,sites);
});
test('the projection matches the basemap and nearby points stay selectable',()=>{
  const {x,y}=position({lat:49,lon:-123});
  assert.ok(Math.abs(x*5600 - 457)<1 && Math.abs(y*2900 - 1566)<1);
  const cluster=nearbyPins(sites,x*560,y*290,560,290);
  assert.ok(cluster.includes(one('southam')) && cluster.includes(one('trottier')));
  assert.ok(!cluster.includes(one('burke-gaffney')));
});

test('Nightfinder gets only a reviewed public ID, never private or restricted data', () => {
  for (const site of sites) {
    const link = nightfinderLink(site);
    if (!isPublic(site) || !site.zone) {
      assert.equal(link, null);
      continue;
    }
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en-CA', {timeZone:site.zone}));
    assert.equal(link, 'https://coolcode.ca/nightfinder/?observatory=' + site.id + '#sky-summary');
  }
  const extra = {...one(featured), id:'new-program'};
  assert.equal(nightfinderLink(extra), 'https://coolcode.ca/nightfinder/?observatory=new-program#sky-summary');
  assert.equal(nightfinderLink({...extra, zone:null}), null);
  assert.equal(nightfinderLink({...extra, booking:'none'}), null);
});
