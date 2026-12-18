// Frame-accurate edit list. Coordinates are x, z, yaw, pitch, eye, roll.
// Camera motion is evaluated by the same Three.js engine as the live game.
export const fps=24
export const edit=[
  {name:'leader',frames:14},
  {name:'video',id:'store',frames:81,from:[.72,6.25,.231,-.072],to:[.479,1.27,.038,-.027],walk:1.49},
  {name:'staff',id:'store',frames:53,from:[.291,-1.714,.061,.119],to:[.185,-7.154,-.052,-.358,1.318,.147],walk:2.05},
  {name:'fall',id:'threshold',frames:76,from:[-.67,8.151,.17,-.29,1.133,-.146],to:[-.527,5.426,-.249,.032,1.614,.015],walk:1.3},
  {name:'chairs',id:'threshold',frames:49,from:[-.262,4.298,-.674,-.154,1.526],to:[.521,3.54,-.771,.37,1.67]},
  {name:'table',id:'threshold',frames:38,from:[-2.714,-1.552,.197,-.194,1.269],to:[-2.831,-2.473,.253,-.257,.961]},
  {name:'cue',frames:35},
  {name:'basin',id:'dry-hall',frames:81,from:[2.12,7.63,.739,-.229,1.586],to:[1.391,6.682,1.08,-.084,1.485]},
  {name:'stairs',id:'court-4',frames:62,from:[3.76,9.26,.427,.114,1.531],to:[.94,6.93,.138,.563,1.637,.034]},
  {name:'door',id:'canopy',frames:46,from:[31.928,.271,-1.524,-.054],to:[35.015,.013,-1.569,-.028],walk:2.01},
  {name:'highway',id:'last-fill',frames:47,from:[0,30.631,-.002,-.022],to:[-.15,24.863,.364,.113,1.636,-.048],walk:2.141},
  {name:'broadcast',id:'relay',frames:39,from:[-4.341,16.283,.165,.076,1.459,-.081],to:[-4.622,12.061,.295,.213,1.574,.033],walk:1.76},
  {name:'waiting',id:'threshold',frames:49,from:[.245,8.574,-.285,-.046],to:[.143,7.681,.012,.115],enemy:true},
  {name:'run',id:'threshold',frames:31,from:[-.16,.31,.116,.008],to:[-.487,-5.113,-.238,-.145,1.535,-.091],walk:3.213},
  {name:'other',id:'inversion-4',frames:29,from:[4.31,8,.213,.253],to:[3.462,6.49,.401,.716,1.26,.104]},
  {name:'heart',id:'heart-4',frames:24,from:[-4.79,10,-.212,.492],to:[-3.694,7.41,-.414,.162,.97,-.041]},
  {name:'burn',id:'camp',frames:18,from:[2.61,8.25,.908,-.17],to:[2.014,7.567,.997,-.214,1.336]},
  {name:'rain',id:'cathedral-4',frames:16,from:[-2.51,10,-.16,.166],to:[-2.16,8.987,-.29,.354,1.29,-.053]},
  {name:'pursuit',id:'threshold',frames:53,from:[-.038,6.037,.031,.034],to:[.128,8.619,.014,.124,1.502,-.12],enemy:true,walk:2.84},
  {name:'break',frames:13},
  {name:'title',frames:91},
]
let frame=0
for(const shot of edit){shot.start=frame;frame+=shot.frames}
export const frameCount=frame
