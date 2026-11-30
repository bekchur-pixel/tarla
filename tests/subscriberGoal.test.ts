import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { YouTubeLive } from '../src/server/youtubeLive';
import { SubscriberGoal } from '../src/components/SubscriberGoal';
test('subscriber count comes from the broadcast owner and hidden counts stay unknown',async()=>{
  for(const hidden of [false,true]){
    const connector=new YouTubeLive(()=>{},()=>{},(async(url:URL)=>{
      if(url.pathname.endsWith('/videos'))return Response.json({items:[{snippet:{channelId:'owner-channel'},liveStreamingDetails:{activeLiveChatId:'chat'}}]});
      if(url.pathname.endsWith('/channels')){assert.equal(url.searchParams.get('id'),'owner-channel');return Response.json({items:[{statistics:{subscriberCount:'450',hiddenSubscriberCount:hidden}}]});}
      return Response.json({items:[],nextPageToken:'next',pollingIntervalMillis:15000});
    }) as any);
    try {await connector.connect('abcdefghijk','test-key');assert.equal(connector.status.subscriberCount,hidden?undefined:450);assert.equal(connector.status.subscribersHidden,hidden);}
    finally {connector.disconnect();}
  }
});
test('goal shows 500, clamps progress and does not fabricate a zero count',()=>{
  const unknown=renderToStaticMarkup(createElement(SubscriberGoal));assert.match(unknown,/—/);assert.match(unknown,/500/);assert.doesNotMatch(unknown,/aria-valuenow/);
  const reached=renderToStaticMarkup(createElement(SubscriberGoal,{status:{state:'connected',username:'owner',viewerCount:0,subscriberCount:600}}));
  assert.match(reached,/600/);assert.match(reached,/width:100%/);assert.match(reached,/ulaştık/);
});
