// The hangar. Real units: kg, metres, watts, newtons, metres per second.
// cruise: speed used for air starts and par times. app: approach speed with full flap. vr: lift-off speed.
// stall: angle of attack (radians) where the wing lets go. pmax: roll rate limit (rad/s). loop: 1 if it can loop.
export const PLANES=[
 {id:'wren',name:'Wren 172',kind:'Trainer',note:'Slow, steady and forgiving. The best place to start.',
  mass:1050,S:16.2,b:11,c:1.47,len:8.3,CL0:.3,CLa:4.8,stall:.27,CD0:.03,e:.76,gMax:3.8,gMin:-1.5,
  engine:'prop',power:138e3,static:2700,flap:[0,.35,.65,.95],flapDrag:[0,.012,.028,.055],roll:.05,pmax:1.5,
  cruise:56,app:33,vr:29,vne:84,loop:0,ring:1,gear:{h:1.25,main:.35,nose:-1.75,track:1.25},eye:[-.25,.62,-.35],fixed:true},
 {id:'jester',name:'Jester S2',kind:'Aerobatic biplane',note:'Rolls in under two seconds. Made for loops.',
  mass:720,S:12.4,b:6.1,c:1.02,len:5.8,CL0:.06,CLa:4.6,stall:.29,CD0:.042,e:.72,gMax:6.5,gMin:-4.5,
  engine:'prop',power:235e3,static:4400,flap:[0],flapDrag:[0],roll:.085,pmax:4,
  cruise:66,app:42,vr:33,vne:98,loop:1,ring:1,gear:{h:1.3,main:-.75,nose:3.0,track:.95,tail:true},eye:[0,.62,1.0],fixed:true},
 {id:'kestrel',name:'Kestrel Mk V',kind:'1940s fighter',note:'A thousand horses and a long nose. Fast and graceful.',
  mass:3100,S:22.5,b:11.2,c:2.05,len:9.1,CL0:.1,CLa:4.7,stall:.28,CD0:.021,e:.82,gMax:7.5,gMin:-3.5,
  engine:'prop',power:1080e3,static:14500,flap:[0,.35,.75],flapDrag:[0,.015,.06],roll:.065,pmax:2.4,
  cruise:125,app:52,vr:44,vne:205,loop:1,ring:1.35,gear:{h:1.75,main:-.95,nose:4.6,track:1.5,tail:true},eye:[0,.86,.75]},
 {id:'meridian',name:'Meridian 700',kind:'Twin-jet airliner',note:'Sixty tonnes. Plan every turn early.',
  mass:60000,S:125,b:34,c:4.1,len:37,CL0:.22,CLa:5,stall:.25,CD0:.022,e:.8,gMax:2.5,gMin:-.5,
  engine:'jet',thrust:232e3,flap:[0,.45,.85,1.25],flapDrag:[0,.015,.04,.085],roll:.035,pmax:.4,
  cruise:125,app:72,vr:70,vne:185,loop:0,ring:2.6,gear:{h:3.7,main:.9,nose:-13.2,track:3.6},eye:[-.5,1.1,-14.6]},
 {id:'talon',name:'Talon F-9',kind:'Fighter jet',note:'Afterburner above 90% throttle. Climbs straight up.',
  mass:11500,S:30,b:10,c:3.4,len:15,CL0:.02,CLa:3.7,stall:.42,CD0:.019,e:.78,gMax:9,gMin:-3,
  engine:'jet',thrust:82e3,burner:135e3,flap:[0,.3],flapDrag:[0,.03],roll:.09,pmax:4.4,
  cruise:200,app:72,vr:68,vne:400,loop:1,ring:2.3,gear:{h:1.95,main:.8,nose:-4.1,track:1.35},eye:[0,1.02,-4.1]},
 {id:'heron',name:'Heron 18',kind:'Glider',note:'No engine. Circle in rising air under the clouds to stay up.',
  mass:430,S:10.6,b:18,c:.6,len:6.9,CL0:.35,CLa:5.6,stall:.23,CD0:.0095,e:.94,gMax:5,gMin:-2.5,
  engine:'none',flap:[0,-.12,-.22],flapDrag:[0,.03,.065],airbrake:true,roll:.05,pmax:.8,
  cruise:32,app:27,vr:22,vne:72,loop:0,ring:1,gear:{h:.72,main:.1,nose:-1.6,track:.6},eye:[0,.42,-1.15],fixed:true}
];
export const planeById=id=>PLANES.find(p=>p.id===id)||PLANES[0];
