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
  out.registered=window.customCards.some(c=>c.type==='person-presence-card');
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

    ring_home = "var(--state-active-color, var(--success-color))"
    results = []
    t = lambda *a: results.append(check(*a))
    t("home row", o["home"], {"cls": "row home", "name": "Alex", "main": "Master Bedroom", "sub": "92% · Sensor", "subColor": "var(--success-color)", "ring": ring_home})
    t("away row", {k: o["away"][k] for k in ("cls", "main")} | {"since": o["away"]["sub"].startswith("since ")}, {"cls": "row away", "main": "Away", "since": True})
    t("zone row", {k: o["zone"][k] for k in ("cls", "main", "ring")}, {"cls": "row zone", "main": "Work", "ring": "var(--info-color, var(--primary-color))"})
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
    t("grid options", o["grid"], {"columns": 12, "min_columns": 4, "rows": 4, "min_rows": 4})
    t("stub", o["stub"], {"people": [{"entity": "person.q"}]})
    t("registered", o["registered"], True)
    t("no page errors", errors, [])
    print("ALL PASS" if all(results) else "FAILURES")
    return 0 if all(results) else 1

sys.exit(asyncio.run(main()))
