"""Identify original science_lab geometry without editing uploaded JSON.
All coordinates and sizes are derived locally from source parts. Missing group cords clone the existing model.
"""
import math

def close(a,b,tol=.0002): return abs(a-b)<=tol
def matches(p,dims,z=None,color=None,kind=None):
    return (len(p)==9 and p[0]=='room' and all(close(a,b) for a,b in zip(p[4:7],dims))
            and (z is None or close(p[3],z)) and (color is None or p[7].lower()==color)
            and (kind is None or p[8]==kind))

def identify(room):
    if '과학실' not in room.get('name','') and '실험실' not in room.get('name',''):
        return [],[]
    parts=room['parts']; H=room['size'][2]
    sinks=[];cords=[]
    for i,p in enumerate(parts):
        # Basin rim + dark interior + vertical faucet post + horizontal spout.
        if not matches(p,(.46,.67,.012),.855,'a5b1b8',0):continue
        x,y=p[1:3]
        inner=[q for q in parts if matches(q,(.39,.59,.009),.868,'74858c',0) and close(q[1],x) and close(q[2],y)]
        stem=[q for q in parts if matches(q,(.0441,.042,.23),.87,'a5b1b8',1) and abs(q[1]-x)<.24 and close(q[2],y)]
        spout=[q for q in parts if matches(q,(.22,.041,.04),1.08,'a5b1b8',0) and abs(q[1]-x)<.24 and close(q[2],y)]
        if len(inner)!=1 or len(stem)!=1 or len(spout)!=1:continue
        q=spout[0];s=stem[0];direction=1 if q[1]>s[1] else -1
        # At the outlet end, just below the existing horizontal spout.
        sinks.append({'outlet':[q[1]+direction*(q[4]/2-.012),q[2],q[3]-.003],
                      'basin':[x,y,inner[0][3]+inner[0][6]+.004]})
    for i,p in enumerate(parts):
        # Original hanging cord is a narrow elongated ellipsoid; identify
        # its existing socket body and the two matching face plates.
        if not (matches(p,(.0147,.014,1.597),1.003,'a5b1b8',1) and close(p[3]+p[6],H)):continue
        x,y=p[1:3]
        plugs=[(j,q) for j,q in enumerate(parts) if matches(q,(.094,.088,.24),.77,'fffdf6',0) and close(q[1],x) and close(q[2],y)]
        plates=[(j,q) for j,q in enumerate(parts) if matches(q,(.045,.012,.047),None,'a5b1b8',0) and close(q[1],x) and close(abs(q[2]-y),.046) and (close(q[3],.81) or close(q[3],.91))]
        if len(plugs)!=1 or len(plates)!=2:continue
        cords.append({'lineIndex':i,'plugIndices':[plugs[0][0],*[j for j,q in plates]],'anchor':[x,y,H],'length':p[6]})
    # Exact group-table geometry: two adjoining tabletops for each regular
    # group and the six connected tabletops of the U-shaped group.
    tops=[p for p in parts if matches(p,(.69,1.29,.034),.72,'293239',0)
          or matches(p,(1.29,.69,.034),.72,'293239',0)]
    used=set(); centers=[]
    for i,p in enumerate(tops):
        if i in used or not close(p[4],.69):continue
        partners=[j for j,q in enumerate(tops) if j!=i and j not in used
                  and close(q[4],.69) and close(q[2],p[2]) and close(abs(q[1]-p[1]),.69)]
        if len(partners)!=1:continue
        j=partners[0];q=tops[j];used.update((i,j))
        centers.append([(p[1]+q[1])/2,p[2],H])
    remaining=[p for i,p in enumerate(tops) if i not in used]
    components=[]
    while remaining:
        component=[remaining.pop()]
        for p in component:
            adjacent=[q for q in remaining if abs(q[1]-p[1])<=(p[4]+q[4])/2+.025 and abs(q[2]-p[2])<=(p[5]+q[5])/2+.025]
            for q in adjacent:remaining.remove(q);component.append(q)
        components.append(component)
    u=[g for g in components if len(g)==6]
    if len(centers)==4 and len(u)==1:
        remain=u[0]
        left=min(p[1]-p[4]/2 for p in remain);right=max(p[1]+p[4]/2 for p in remain)
        front=min(p[2]-p[5]/2 for p in remain);back=max(p[2]+p[5]/2 for p in remain)
        centers.append([(left+right)/2,(front+back)/2,H])
    # Clone the original model only for groups lacking a cord. Coordinates
    # are calculated from the user's local JSON, not embedded in this patch.
    if len(centers)==5 and cords:
        originals=cords[:]
        covered=set()
        for c in originals:
            j=min(range(len(centers)),key=lambda j:math.dist(c['anchor'],centers[j]))
            if math.dist(c['anchor'],centers[j])<.35:covered.add(j)
        if len(covered)==len(originals):
            template=originals[0]
            for j,center in enumerate(centers):
                if j not in covered:
                    cords.append({**template,'sourceAnchor':template['anchor'],'anchor':center,'generated':True})
    return sinks,cords

def seat_info(obj):
    """Derive chair height/orientation using high backrest shape in local coords."""
    parts=obj.get('parts',[])
    backs=[p for p in parts if len(p)==8 and p[2]>.43 and p[5]>.035 and max(p[3],p[4])>.22 and min(p[3],p[4])<.07]
    heading=0
    if backs:
        a,b=backs[0][:2]
        if math.hypot(a,b)>.05:heading=math.degrees(math.atan2(-a,-b))
    seats=[p for p in parts if len(p)==8 and .25<p[2]<.65 and p[3]>.2 and p[4]>.2 and p[5]<.15]
    height=max((p[2]+p[5] for p in seats),default=min(.50,obj['size'][2]*.52))
    return heading,height
