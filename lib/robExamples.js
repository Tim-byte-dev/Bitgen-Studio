// bitGen Studio — lib/robExamples.js (3.572.0): WORKED EXAMPLES for the 📏 Sketcher's building language - the two nearest to what is asked for go with it to the
// language model (lib/robBuild.js), which copies a way of doing it far better than it follows a description of one. Every one is built and checked by
// scripts/test-rob572-ui.js: closed bodies, nothing in the air, nothing running into anything else. All of them our own.
"use strict";
module.exports = [
  { words: "mounting plate for a motor with a big hole in the middle, slots and four screw holes M4", script: `# plan: one plate 90 x 70 x 6 flat on the ground; a 32 mm hole in the middle; M4 holes near the corners; a slot at each side
let w = 90
let d = 70
let h = 6
plate = box w=w d=d h=h r=5 at=0,0,0
hole plate d=32 at=0,0 through
hole plate screw=M4 at=(-w/2+8,-d/2+8)(w/2-8,-d/2+8)(w/2-8,d/2-8)(-w/2+8,d/2-8) through
for i 0 1: slot_{i} = box w=5 d=22 h=h*3 r=2.4 at=(i*2-1)*(w/2-14),0,-h
cut plate slot_0 slot_1
color plate steel
expect size plate = w,d,h
expect through plate = 7` },
  { words: "bird house nesting box with a pitched roof and a round hole", script: `# plan: a floor, two sides, a front and a back with a pointed top, two roof boards lying on the slopes; the front has a round hole
let w = 150
let d = 150
let t = 15
let side = 180
let peak = side + w/2
front = extrude plane=front pts=(-w/2,0)(w/2,0)(w/2,side)(0,peak)(-w/2,side) h=t at=0,-d/2,0
back = extrude plane=front pts=(-w/2,0)(w/2,0)(w/2,side)(0,peak)(-w/2,side) h=t at=0,d/2-t,0
left = box w=t d=d-2*t h=side-t at=-w/2+t/2,0,0
right = box w=t d=d-2*t h=side-t at=w/2-t/2,0,0
floor = box w=w-2*t d=d-2*t h=t at=0,0,0
hole front side=front d=32 at=0,140 through
# the slopes are 45 degrees: a roof board is an outline seen from the front, pulled back over the whole depth
let o = 30
let k = t*sqrt(2)
roof_l = extrude plane=front pts=(-w/2-o,side-o)(0,peak)(0,peak+k)(-w/2-o,side-o+k) h=d+40 at=0,-d/2-30,0
roof_r = extrude plane=front pts=(w/2+o,side-o)(0,peak)(0,peak+k)(w/2+o,side-o+k) h=d+40 at=0,-d/2-30,0
perch = cylinder r=4 h=40 at=0,0,0
turn perch x=90
move perch to=0,-d/2-20,101
color front pine
color back pine
color left pine
color right pine
color floor pine
color roof_l walnut
color roof_r walnut
expect touch roof_l front
expect touch perch front` },
  { words: "desk organiser pen holder tray with compartments", script: `# plan: a tray 200 x 100 x 40 cut out into two parts, a pen cup standing in a corner of it as one piece
let w = 200
let d = 100
let t = 3
body = box w=w d=d h=40 r=8 at=0,0,0
room1 = box w=110-t d=d-2*t h=60 r=5 at=-w/2+t+(110-t)/2,0,t
room2 = box w=w-110-2*t d=44 h=60 r=5 at=w/2-t-(w-110-2*t)/2,-d/2+t+22,t
cut body room1 room2
cup = cylinder r=24 h=95 at=w/2-26,d/2-26,0
join body cup
inside = cylinder r=21 h=95 at=w/2-26,d/2-26,t
cut body inside
fillet body 1 bottom
color body navy
expect size body = w,d,95` },
  { words: "toy car wooden with four wheels and axles", script: `# plan: a body seen from the side pulled across; two axles through it; four wheels on the axles, their lowest point on the ground
let r = 16
let wide = 44
body = extrude plane=side pts=(-65,10)(65,10)(65,34)(38,38)(22,58)(-28,58)(-42,38)(-65,34) h=wide r=4 at=-wide/2,0,0
hole body side=left d=8.4 at=(-40,r)(40,r) through
for i 0 1: axle_{i} = cylinder r=4 h=wide+22 at=0,0,0
turn axle_0 y=90
turn axle_1 y=90
move axle_0 to=0,-40,r-4
move axle_1 to=0,40,r-4
wheel = cylinder r=r h=9 at=0,0,0
fillet wheel 1.5 all
hole wheel d=8 at=0,0 through
turn wheel y=90
move wheel to=-wide/2-5.5,-40,0
wheel_b = copy wheel by=0,80,0
wheel_c = copy wheel by=wide+11,0,0
wheel_d = copy wheel by=wide+11,80,0
color body pine
color wheel red
color wheel_b red
color wheel_c red
color wheel_d red
expect touch wheel axle_0
expect clear wheel body 0.5` },
  { words: "garden bench seat with a back, outdoor, slats", script: `# plan: two end frames (legs + arm), three seat slats lying on the rails, two back slats standing on the last seat slat's line against the back legs
let w = 1200
let t = 45
let seat = 430
for i 0 1: leg_f{i} = box w=t d=70 h=seat at=(i*2-1)*(w/2-80),-180,0
for i 0 1: leg_b{i} = box w=t d=70 h=850 at=(i*2-1)*(w/2-80),200,0
for i 0 1: rail_{i} = box w=t d=310 h=90 at=(i*2-1)*(w/2-80),10,seat-90
for i 0 2: seat_{i} = box w=w d=110 h=30 at=0,-160+i*125,seat
for i 0 1: back_{i} = box w=w d=25 h=110 at=0,152.5,seat+110+i*170
fillet seat_0 4 top
group bench = leg_f0 leg_f1 leg_b0 leg_b1 rail_0 rail_1 seat_0 seat_1 seat_2 back_0 back_1
expect touch back_0 leg_b0
expect top bench = 850` },
  { words: "bedside cabinet cupboard with a drawer and handle", script: `# plan: carcass of five boards, a drawer front with its box behind it, a knob on the front; 2 mm of room round the drawer
let w = 450
let d = 400
let h = 550
let t = 18
left = box w=t d=d h=h-t at=-w/2+t/2,0,0
right = box w=t d=d h=h-t at=w/2-t/2,0,0
top = box w=w d=d h=t at=0,0,h-t
shelf = box w=w-2*t d=d h=t at=0,0,h-t-180
floor = box w=w-2*t d=d h=t at=0,0,60
back = box w=w-2*t d=6 h=h-t-60-t-180-0 at=0,d/2-3,60+t
let inside = w - 2*t
drawer = box w=inside-4 d=d-10 h=160 at=0,-5+3,h-t-162
room = box w=inside-40 d=d-46 h=160 at=0,-2,h-t-162+12
cut drawer room
knob = cylinder r=14 h=22 at=0,0,0
fillet knob 4 top
turn knob x=90
move knob to=0,-d/2-8,h-t-162+66
color left oak
color right oak
color top oak
color shelf oak
color floor oak
color back mdf
color drawer white
color knob brass
expect size top = w,d,t` },
  { words: "pipe clamp holder clip for a cable or tube on the wall, 3D print", script: `# plan: a ring round the pipe, a flat foot each side with a screw hole, one piece, printed lying down
let pipe = 20
let wall = 4
let ri = pipe/2 + 0.3
let ro = ri + wall
let wide = 18
arch = cylinder r=ro h=wide at=0,0,0
foot = box w=2*ro+36 d=wall h=wide at=0,-ro+wall/2,0
join arch foot
bore = cylinder r=ri h=wide*3 at=0,0,-wide
cut arch bore
hole arch side=back screw=M4 at=(-ro-9,wide/2)(ro+9,wide/2) through
color arch black
expect size arch = 2*ro+36,2*ro,wide` },
  { words: "chess pawn piece turned on a lathe, candlestick, finial", script: `# plan: one outline (radius, height) turned round the upright line, a ball on top, one piece
base = revolve pts=(0,0)(16,0)(16,5)(13,8)(8,12)(6,24)(6,34)(10,37)(10,39)(0,39) at=0,0,0
head = sphere r=9.5 at=0,0,36
join base head
color base maple
expect bodies base = 1` },
  { words: "rack with hooks for keys, coats, tools on the wall", script: `# plan: a board against the wall (its back at y = 0), five bent hooks in a row in it, two screw holes
let w = 300
board = box w=w d=15 h=60 at=0,-7.5,0
fillet board 3 all
hole board side=front d=4.5 csk=9 at=(-w/2+15,40)(w/2-15,40) through
for i 0 4: hook_{i} = pipe pts=(0,-15,20)(0,-45,20)(0,-45,40) r=3 bend=9 at=-110+i*55,0,0
color board oak
for i 0 4: color hook_{i} black` },
  { words: "spur gears two gears meshing, gearbox", script: `# plan: two gears with the same module; the distance between their middles = module * (teeth1 + teeth2) / 2, the second turned half a tooth
let m = 2
let a = 24
let b = 12
big = gear teeth=a module=m h=8 bore=6 at=0,0,0
small = gear teeth=b module=m h=8 bore=5 at=0,0,0
turn small z=180/b about=0,0,0
move small by=m*(a+b)/2+0.3,0,0
hub = tube r=8 wall=5 h=14 at=0,0,8
join big hub
color big brass
color small steel
expect clear big small 0.05` },
];
