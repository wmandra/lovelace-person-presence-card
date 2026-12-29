"""Browser tests for person-presence-card (stubbed hass, headless Chromium).

Run: python tests/test_card.py   (needs `pip install playwright` and
`playwright install chromium`).
"""
import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

JS = (Path(__file__).resolve().parent.parent / "lovelace-person-presence-card.js").read_text()

EVALUATE = """async()=>{
  const iso=(m)=>new Date(Date.now()-m*60000).toISOString();
  const S=(s,a={},lc=iso(5))=>({state:String(s),attributes:a,last_changed:lc});
  const states={
    'person.a':S('home',{friendly_name:'Alex',entity_picture:'/p/a.png'}),
    'person.b':S('not_home',{friendly_name:'Bo'}),
    'person.c':S('work',{friendly_name:'Cy'}),
    'person.d':S('unknown',{friendly_name:'Di'}),
    'sensor.ra':S('master_bedroom',{confidence:92,basis:'sensor'}),
    'sensor.rb':S('kitchen',{confidence:100}),
    'sensor.rc':S('Great Room',{confidence:60.4,basis:'habit'}),
    'sensor.rd':S('unknown',{confidence:10}),
    'zone.work':S('0',{friendly_name:'Work'}),
  };
  const people=[{entity:'person.a',room:'sensor.ra'},{entity:'person.b',room:'sensor.rb'},{entity:'person.c',room:'sensor.rc'},{entity:'person.d',room:'sensor.rd'}];
  const mk=(cfg,st=states)=>{const e=document.createElement('person-presence-card');document.body.appendChild(e);e.setConfig({people,...cfg});e.hass={states:st,locale:{language:'en'}};return e};
  const q=(e,s)=>e.shadowRoot.querySelector(s);
  const qa=(e,s)=>[...e.shadowRoot.querySelectorAll(s)];
  const out={};

  let e=mk({});
  const rows=qa(e,'.row');
  const r=(i)=>({cls:rows[i].className.replace(' none',''),name:rows[i].querySelector('.name').textContent,main:rows[i].querySelector('.main').textContent,sub:rows[i].querySelector('.sub').textContent,subColor:rows[i].querySelector('.sub').style.color,ring:rows[i].style.getPropertyValue('--ring')});
  out.home=r(0); out.away=r(1); out.zone=r(2); out.unknown=r(3);
  out.avatar_pic=rows[0].querySelector('img.pic')?.getAttribute('src');
  out.avatar_icon=rows[1].querySelector('ha-icon')!==null;

  out.conf_tiers=['sensor.ra','sensor.rc','sensor.rd'].map(id=>{
    const st={...states,[id]:S('kitchen',{confidence:id==='sensor.ra'?92:id==='sensor.rc'?60:30})};
    const x=mk({people:[{entity:'person.a',room:id}]},st);return q(x,'.sub').style.color});
  out.conf_hidden=q(mk({confidence:{show:false}}),'.row .sub').textContent;
  out.conf_missing=q(mk({people:[{entity:'person.a',room:'sensor.rb'}]},{...states,'sensor.rb':S('kitchen')}),'.sub').textContent;
  out.basis_label=q(mk({confidence:{basis_labels:{sensor:'Motion'}}}),'.sub').textContent;
  out.default_labels=['face','radio','sensor','claim','single','pruned','hints','context','habit','gate','night','occupied','loiter','fallback','order','no_match','sighting','manual','garage_cam','mystery'].map(b=>q(mk({people:[{entity:'person.a',room:'sensor.ra'}]},{...states,'sensor.ra':S('kitchen',{confidence:70,basis:b})}),'.sub').textContent.split(' · ')[1]);
  out.label_override=q(mk({people:[{entity:'person.a',room:'sensor.ra'}],confidence:{basis_labels:{habit:'Routine'}}},{...states,'sensor.ra':S('kitchen',{confidence:70,basis:'habit'})}),'.sub').textContent;
  out.label_keeps_others=q(mk({people:[{entity:'person.a',room:'sensor.ra'}],confidence:{basis_labels:{habit:'Routine'}}},{...states,'sensor.ra':S('kitchen',{confidence:70,basis:'face'})}),'.sub').textContent;
  out.auto=(()=>{const x=mk({people:'auto'});return qa(x,'.name').map(n=>n.textContent)})();
  out.auto_rows=(()=>{const x=mk({people:'auto',sort:'home_first'});return qa(x,'.row').map(r=>r.className.split(' ')[1])})();
  out.auto_update=(()=>{const x=mk({people:'auto'}); const before=qa(x,'.row').length; x.hass={states:{...states,'person.e':S('home',{friendly_name:'Ed'})},locale:{language:'en'}}; return [before,qa(x,'.row').length,x.getCardSize()]})();
  out.auto_none=(()=>{const x=mk({people:'auto',only_home:true},{'light.x':S('on')});return [qa(x,'.row').length,x.style.display]})();
  out.colors=(()=>{const x=mk({colors:{ring:{home:'red',away:'#123456'},confidence:{high:'blue'},name:'green'}});const rr=qa(x,'.row');return [rr[0].style.getPropertyValue('--ring'),rr[1].style.getPropertyValue('--ring'),rr[0].querySelector('.sub').style.color,x.shadowRoot.querySelector('style').textContent.includes('var(--green-color)')]})();
  out.ring_default=(()=>{const x=mk({});return qa(x,'.row').map(r=>r.style.getPropertyValue('--ring'))})();
  out.ring_space_zone=(()=>{const x=mk({},{...states,'person.c':S('My Office',{friendly_name:'Cy'})});return qa(x,'.row')[2].style.getPropertyValue('--ring')})();
  out.ring_zone_configured=(()=>{const x=mk({colors:{ring:{zone:'red'}}});return qa(x,'.row')[2].style.getPropertyValue('--ring')})();
  out.ring_resolve=(()=>{const root=document.documentElement.style;const names=['--state-person-home-color','--state-person-not_home-color','--state-person-zone-color','--state-person-unknown-color','--state-person-work-color','--state-active-color'];const colorsOf=(vars)=>{names.forEach(n=>root.removeProperty(n));Object.entries(vars).forEach(([k,v])=>root.setProperty(k,v));const x=mk({});return qa(x,'.row').map(r=>{r.style.color='var(--ring)';const c=getComputedStyle(r).color;r.style.color='';return c})};
    const res={};
    res.theme=colorsOf({'--state-person-home-color':'rgb(1, 1, 1)','--state-person-not_home-color':'rgb(2, 2, 2)','--state-person-zone-color':'rgb(3, 3, 3)','--state-person-unknown-color':'rgb(4, 4, 4)'});
    res.zone_named=colorsOf({'--state-person-zone-color':'rgb(3, 3, 3)','--state-person-work-color':'rgb(9, 9, 9)'});
    res.home_over_active=colorsOf({'--state-person-home-color':'rgb(1, 1, 1)','--state-active-color':'rgb(7, 7, 7)'});
    res.active_only=colorsOf({'--state-active-color':'rgb(7, 7, 7)'});
    names.forEach(n=>root.removeProperty(n));
    return res})();
  out.height=(()=>{
    const many=Array.from({length:12},(_,i)=>({entity:'person.m'+i}));
    const mst={...states};many.forEach((m,i)=>{mst[m.entity]=S('home',{friendly_name:'M'+i})});
    const mk2=(cfg)=>mk(cfg,mst);
    const st=(h)=>{const x=mk2({people:many,title:'T',...(h===undefined?{}:{height:h})});const l=q(x,'.list'),c=q(x,'ha-card'),cs=getComputedStyle(l);
      return {host:Math.round(x.getBoundingClientRect().height),card:Math.round(c.getBoundingClientRect().height),ov:cs.overflowY,ob:cs.overscrollBehaviorY,scrolls:l.scrollHeight>l.clientHeight,title:Math.round(q(x,'.title').getBoundingClientRect().height)>0,titleTop:Math.round(q(x,'.title').getBoundingClientRect().top-c.getBoundingClientRect().top)}};
    const r={none:st(),px:st(200),str:st('200'),vh:null,calc:null};
    r.vh=Math.round(mk2({people:many,height:'25vh'}).getBoundingClientRect().height)===Math.round(innerHeight*0.25);
    r.calc=Math.round(mk2({people:many,height:'calc(100px + 50px)'}).getBoundingClientRect().height);
    r.horizontal=(()=>{const x=mk2({people:many,layout:'horizontal',height:60});const l=q(x,'.list');return [Math.round(x.getBoundingClientRect().height),getComputedStyle(l).overflowY,l.scrollHeight>l.clientHeight]})();
    r.bad=[0,-5,'abc','12 parsecs','20%%x',{}].map(v=>{try{document.createElement('person-presence-card').setConfig({people,height:v});return 'no error'}catch(er){return er.message.includes("'height'")?'error':er.message}});
    r.unset_ok=['',null,undefined].map(v=>{try{document.createElement('person-presence-card').setConfig({people,height:v});return 'ok'}catch(er){return 'error'}});
    return r})();
  out.sort_name=qa(mk({sort:'name'}),'.name').map(x=>x.textContent);
  out.sort_home=qa(mk({sort:'home_first',people:[people[1],people[0],people[2],people[3]]}),'.name').map(x=>x.textContent);
  out.title=q(mk({title:'Family'}),'.title').textContent;
  out.no_avatar=q(mk({avatar:'none'}),'.avatar').classList.contains('hidden');
  out.no_ring=q(mk({ring:false}),'style').textContent.includes('border: 0');
  out.since_off=q(mk({away:{show_since:false}}),'.row.away .sub').textContent;
  out.labels=qa(mk({away:{labels:{not_home:'Out',work:'At work'}}}),'.main').map(x=>x.textContent);
  out.capital_off=q(mk({capitalize_room:false}),'.main').textContent;
  out.room_attr=q(mk({room_attribute:'where',people:[{entity:'person.a',room:'sensor.ra'}]},{...states,'sensor.ra':S('x',{where:'attic',confidence:90})}),'.main').textContent;
  out.name_override=q(mk({people:[{entity:'person.a',name:'Lex'}]}),'.name').textContent;
  out.no_room_sensor=q(mk({people:[{entity:'person.a'}]}),'.main').textContent;
  out.missing_person=q(mk({people:[{entity:'person.zz'}]}),'.main').textContent;
  out.errors=['{}','{"people":[]}','{"people":[{}]}','{"people":[{"entity":"person.a"}],"sort":"x"}','{"people":[{"entity":"person.a"}],"avatar":"x"}'].map(j=>{try{document.createElement('person-presence-card').setConfig(JSON.parse(j));return 'no error'}catch(er){return 'error'}});

  // horizontal layout
  e=mk({layout:'horizontal'});
  out.h_default=[getComputedStyle(q(e,'.row')).flexDirection,getComputedStyle(q(e,'.name')).display,getComputedStyle(q(e,'.status')).display];
  e=mk({layout:'horizontal',show_name:true,show_room:true});
  out.h_shown=[getComputedStyle(q(e,'.name')).display,getComputedStyle(q(e,'.status')).display];
  e=mk({show_name:false});
  out.v_hide_name=getComputedStyle(q(e,'.name')).display;
  e=mk({layout:'horizontal',only_home:true});
  out.only_home=[qa(e,'.row').length,e.style.display];
  e=mk({only_home:true,people:[{entity:'person.b'}]});
  out.only_home_empty=e.style.display;
  const keep=mk({only_home:true,hide_when_empty:false,title:'Home',people:[{entity:'person.b'}]});
  out.keep_empty=[keep.style.display,q(keep,'.empty').hidden,q(keep,'.empty').textContent,qa(keep,'.row').length];
  const custom=mk({only_home:true,hide_when_empty:false,empty_text:'All out',people:[{entity:'person.b'}]});
  out.keep_custom=q(custom,'.empty').textContent;
  keep.hass={states:{...states,'person.b':S('home',{friendly_name:'Bo'})},locale:{language:'en'}};
  out.keep_back=[keep.style.display,q(keep,'.empty').hidden,qa(keep,'.row').length];
  out.not_only_home_no_text=q(mk({hide_when_empty:false,people:[{entity:'person.b'}]}),'.empty').hidden;
  e.hass={states:{...states,'person.b':S('home',{friendly_name:'Bo'})},locale:{language:'en'}};
  out.only_home_back=[qa(e,'.row').length,e.style.display];
  out.h_grid=mk({layout:'horizontal'}).getGridOptions().rows;
  out.h_grid_avatars=mk({layout:'horizontal',title:'T'}).getCardSize();
  try{document.createElement('person-presence-card').setConfig({people:[{entity:'person.a'}],layout:'x'});out.bad_layout='no error'}catch(er){out.bad_layout='error'}

  // more_info_entity
  const mi=(cfg,i)=>{const x=mk(cfg);const l=[];x.addEventListener('hass-more-info',v=>l.push(v.detail.entityId));qa(x,'.row')[i].click();return l[0]};
  out.mi=[mi({more_info_entity:'room'},0),mi({more_info_entity:'room'},2),mi({},0),mi({more_info_entity:'room',tap_action:{action:'more-info',entity:'light.z'}},0)];
  try{document.createElement('person-presence-card').setConfig({people:[{entity:'person.a'}],more_info_entity:'x'});out.bad_mi='no error'}catch(er){out.bad_mi='error'}

  // actions
  e=mk({}); const ev=[]; e.addEventListener('hass-more-info',x=>ev.push(x.detail.entityId));
  const row0=q(e,'.row'); row0.click();
  row0.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  row0.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true}));
  out.more_info=ev;
  e=mk({tap_action:{action:'none'}}); const ev2=[]; e.addEventListener('hass-more-info',x=>ev2.push(1)); q(e,'.row').click(); out.none=[ev2.length,q(e,'.row').classList.contains('none')];
  const calls=[]; e=mk({tap_action:{action:'perform-action',perform_action:'light.turn_on',data:{brightness:5},target:{entity_id:'light.x'}}}); e.hass={states,callService:(...a)=>calls.push(a)}; q(e,'.row').click(); out.call=calls;
  e=mk({tap_action:{action:'navigate',navigation_path:'/lovelace/foo'}}); const nav=[]; window.addEventListener('location-changed',()=>nav.push(location.pathname),{once:true}); q(e,'.row').click(); out.nav=nav; history.pushState(null,'','/');

  // update in place; unrelated changes ignored
  e=mk({}); let n=0; const orig=e._update.bind(e); e._update=()=>{n++;orig()};
  const first=q(e,'.row');
  e.hass={states:{...states,'light.other':S('on')},locale:{language:'en'}}; out.unrelated=n;
  e.hass={states:{...states,'sensor.ra':S('kitchen',{confidence:70,basis:'habit'})},locale:{language:'en'}};
  out.related=n; out.in_place=q(e,'.row')===first; out.after=[q(e,'.main').textContent,q(e,'.sub').textContent];
  e.hass={states:{...states,'zone.work':S('0',{friendly_name:'Office'})},locale:{language:'en'}}; out.zone_change=[n,qa(e,'.main')[2].textContent];

  // person goes away -> room hidden, since shown
  e.hass={states:{...states,'person.a':S('not_home',{friendly_name:'Alex'},iso(90))},locale:{language:'en'}};
  out.went_away=[q(e,'.main').textContent,q(e,'.sub').textContent.startsWith('since ')];
  out.grid=e.getGridOptions(); out.size=e.getCardSize();
  out.stub=customElements.get('person-presence-card').getStubConfig({states:{'person.q':{}}});

  // activities and secondary lines
  const reg={'sensor.act_lr':{platform:'unifi_room_presence',translation_key:'room_activity',device_id:'d1',entity_id:'sensor.act_lr'},
             'sensor.act_k':{platform:'unifi_room_presence',translation_key:'room_activity',device_id:'d2',entity_id:'sensor.act_k'},
             'sensor.other':{platform:'x',translation_key:'room_activity',device_id:'d1',entity_id:'sensor.other'}};
  const dev={d1:{name:'Living Room'},d2:{name:'Kitchen',name_by_user:'Cook Room'}};
  const ast={...states,'sensor.ra':S('Living Room',{confidence:92,basis:'sensor'}),'sensor.act_lr':S('Watching TV'),'sensor.act_k':S('Cooking')};
  const mka=(cfg,st=ast)=>{const e=document.createElement('person-presence-card');document.body.appendChild(e);e.setConfig({people,...cfg});e.hass={states:st,entities:reg,devices:dev,locale:{language:'en'}};return e};
  const sec=(x,i=0)=>({name:qa(x,'.name-sub')[i].textContent,sub:qa(x,'.sub')[i].textContent,nameSubColor:qa(x,'.name-sub')[i].style.color});
  out.sec_default=sec(mka({}));
  out.sec_activity_room=sec(mka({room_secondary:'activity'}));
  out.sec_activity_name=sec(mka({name_secondary:'activity'}));
  out.sec_swap=sec(mka({name_secondary:'confidence',room_secondary:'activity'}));
  out.sec_none=sec(mka({room_secondary:'none'}));
  out.sec_old_show_false=sec(mka({confidence:{show:false}}));
  out.sec_old_show_false_explicit=sec(mka({confidence:{show:false},room_secondary:'confidence'}));
  out.sec_away_rows=(()=>{const x=mka({room_secondary:'activity',name_secondary:'activity'});return [1,2,3].map(i=>sec(x,i))})();
  out.sec_unknown_activity=sec(mka({room_secondary:'activity'},{...ast,'sensor.act_lr':S('unknown')}));
  out.sec_no_device=sec(mka({room_secondary:'activity'},{...ast,'sensor.ra':S('Basement',{confidence:90})}));
  out.sec_device_name_by_user=(()=>{const x=mka({room_secondary:'activity',people:[{entity:'person.a',room:'sensor.ra'}]},{...ast,'sensor.ra':S('Cook Room',{confidence:90})});return sec(x).sub})();
  out.sec_slug=(()=>{const x=mka({room_secondary:'activity',people:[{entity:'person.a',room:'sensor.ra'}]},{...ast,'sensor.ra':S('living_room')});return sec(x).sub})();
  out.sec_override=(()=>{const x=mka({room_secondary:'activity',activity:{sensors:{'Basement':'sensor.custom'}},people:[{entity:'person.a',room:'sensor.ra'}]},{...ast,'sensor.ra':S('basement'),'sensor.custom':S('Lifting')});return sec(x).sub})();
  out.sec_no_registry=(()=>{const x=document.createElement('person-presence-card');document.body.appendChild(x);x.setConfig({people,room_secondary:'activity'});x.hass={states:ast,locale:{language:'en'}};return sec(x).sub})();
  out.sec_updates=(()=>{const x=mka({room_secondary:'activity'});const before=sec(x).sub;x.hass={states:{...ast,'sensor.act_lr':S('Reading')},entities:reg,devices:dev,locale:{language:'en'}};return [before,sec(x).sub]})();
  out.sec_hide_name=getComputedStyle(qa(mka({show_name:false,name_secondary:'activity'}),'.name-sub')[0]).display;
  out.sec_ignored_wrong_entity=sec(mka({room_secondary:'activity'},{...ast,'sensor.other':S('Nope')})).sub;
  out.sec_bad=['name_secondary','room_secondary'].map(k=>{try{document.createElement('person-presence-card').setConfig({people:[{entity:'person.a'}],[k]:'x'});return 'no error'}catch(er){return 'error'}});

  // editor
  const Ed=customElements.get('person-presence-card-editor');
  out.editor_registered=!!Ed&&typeof customElements.get('person-presence-card').getConfigElement==='function';
  const HForm=class extends HTMLElement{};
  if(!customElements.get('ha-form'))customElements.define('ha-form',HForm);
  const mkEd=(cfg)=>{const ed=document.createElement('person-presence-card-editor');document.body.appendChild(ed);const got=[];ed.addEventListener('config-changed',v=>got.push(v.detail.config));ed.hass={};ed.setConfig(cfg);return {ed,form:ed.querySelector('ha-form'),got}};
  const names=(sch)=>sch.flatMap(i=>i.schema?names(i.schema):[i.name]);
  let m=mkEd({people:[{entity:'person.a'}]});
  out.ed_defaults=[m.form.data.layout,m.form.data.show_name,m.form.data.show_room,m.form.data.name_secondary,m.form.data.room_secondary,m.form.data.ring,m.form.data.avatar_size,m.form.data.capitalize_room,m.form.data.sort,m.form.data.confidence.attribute,m.form.data.away.show_since,m.form.data.tap_action,m.form.data.hold_action];
  m=mkEd({people:[{entity:'person.a'}],layout:'horizontal',confidence:{show:false}});
  out.ed_horizontal=[m.form.data.show_name,m.form.data.show_room,m.form.data.room_secondary];
  m=mkEd({people:[{entity:'person.a'}],show_name:false,ring:false});
  out.ed_explicit=[m.form.data.show_name,m.form.data.ring];
  out.ed_only_home_fields=[names(mkEd({people:[]}).form.schema).includes('hide_when_empty'),names(mkEd({people:[],only_home:true}).form.schema).includes('hide_when_empty')];
  out.ed_secondary_fields=['name_secondary','room_secondary'].map(n=>names(mkEd({people:[]}).form.schema).includes(n));
  m=mkEd({people:[{entity:'person.a'}]});
  m.form.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...m.form.data,room_secondary:'activity'}}}));
  out.ed_change_one=m.got.at(-1);
  m.form.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...m.form.data,confidence:{...m.form.data.confidence,attribute:'conf'}}}}));
  out.ed_change_nested=m.got.at(-1);
  m.form.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...m.form.data,title:'Family'}}}));
  out.ed_change_title=m.got.at(-1);
  m.ed.setConfig(m.got.at(-1));
  out.ed_form_refreshed=m.form.data.room_secondary;
  const keepEd=mkEd({people:[{entity:'person.a'}],tap_action:{action:'navigate',navigation_path:'/x'}});
  keepEd.form.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...keepEd.form.data,ring:false}}}));
  out.ed_keeps_others=keepEd.got.at(-1);
  const nochange=mkEd({people:[{entity:'person.a'}]});
  nochange.form.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...nochange.form.data}}}));
  out.ed_no_change=nochange.got.at(-1);
  out.registered=window.customCards.some(c=>c.type==='person-presence-card');
  out.preview=(window.customCards.find(c=>c.type==='person-presence-card')||{}).preview;
  {const G=customElements.get('person-presence-card').getStubConfig;
   out.stubs={all:G({states:{'person.zed':{},'light.x':{},'person.amy':{},'person.bob':{}}}),none:G({states:{'light.x':{}}}),nohass:G()};}
  {const fire=(mm,v)=>mm.form.dispatchEvent(new CustomEvent('value-changed',{detail:{value:v}}));
   const last=(mm)=>mm.got[mm.got.length-1];
   let q=mkEd({people:[{entity:'person.a'}]});
   out.ed_thr_default=q.form.data.confidence.thresholds;
   fire(q,{...q.form.data,confidence:{...q.form.data.confidence,thresholds:{high:90,medium:50}}});out.ed_thr=last(q);
   q=mkEd({people:[{entity:'person.a'}]});
   fire(q,{...q.form.data,room_attribute:'room'});out.ed_room_attr=last(q).room_attribute;
   q=mkEd({people:[{entity:'person.a'}],away:{labels:{work:'At work'}},activity:{sensors:{'living room':'sensor.a'}},confidence:{basis_labels:{sensor:'Motion'}}});
   out.ed_maps_shown=[q.form.data.away.labels,q.form.data.activity&&q.form.data.activity.sensors,q.form.data.confidence.basis_labels];
   fire(q,{...q.form.data,away:{...q.form.data.away,labels:{work:'At the office',gym:'Gym'}}});out.ed_labels=last(q).away;
   q=mkEd({people:[{entity:'person.a'}],away:{labels:{work:'At work',gym:'Gym'}}});
   fire(q,{...q.form.data,away:{...q.form.data.away,labels:{work:'At work'}}});out.ed_label_removed=last(q).away;
   q=mkEd({people:[{entity:'person.a'}],away:{labels:{work:'At work'}},activity:{sensors:{'living room':'sensor.a'}},confidence:{basis_labels:{sensor:'Motion'}}});
   fire(q,{...q.form.data,away:{...q.form.data.away,labels:{}},activity:{sensors:{}},confidence:{...q.form.data.confidence,basis_labels:{}}});out.ed_cleared=last(q);
   q=mkEd({people:[{entity:'person.a'}]});
   fire(q,{...q.form.data,activity:{sensors:{den:'sensor.d'}}});out.ed_sensors_set=last(q).activity;}
  {const sch=mkEd({people:[]}).form.schema;
   out.ed_groups=sch.filter(i=>i.type==='expandable').map(i=>[i.name,i.title,i.flatten===true,names(i.schema)]);
   out.ed_top=sch.filter(i=>i.type!=='expandable').map(i=>i.name);}
  return out;
}"""

