'use strict';
// Author's adaptations of the Anubis cards. Times are relative to the shown
// phase, not a reconstruction of a match demo. Point indices are zero-based.
function prepareAnubis(cards){
 const nades=new Map(cards.filter(c=>c.map==='anubis'&&c.ref).map(c=>[c.ref,c]));
 const path=(count,points,...throws)=>({count,points,throws,nav:'anubis'});
 const shot=(id,player,anchor,nade,at=0,after)=>{
  const {tag:kind,zone:target,flight}=typeof nade==='number'?nades.get(nade):nade;
  return {id,player,anchor,kind,target,flight:Number(flight),at,recover:1.1,...(typeof nade==='number'?{ref:nade}:{}),...(after?{after}:{})};
 };
 const flash=(x,y)=>({tag:'Флеш',zone:[x,y],flight:1.6});
 const fire=(x,y)=>({tag:'Огонь',zone:[x,y],flight:2});
 const smoke=(x,y)=>({tag:'Дым',zone:[x,y],flight:3.5});
 const ruins=[174,363,'knife'],stairs=[258,345,'knife'],mid=[245,345,'knife'];
 const gate=[89,230,'ak'],plantB=[125,211,'ak'],plantA=[310,119,'ak'];
 const doors=[226,189,'ak'],main=[331,144,'ak'];
 const water=[268,237,'ak'],canal=[225,233,'ak'],box=[156,236,'ak'];
 const ct=[180,56,'knife'],guardA=[326,120],heaven=[265,96],guardB=[114,175],con=[154,228];
 const plans={
  'T/B':[
   path(2,[ruins,[133,253,'ak'],[105,250,'ak',.5,'go'],gate,plantB],
    shot('pillar',2,1,24,.5)),
   path(1,[ruins,[117,275,'nade'],[133,280,'ak',.8,'go'],gate,plantB],
    shot('temple',1,1,43,2,'pillar'),shot('go',1,2,26,.1,'temple')),
   path(2,[stairs,water,canal,[177,240,'walk-ak'],[152,225,'ak',.5,'go'],[139,224],[124,219]])
  ],
  'T/g2':[
   path(2,[stairs,water,[225,233,'walk-ak',7],[162,235,'ak',.25,'entry'],[152,225],plantB]),
   path(2,[stairs,water,[225,233,'walk-ak',9],[150,245,'ak',1,'entry'],box,plantB],
    shot('back',2,3,20,3)),
   path(1,[ruins,[117,275,'ak'],[133,280,'ak',1.2,'entry'],gate,plantB],
    shot('entry',1,2,26,.2,'back'))
  ],
  'T/B-fast':[
   path(2,[ruins,[105,250,'ak',.2,'first'],gate,plantB]),
   path(2,[ruins,[117,275,'nade'],[133,253,'ak',.3,'second'],gate,[119,201]],
    shot('deep',1,1,43)),
   path(1,[ruins,[133,264,'nade'],[133,280,'ak'],[105,250]],
    shot('cut',1,1,21),shot('first',1,2,26,.3,'cut'),shot('second',1,2,26,2.1,'cut'))
  ],
  'T/A':[
   path(3,[stairs,water,[295,203,'nade'],[313,189,'ak'],[331,144,'ak',.3,'pop'],plantA],
    shot('sky',2,2,16,5.5),shot('fountain',1,3,18,0,'sky')),
   path(2,[mid,[191,257,'ak'],[191,252,'ak',5.4,'doors'],[200,220,'ak'],doors,[254,150,'ak',.3,'pop'],[290,135],plantA],
    shot('doors',1,1,29),shot('pop',2,5,flash(304,122),0,'fountain'))
  ],
  'T/A-fast':[
   path(3,[stairs,water,[265,198,'nade'],[295,203,'ak'],[313,189,'ak',.15,'sky'],main,plantA],
    shot('site',2,2,19),shot('sky',3,3,16,.9,'site'),shot('fire',1,4,18)),
   path(2,[mid,[183,270,'ak'],[200,220,'ak',.8,'sky'],doors,[254,150]],
    shot('water',1,1,31))
  ],
  'T/falcons':[
   path(2,[mid,[200,220,'ak',4.5,'first'],doors,[254,150,'ak',.5,'second'],[290,135],[269,99]],
    shot('first',2,1,flash(226,177),.7,'doors'),shot('second',2,3,flash(310,124),1,'fire')),
   path(2,[mid,[191,257,'ak'],[200,220,'ak',4.6,'first'],doors,[233,150,'ak',1,'second'],[290,135],plantA],
    shot('doors',2,1,29,45)),
   path(1,[stairs,water,[313,189,'ak'],[331,144,'ak',.5,'second'],plantA],
    shot('fire',1,2,18,7,'first'))
  ],
  'T/tempo':[
   path(3,[mid,[191,257,'ak'],[191,252,'ak',5.4,'open'],[200,220,'ak'],doors,[254,150,'ak',.3,'light'],[290,135],plantA],
    shot('open',1,1,29),shot('light',2,5,flash(306,113),.3,'fire')),
   path(2,[stairs,water,[295,203,'nade'],[313,189,'ak',1,'light'],main,plantA],
    shot('sky',1,2,16,29),shot('fire',2,3,18,1,'sky'))
  ],
  'T/palace':[
   path(2,[ruins,[156,302,'ak'],[105,250,'ak',.3,'light'],gate,plantB],shot('bridge',1,1,30)),
   path(1,[ruins,[133,264,'nade'],[133,280,'ak',.5,'light'],gate,plantB],
    shot('box',1,1,21,14.5,'doors'),shot('light',1,2,26,0,'box')),
   path(2,[mid,[191,257,'ak'],[191,252,'ak',5.5,'doors'],[200,220,'ak'],doors,[226,134,'walk-ak'],[190,149],[166,165,'ak',.3,'light'],[142,177],[151,186]],
    shot('doors',1,1,29))
  ],
  'T/eco':[
   path(4,[ruins,[105,250,'pistol',.15,'first'],[89,230,'pistol'],[125,211,'pistol']]),
   path(1,[ruins,[117,275,'nade'],[133,280,'pistol'],[105,250,'pistol']],
    shot('temple',1,1,43),shot('first',1,2,26,0,'temple'),shot('second',1,2,26,2,'first'))
  ],
  'CT/B':[
   path(1,[[117,174,'m4',.25,'light'],[113,193],[117,174]]),
   path(1,[[153,226,'walk-m4',.5,'light'],[139,224],[130,206]]),
   path(1,[[227,168,'m4'],[190,149],[125,157],[115,176]],shot('light',1,2,39,5.5,'deny')),
   path(1,[[192,80],[164,91],[123,117],[125,157]],shot('deny',1,2,38,17,'cut')),
   path(1,[[182,72],[154,113],[121,158]],shot('cut',1,0,36,1.2))
  ],
  'CT/A':[
   path(1,[[336,106,'m4',.25,'light'],[326,120],[311,111]]),
   path(1,[heaven,[279,132,'m4',.55,'light'],[299,118]],shot('he',1,1,35,17,'cut')),
   path(1,[[227,168],[241,156],[254,150]],shot('light',1,1,33,.3,'he')),
   path(1,[[143,88],guardB],shot('cut',1,0,32,.2)),
   path(1,[con,[156,236]])
  ],
  'CT/carpet':[
   path(1,[ct,[329,157,'m4',.2,'light'],[315,184,'m4',.7],guardA]),
   path(1,[ct,heaven,[272,112]],shot('stairs',1,0,smoke(273,264),.15),shot('light',1,1,34,2,'carpet')),
   path(1,[ct,[228,172],[241,156]],shot('carpet',1,1,fire(311,231))),
   path(1,[ct,guardB]),path(1,[ct,con])
  ],
  'CT/double':[
   path(1,[[329,156,'m4',.2,'first'],[312,185,'m4',.1,'second'],[295,203,'m4',.5],[329,156]]),
   path(1,[heaven,[276,117]],shot('fire',1,0,fire(273,264),.4),shot('second',1,0,34,1,'first')),
   path(1,[[228,172],[238,156]]),
   path(1,[[161,232,'m4',.1,'first'],[178,240,'m4',.1,'second'],con],
    shot('first',1,0,flash(221,233),0,'fire')),
   path(1,[guardB,[119,189]])
  ],
  'CT/long':[
   path(1,[ct,[101,213,'m4',.25,'light'],[92,228,'m4',.65],[112,201]],
    shot('molly',1,1,fire(106,249))),
   path(1,[ct,[125,157,'m4',.65,'light'],[109,203],guardB],
    shot('light',1,1,39,.4,'molly')),
   path(1,[ct,con]),path(1,[ct,guardA]),path(1,[ct,heaven])
  ],
  'CT/retake':[
   path(1,[[162,160,'m4'],[151,167,'m4',.25,'light'],[142,177],[130,198]],
    shot('cut',1,0,smoke(102,269)),shot('back',1,0,37,1.9)),
   path(1,[[125,157,'m4',.5,'light'],[111,193],[125,211]],shot('light',1,0,39,4.8,'back')),
   path(1,[[156,233,'walk-m4'],[152,225,'m4',.6,'light'],[126,208]])
  ]
 };
 for(const card of cards.filter(c=>c.map==='anubis'&&c.tab==='calls')){
  const key=card.id.slice('anubis/calls/'.length),tracks=plans[key];
  if(!tracks)continue;
  if(key==='CT/retake')card.roster=3;
  const refs=tracks.flatMap(t=>t.throws.map(s=>s.ref));
  card.links=[...new Set(refs.filter(Boolean))];
  if(refs.includes(undefined))card.steps=[...card.steps,'Броски без карточки показаны схематично. Перед тренировкой уточните прицел на сервере.'];
  const raw=tracks.map(t=>({...t,points:t.points.map(([x,y,rate,wait=0,event])=>
   [x,y,rate||(card.team==='T'?'ak':'m4'),wait,null,event])}));
  card.tracks=cleanTracks(raw,p=>p,'anubis',card.roster);
  card.routes=card.tracks.map(trackLine);
  card.counts=card.tracks.map(t=>t.count);
  card.legend=card.tracks.map((t,i)=>(t.count===1?'Игрок ':'Игроки ')+groupName(card.tracks,i));
  delete card.marks;
 }
}
