"""시청각실의 객석과 통로를 같은 경사면에 놓는다. 단위는 m, 무대 방향은 +Y."""
import math
from scene_import import need, vector


def box(x, y, z, w, d, h, color):
    return dict(type='box', center=[x, y, z], size=[w, d, h], color=color)


def prepare_auditorium(room):
    # build.py가 이번 빌드에서 읽은 메모리 내 사본만 바꾼다.
    profile = room['auditorium']
    rise, rear, front = vector([profile[k] for k in ('rise', 'rearY', 'frontY')], 3, '객석')
    stage = profile['stage']
    left, right, tip, shoulder, height, width, tread = vector(
        [stage[k] for k in ('left','right','tip','shoulder','height','stairWidth','tread')], 7, '무대')
    a, b = vector(stage['stairs'], 2, '계단 중심')
    W, D = room['room']['width'], room['room']['depth']
    need(0 < rear < front < tip - 2*tread and 0 < rise <= .70 and rise/(front-rear) < .18,
         '객석 경사 범위를 확인하세요')
    need(0 < left < right < W and tip < shoulder < D and shoulder-tip < (right-left)/2,
         '무대의 원호 범위를 확인하세요')
    need(0 < width < b-a and left <= a-width/2 and b+width/2 <= right and
         0 < height <= .505 and .25 <= tread <= .5, '무대 계단 범위를 확인하세요')
    slope = rise/(front-rear)

    def floor(y):
        return round(min(rise, max(0, (front-y)*slope)), 7)

    # 뒷문 앞 수평부, 경사면, 무대 앞 수평부. 가로줄은 실제 Y 좌표에서 계산한다.
    sections = [(0, rear, 0), (rear, front, -math.atan(slope)), (front, shoulder, 0)]
    scene = room['scene']['children']
    parts = {n['name']: n for n in scene}
    plates = []
    for group in scene:
        if group.get('raiseWithRear'):
            group['position'][2] += rise
        for part in group['children']:
            if part.get('raiseWithRear'):
                part['center'][2] += rise
                if part.get('corridorSlab'):
                    part['size'][2] += rise
                    part['center'][2] -= rise/2
            if part.get('followSlope'):
                part['center'][2] += floor(group['position'][1]+part['center'][1])
            if 'rowY' in part:
                # 좌판과 등받이를 수평 및 수직으로 유지한다.
                part['position'] = [0, 0, floor(part['rowY'])]
                plates.extend(part.pop('floorParts'))
    for obj in room['movableObjects']:
        if obj['name'] == '객석 의자':
            obj['position'][2] = floor(obj['position'][1])
    for rect in room['colliders']:
        h = rise if rect.get('raiseWithRear') else floor(rect['rowY']) if 'rowY' in rect else 0
        if h:
            for key in ('min', 'max'):
                rect[key][2] = round(rect[key][2]+h, 7)

    for (start, end, angle), label in zip(sections, ('rear', 'slope', 'front')):
        origin = (start+end)/2
        scale = 1/math.cos(angle)
        length = (end-start)*scale
        z = floor(origin)
        pitch = math.degrees(angle)
        # 경사판은 밑면까지 채워서 전체 시점에서 옆이 비지 않게 한다.
        depth = (rise+.115) if label == 'rear' else .115 if label == 'front' else .035
        layer = [box(W/2, 0, -depth/2, W, length, depth, 'c4bfb0')]
        for i in range(1,16):
            layer.append(box(W*i/16, 0, .0005, .006, length, .001, 'aaa797'))
        for i in range(1,10):
            y = shoulder*i/10
            if start < y < end:
                layer.append(box(W/2, (y-origin)*scale, .0006, W, .006, .001, 'aaa797'))
        for x in (.021, W-.021):
            layer.append(box(x, 0, .039, .042, length, .078, '784931'))
        # 중앙 통로와 양쪽 좌석 아래의 얇은 접촉 그림자도 경사면에 맞춘다.
        if label == 'slope':
            for x in (W/2-.664, W/2+.664):
                layer.append(box(x, 0, .0018, .022, length, .0015, '92816b'))
        for plate in plates:
            x,y,h = plate['center']
            w,d,t = plate['size']
            lo,hi = max(start, y-d/2),min(end, y+d/2)
            if hi-lo < 1e-6:
                continue
            layer.append(dict(plate, center=[x, ((lo+hi)/2-origin)*scale, h], size=[w, (hi-lo)*scale, t]))
        scene.append(dict(name='av-floor-'+label, position=[0,origin,z], pitch=pitch, children=layer))
        outline = parts['av-outline']
        offset = z - outline['position'][2]
        outline['children'].append(dict(name='edge-'+label, position=[0,origin,offset], pitch=pitch,
            children=[box(x,0,.0485,.19,length,.097,'6c5c53') for x in (-.056,W+.056)]))

    # 외곽선과 두 계단은 미리보기와 게임에서 같은 원호로 그린다.
    return dict(rise=rise, rearY=rear, frontY=front, width=W,
                stage=dict(left=left,right=right,tip=tip,shoulder=shoulder,back=D,height=height,
                           stairs=[a,b],stairWidth=width,tread=tread))