def check(name, got, want):
    ok = got == want
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"\n   got  {got!r}\n   want {want!r}"))
    return ok

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await b.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.route("http://card.test/**", lambda r: r.fulfill(content_type="text/html", body="<html><body></body></html>"))
        await page.goto("http://card.test/")
        await page.add_script_tag(content=JS)
        o = await page.evaluate(EVALUATE)
        await b.close()

    ring_home = "var(--state-person-home-color, var(--state-active-color, var(--success-color)))"
    results = []
    t = lambda *a: results.append(check(*a))
    t("home row", o["home"], {"cls": "row home", "name": "Alex", "main": "Master Bedroom", "sub": "92% · Sensor", "subColor": "var(--success-color)", "ring": ring_home})
    t("away row", {k: o["away"][k] for k in ("cls", "main")} | {"since": o["away"]["sub"].startswith("since ")}, {"cls": "row away", "main": "Away", "since": True})
    t("zone row", {k: o["zone"][k] for k in ("cls", "main", "ring")}, {"cls": "row zone", "main": "Work", "ring": "var(--state-person-work-color, var(--state-person-zone-color, var(--info-color, var(--primary-color))))"})
    t("ring defaults follow HA's person colors", o["ring_default"], ["var(--state-person-home-color, var(--state-active-color, var(--success-color)))", "var(--state-person-not_home-color, var(--disabled-text-color))", "var(--state-person-work-color, var(--state-person-zone-color, var(--info-color, var(--primary-color))))", "var(--state-person-unknown-color, var(--disabled-text-color))"])
    t("a zone name with spaces is a lower-case slug", o["ring_space_zone"].startswith("var(--state-person-my_office-color,"), True)
    t("a configured zone color replaces the theme chain (no per-zone variable)", o["ring_zone_configured"], "var(--red-color)")
    t("theme person colors set the four rings", o["ring_resolve"]["theme"][:2] + [o["ring_resolve"]["theme"][3]], ["rgb(1, 1, 1)", "rgb(2, 2, 2)", "rgb(4, 4, 4)"])
    t("a zone uses the zone color", o["ring_resolve"]["theme"][2], "rgb(3, 3, 3)")
    t("a named zone beats the zone color", o["ring_resolve"]["zone_named"][2], "rgb(9, 9, 9)")
    t("home person color beats the global active color", o["ring_resolve"]["home_over_active"][0], "rgb(1, 1, 1)")
    t("without a person color home uses the active color", o["ring_resolve"]["active_only"][0], "rgb(7, 7, 7)")
    t("unknown row", {k: o["unknown"][k] for k in ("cls", "main", "sub")}, {"cls": "row unknown", "main": "Unknown", "sub": ""})
    t("slug rooms capitalised, names kept", [o["home"]["main"]], ["Master Bedroom"])
    t("avatar picture", o["avatar_pic"], "/p/a.png")
    t("avatar icon fallback", o["avatar_icon"], True)
    t("confidence tier colors", o["conf_tiers"], ["var(--success-color)", "var(--warning-color)", "var(--error-color)"])
    t("confidence hidden", o["conf_hidden"], "")
    t("confidence missing attribute", o["conf_missing"], "")
    t("basis labels", o["basis_label"], "92% · Motion")
    t("default basis labels", o["default_labels"], ["Face", "Radio", "Sensor", "Single occupancy", "Only option", "Narrowed", "Activity", "Occasion", "Habit", "Blocked", "Night", "Occupied", "Lingering", "Guess", "Guess", "No match", "Sighting", "Manual", "Garage cam", "Mystery"])
    t("a configured label replaces one built-in", [o["label_override"].endswith("Routine"), o["label_keeps_others"].endswith("Face")], [True, True])
    t("people auto lists every person entity", o["auto"], ["Alex", "Bo", "Cy", "Di"])
    t("people auto rows", o["auto_rows"], ["home", "zone", "away", "unknown"])
    t("people auto follows new people", o["auto_update"], [4, 5, 5])
    t("people auto with nobody", o["auto_none"], [0, "none"])
    t("custom colors", o["colors"], ["var(--red-color)", "#123456", "var(--blue-color)", True])
    h = o["height"]
    t("height: unset keeps the card as tall as its content, no inner scroll", [h["none"]["host"] > 300, h["none"]["ov"], h["none"]["scrolls"]], [True, "visible", False])
    t("height: a number is pixels, the list scrolls inside", [h["px"]["host"], h["px"]["card"], h["px"]["ov"], h["px"]["ob"], h["px"]["scrolls"]], [200, 200, "auto", "contain", True])
    t("height: the title stays in place", [h["px"]["title"], h["px"]["titleTop"]], [True, 8])
    t("height: a numeric string is pixels", h["str"]["host"], 200)
    t("height: CSS lengths", [h["vh"], h["calc"]], [True, 150])
    t("height: horizontal layout scrolls too", h["horizontal"], [60, "auto", True])
    t("height: bad values are errors", h["bad"], ["error"] * 6)
    t("height: empty values mean unset", h["unset_ok"], ["ok"] * 3)
    t("sort name", o["sort_name"], ["Alex", "Bo", "Cy", "Di"])
    t("sort home_first", o["sort_home"], ["Alex", "Cy", "Bo", "Di"])
    t("title", o["title"], "Family")
    t("avatar none", o["no_avatar"], True)
    t("ring off", o["no_ring"], True)
    t("since off", o["since_off"], "")
    t("away labels", o["labels"], ["Master Bedroom", "Out", "At work", "Unknown"])
    t("capitalize off", o["capital_off"], "master_bedroom")
    t("room attribute", o["room_attr"], "Attic")
    t("name override", o["name_override"], "Lex")
    t("no room sensor", o["no_room_sensor"], "Home")
    t("missing person", o["missing_person"], "Unknown")
    t("config errors", o["errors"], ["error"] * 5)
    t("horizontal defaults hide name and room", o["h_default"], ["column", "none", "none"])
    t("horizontal can show them", o["h_shown"], ["block", "block"])
    t("vertical can hide name", o["v_hide_name"], "none")
    t("only_home filters", o["only_home"], [1, ""])
    t("only_home hides empty card", o["only_home_empty"], "none")
    t("hide_when_empty false keeps the card with the empty text", o["keep_empty"], ["", False, "Nobody home", 0])
    t("empty_text can be set", o["keep_custom"], "All out")
    t("the empty text goes when someone is home", o["keep_back"], ["", True, 1])
    t("empty text only with only_home", o["not_only_home_no_text"], True)
    t("only_home reappears", o["only_home_back"], [1, ""])
    t("horizontal card size", [o["h_grid"], o["h_grid_avatars"]], [1, 2])
    t("bad layout", o["bad_layout"], "error")
    t("more_info_entity", o["mi"], ["sensor.ra", "sensor.rc", "person.a", "light.z"])
    t("bad more_info_entity", o["bad_mi"], "error")
    t("more-info", o["more_info"], ["person.a", "person.a"])
    t("action none", o["none"], [0, True])
    t("perform-action", o["call"], [["light", "turn_on", {"brightness": 5}, {"entity_id": "light.x"}]])
    t("navigate", o["nav"], ["/lovelace/foo"])
    t("unrelated ignored", o["unrelated"], 0)
    t("related redraws", o["related"], 1)
    t("rows updated in place", [o["in_place"], o["after"]], [True, ["Kitchen", "70% · Habit"]])
    t("zone name change redraws", o["zone_change"], [2, "Office"])
    t("goes away", o["went_away"], ["Away", True])
    t("default secondary lines", o["sec_default"], {"name": "", "sub": "92% · Sensor", "nameSubColor": ""})
    t("activity under the room", o["sec_activity_room"]["sub"], "Watching TV")
    t("activity under the name", [o["sec_activity_name"]["name"], o["sec_activity_name"]["sub"]], ["Watching TV", "92% · Sensor"])
    t("confidence under the name, activity under the room", [o["sec_swap"]["name"], o["sec_swap"]["nameSubColor"], o["sec_swap"]["sub"]], ["92% · Sensor", "var(--success-color)", "Watching TV"])
    t("room line can be none", o["sec_none"]["sub"], "")
    t("confidence.show false still hides the default line", o["sec_old_show_false"]["sub"], "")
    t("room_secondary wins over confidence.show", o["sec_old_show_false_explicit"]["sub"], "92% · Sensor")
    t("away and zone rows keep since, no secondary under the name", [[r["name"], r["sub"].startswith("since ") or r["sub"]] for r in o["sec_away_rows"]], [["", True], ["", True], ["", ""]])
    t("unknown activity shows nothing", o["sec_unknown_activity"]["sub"], "")
    t("room without an Activity sensor shows nothing", o["sec_no_device"]["sub"], "")
    t("device renamed by the user", o["sec_device_name_by_user"], "Cooking")
    t("room name as a slug", o["sec_slug"], "Watching TV")
    t("activity.sensors override", o["sec_override"], "Lifting")
    t("no registry in hass", o["sec_no_registry"], "")
    t("activity follows its sensor", o["sec_updates"], ["Watching TV", "Reading"])
    t("show_name false hides the line under the name", o["sec_hide_name"], "none")
    t("another platform's sensor is not used", o["sec_ignored_wrong_entity"], "Watching TV")
    t("bad secondary values", o["sec_bad"], ["error", "error"])
    t("editor registered", o["editor_registered"], True)
    t("editor shows the defaults", o["ed_defaults"], ["vertical", True, True, "none", "confidence", True, 40, True, "config", "confidence", True, {"action": "more-info"}, {"action": "none"}])
    t("editor defaults follow the layout and the old option", o["ed_horizontal"], [False, False, "none"])
    t("editor shows explicit values", o["ed_explicit"], [False, False])
    t("editor hides empty-card fields without only_home", o["ed_only_home_fields"], [False, True])
    t("editor offers both secondary lines", o["ed_secondary_fields"], [True, True])
    t("editor writes only the change", o["ed_change_one"], {"people": [{"entity": "person.a"}], "room_secondary": "activity"})
    t("editor writes a nested change alone", o["ed_change_nested"], {"people": [{"entity": "person.a"}], "room_secondary": "activity", "confidence": {"attribute": "conf"}})
    t("editor keeps earlier changes", o["ed_change_title"]["title"], "Family")
    t("editor form shows the new value", o["ed_form_refreshed"], "activity")
    t("editor keeps other settings", o["ed_keeps_others"], {"people": [{"entity": "person.a"}], "tap_action": {"action": "navigate", "navigation_path": "/x"}, "ring": False})
    t("editor ignores an unchanged form", o["ed_no_change"], None)
    t("grid options", o["grid"], {"columns": 12, "min_columns": 4, "rows": 4, "min_rows": 4})
    t("stub", o["stub"], {"people": [{"entity": "person.q"}]})
    t("registered", o["registered"], True)
    t("preview enabled", o["preview"], True)
    t("preview lists every person", o["stubs"]["all"], {"people": [{"entity": "person.amy"}, {"entity": "person.bob"}, {"entity": "person.zed"}]})
    t("preview without people keeps the sample", [o["stubs"]["none"], o["stubs"]["nohass"]], [{"people": [{"entity": "person.example"}]}] * 2)
    t("editor shows the default confidence levels", o["ed_thr_default"], {"high": 80, "medium": 50})
    t("editor writes a changed level alone", o["ed_thr"]["confidence"], {"thresholds": {"high": 90}})
    t("editor writes the room attribute", o["ed_room_attr"], "room")
    t("editor shows the maps that are set", o["ed_maps_shown"], [{"work": "At work"}, {"living room": "sensor.a"}, {"sensor": "Motion"}])
    t("editor replaces a whole map", o["ed_labels"]["labels"], {"work": "At the office", "gym": "Gym"})
    t("editor drops a key removed from a map", o["ed_label_removed"], {"labels": {"work": "At work"}})
    t("editor removes emptied maps", [o["ed_cleared"].get("away"), o["ed_cleared"].get("activity"), o["ed_cleared"].get("confidence")], [None, None, None])
    t("editor writes a new activity map", o["ed_sensors_set"], {"sensors": {"den": "sensor.d"}})
    t("editor top fields", o["ed_top"], ["title", "people"])
    t("editor groups", o["ed_groups"], [
        ["content", "Content", True, ["show_name", "show_room", "name_secondary", "room_secondary", "capitalize_room", "room_attribute"]],
        ["behavior", "Behavior", True, ["only_home", "sort"]],
        ["appearance", "Appearance", True, ["layout", "height", "avatar", "avatar_size", "ring"]],
        ["confidence", "Confidence source", False, ["attribute", "basis_attribute", "basis_labels", "high", "medium"]],
        ["activity", "Activity sensors", False, ["sensors"]],
        ["colors", "Colors", False, ["home", "away", "zone", "unknown", "high", "medium", "low", "name", "room", "secondary"]],
        ["away", "Away", False, ["show_since", "labels"]],
        ["interactions", "Interactions", True, ["tap_action", "hold_action", "double_tap_action", "more_info_entity"]],
    ])
    t("no page errors", errors, [])
    print("ALL PASS" if all(results) else "FAILURES")
    return 0 if all(results) else 1

sys.exit(asyncio.run(main()))
