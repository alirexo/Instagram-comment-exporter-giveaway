import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeComments, normalizeRules, eligibleUsers, chooseWinners, coverageCheck, assessCoverage, parsePost, randomInteger} from '../extension/raffle.js';

test('identical content with different IDs counts separately; repeated IDs do not',()=>{
  const rows=[{id:'1',username:'one',text:'@friend @friend #tag #tag'},{id:'2',username:'one',text:'@friend #tag'},{id:'1',username:'one',text:'duplicate'}];
  const [user]=analyzeComments(rows);
  assert.deepEqual([user.comments,user.mentions,user.hashtags],[2,2,2]);
});

test('all enabled eligibility conditions apply and chance caps limit large totals',()=>{
  const rules=normalizeRules({comments:100,mentions:20,hashtags:3,weighted:true,cap:50,winners:1});
  const pool=eligibleUsers([{username:'one',comments:20000,mentions:20,hashtags:3},{username:'two',comments:100,mentions:19,hashtags:3}],rules);
  assert.equal(pool.length,1);assert.equal(pool[0].weight,50);
});

test('one draw cannot select an account twice',()=>{
  const random={getRandomValues(words){words.fill(0);}};
  const winners=chooseWinners([{username:'one',weight:100},{username:'two',weight:1}],2,random);
  assert.deepEqual(winners.map(user=>user.username),['one','two']);
});

test('incomplete data needs confirmation; active or empty data stays blocked',()=>{
  const comments=[{id:'1',username:'one',text:'sample'}];
  const snapshot={session:{status:'imported',settings:{mode:'import'}},comments};
  assert.equal(coverageCheck(snapshot,false),'coverageConfirmRequired');
  assert.equal(coverageCheck(snapshot,true,2),'');
  assert.deepEqual(assessCoverage(snapshot,2).warnings,['coverageUnknown','coverageShort']);
  assert.equal(coverageCheck({session:{status:'collecting'},comments},true,1),'coverageActive');
  assert.equal(coverageCheck({comments:[]},true),'coverageEmpty');
  assert.equal(coverageCheck(snapshot,true,0),'coverageInvalidExpected');
});

test('completed pagination needs no override unless a count gap or skipped records exists',()=>{
  const snapshot={comments:[{id:'1'}],session:{status:'finished',settings:{mode:'api',includeReplies:true},progress:{apiCheckpoint:{topQueue:[],replyQueue:[],expectedTotal:1}}}};
  assert.equal(assessCoverage(snapshot).needsConfirmation,false);
  snapshot.session.progress.skipped=1;
  assert.deepEqual(assessCoverage(snapshot).warnings,['coverageSkipped']);
  assert.equal(assessCoverage(snapshot,3).target,3);
});

test('post URLs are restricted to Instagram and normalized without tracking parameters',()=>{
  assert.equal(parsePost('https://www.instagram.com/reel/ABC123/?igsh=sample').url,'https://www.instagram.com/reel/ABC123/');
  assert.throws(()=>parsePost('https://example.com/p/ABC123/'));
});

test('random sampling rejects values outside the unbiased range',()=>{
  let calls=0;
  const random={getRandomValues(words){calls++;words[0]=calls===1?0xffffffff:0;words[1]=calls===1?0xffffffff:0;}};
  assert.equal(randomInteger(3,random),0);assert.equal(calls,2);
});
