import { HarvestEngine, type HarvestEngineCallbacks } from './HarvestEngine';
import { GamerEngine, type GamerSnapshot } from './GamerEngine';
import { isJoinCommand } from './chatCommands';
import { MANUAL_SPEECH_PREFIX } from './gamerReactions';
import type { GameSettings, HarvestLeaderboardEntry, StreamEventPayload, TikTokConnectionStatus } from '../types/game';

// It remains a HarvestEngine so existing simulator actions and gift-join routing keep working.
export class CombinedEngine extends HarvestEngine {
  public readonly gamer: GamerEngine;
  private joined = new Set<string>();
  private combinedObserver: ResizeObserver;
  private farmMount: HTMLDivElement;
  private gamerMount: HTMLDivElement;
  constructor(container:HTMLElement,callbacks:HarvestEngineCallbacks & {onGamerUpdate:(hud:GamerSnapshot)=>void},variant:'classic'|'v2'='classic') {
    const farm=document.createElement('div'),gamer=document.createElement('div');
    farm.style.cssText='position:absolute;left:0;right:0;top:32%;bottom:0;overflow:hidden;';
    gamer.style.cssText='position:absolute;left:0;right:0;top:0;height:32%;overflow:hidden;';
    container.append(gamer,farm);
    let character:GamerEngine|undefined;
    let leader:HarvestLeaderboardEntry|undefined;
    let actions={tractor:false,flock:false,golden:false};
    super(farm,{...callbacks,onHudUpdate(snapshot){
      const next={tractor:snapshot.tractor?.phase==='active',flock:snapshot.flock?.active===true,golden:snapshot.chicken?.phase==='active'};
      for(const action of ['tractor','flock','golden'] as const) {
        if(next[action] && !actions[action])character?.announceFarmAction(action);
      }
      actions=next;
      leader=snapshot.leaderboard[0];character?.setFarmLeader(leader);callbacks.onHudUpdate(snapshot);
    }});
    this.farmMount=farm;this.gamerMount=gamer;
    this.gamer=new GamerEngine(gamer,{onHudUpdate:callbacks.onGamerUpdate,onWebGlError:callbacks.onWebGlError},variant);
    character=this.gamer;character.setFarmLeader(leader);
    character.enableFarmCommentary();
    this.combinedObserver=new ResizeObserver(()=>this.resize());this.combinedObserver.observe(container);
  }
  public override updateSettings(settings:GameSettings):void {
    const wide=settings.combinedLayout==='wide';
    if(this.farmMount)this.farmMount.style.cssText=wide?'position:absolute;left:0;right:28%;top:0;bottom:0;overflow:hidden;':'position:absolute;left:0;right:0;top:32%;bottom:0;overflow:hidden;';
    if(this.gamerMount)this.gamerMount.style.cssText=wide?'position:absolute;left:72%;right:0;top:0;height:42%;overflow:hidden;':'position:absolute;left:0;right:0;top:0;height:32%;overflow:hidden;';
    // The farm stays a normal farm; video and green-screen settings belong to the character panel.
    super.updateSettings({...settings,greenScreen:false});this.gamer?.updateSettings(settings);
    if(this.farmMount)this.resize();
  }
  public override setLiveStatus(status:TikTokConnectionStatus):void {super.setLiveStatus(status);this.gamer?.setLiveStatus(status);}
  public override resize():void {super.resize();this.gamer?.resize();}
  public override handleStreamEvent(event:StreamEventPayload):void {
    if(event.source==='simulator' && event.action==='chat_command' && event.label.startsWith(MANUAL_SPEECH_PREFIX)) {this.gamer.handleStreamEvent(event);return;}
    const key=event.username.trim().toLocaleLowerCase('tr-TR');
    const join=event.action==='chat_heavy' || (event.action==='chat_command' && isJoinCommand(event.detail??event.label));
    const firstJoin=join && !event.giftJoin && !this.joined.has(key);
    if(join || event.action==='follow_drop' || event.giftJoin || event.giftName || event.giftId || ['troll_army','random_gift','freeze','big_head_rain','dance_curse','slipper_rain','mega_boss','heal','shield','ban_hammer'].includes(event.action))this.joined.add(key);
    super.handleStreamEvent(event);
    if(!event.giftJoin)this.gamer.handleStreamEvent(event);
    if(firstJoin)this.gamer.announceFarmJoin(event.username);
  }
  public override resetGame():void {super.resetGame();this.gamer?.resetGame();this.joined?.clear();}
  public override dispose():void {
    this.combinedObserver?.disconnect();super.dispose();this.gamer?.dispose();this.farmMount?.remove();this.gamerMount?.remove();
  }
}
