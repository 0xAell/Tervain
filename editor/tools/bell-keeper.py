"""Build an original, articulated harbour bell for the browser studio.

Run with Blender 5.3 --background --factory-startup --disable-autoexec.
Pass a new .glb path after --. Optionally pass a new .blend path too.
Add --keys track.json before the output paths to perform a line instead.
"""
from math import sin, cos, pi
from pathlib import Path
import sys
import bpy

if not bpy.app.background or "--factory-startup" not in sys.argv or "--disable-autoexec" not in sys.argv:
    raise SystemExit("Start a fresh background Blender with --factory-startup --disable-autoexec")
args = sys.argv[sys.argv.index("--") + 1:]
performance = None
if args and args[0] == "--keys":
    # Read the same numeric schema the browser and Jillclimb export.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    sys.dont_write_bytecode = True
    from face_keys import read_keys
    performance = read_keys(args[1])
    args = args[2:]
outputs = [Path(s).absolute() for s in args]
if [p.suffix.lower() for p in outputs] not in ([".glb"], [".glb", ".blend"]):
    raise SystemExit("Supply an output.glb and optionally an editable output.blend")
if any(p.is_symlink() or p.exists() or not p.parent.is_dir() for p in outputs):
    raise SystemExit("Use new paths in an existing directory")

bpy.ops.wm.read_factory_settings(use_empty=True)
vertices, faces, materials, tags = [], [], [], []
metals = {}


def paint(name, color, metallic=0.4):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    base = mat.node_tree.nodes.get("Principled BSDF")
    rgba = [((int(color[j:j+2], 16) / 255)**2.2) for j in (0,2,4)] + [1.0]
    mat.diffuse_color = rgba
    base.inputs["Base Color"].default_value = rgba
    base.inputs["Metallic"].default_value = metallic
    base.inputs["Roughness"].default_value = .43
    metals[name] = mat


paint("Enamel", "237575", .22)
paint("Bronze", "C98647")
paint("Lip", "F9C471")
paint("Night", "182C38", .1)
paint("Lamp", "FFDF91", .06)
paint("Signal", "C85543", .12)


def part(color, points, polygons, tag=""):
    start = len(vertices)
    vertices.extend(points)
    tags.extend([tag]*len(points))
    for f in polygons:
        faces.append(tuple(start + i for i in f))
        materials.append(list(metals).index(color))


def lathe(color, profile, n=24, offset=(0,0,0), tag=""):
    ox,oy,oz = offset
    ring = [((i+.5)*2*pi/n) for i in range(n)]
    points = [(ox+r*cos(t), oy+r*sin(t), oz+z) for z,r in profile for t in ring]
    quads = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i)
             for j in range(len(profile)-1) for i in range(n)]
    quads.extend([tuple(reversed(range(n))), tuple(range(len(points)-n, len(points)))])
    part(color, points, quads, tag)


def plate(color, x, y, z, w, d, h, tag="", tilt=0):
    points = []
    for sx,sy,sz in ((-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
                     (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)):
        a,b = sx*w/2,sz*h/2
        points.append((x+a*cos(tilt)-b*sin(tilt),y+sy*d/2,z+a*sin(tilt)+b*cos(tilt)))
    part(color,points,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],tag)


# Revolved body, separate flared lip and painted rings.
lathe("Night",[(0,.455),(.045,.48),(.095,.443)])
lathe("Bronze",[(.04,.50),(.085,.51),(.12,.41),(.19,.37)])
lathe("Enamel",[(.15,.385),(.21,.38),(.38,.245),(.48,.24)])
lathe("Lip",[(.207,.386),(.24,.36)])
lathe("Bronze",[(.32,.26),(.39,.28),(.455,.39)])
lathe("Night",[(.4,.285),(.535,.36),(.67,.32),(.72,.29)])
lathe("Lip",[(.437,.39),(.475,.41)])
lathe("Enamel",[(.505,.505),(.546,.51),(.7,.445),(.98,.425),(1.235,.40),(1.336,.33)])
lathe("Bronze",[(.50,.506),(.515,.526),(.56,.525),(.575,.509)])
lathe("Lip",[(.57,.51),(.583,.50)])
lathe("Night",[(.767,.448),(.86,.444),(1.1,.434),(1.22,.416)])
lathe("Lip",[(1.195,.432),(1.234,.436)])
lathe("Enamel",[(1.223,.524),(1.273,.53),(1.304,.382),(1.40,.309),(1.443,.205)])
lathe("Bronze",[(1.213,.53),(1.238,.537)])
lathe("Lip",[(1.432,.223),(1.46,.224),(1.483,.09)])
lathe("Signal",[(1.48,.063),(1.52,.12),(1.626,.12),(1.67,.038)],12)
lathe("Bronze",[(1.55,.124),(1.568,.126)],12)

for sign,key in [(-1,'R'),(1,'L')]:
    x = .155*sign
    b = "eye"+key
    plate("Bronze",x,-.43,.985,.189,.081,.21,b)
    plate("Lamp",x,-.483,.985,.146,.032,.169,b)
    plate("Night",x-sign*.018,-.51,.975,.07,.036,.105,b)
    plate("Lamp",x-sign*.03,-.532,1.006,.028,.012,.028,b)
    plate("Lip",x,-.473,1.146,.218,.068,.056,'brow'+key,-sign*.08)
    plate("Bronze",sign*.46,0,1.027,.122,.186,.221)
    plate("Signal",sign*.51,-.011,1.027,.08,.10,.132)
    for f in range(3):
        plate("Lip",sign*(.259+f*.043),-.35+f*.034,.667,.022,.053,.077)
plate("Bronze",0,-.44,.838,.074,.112,.074,tilt=pi/4)
plate("Night",0,-.46,.725,.35,.052,.099)
plate("Lip",0,-.496,.765,.34,.047,.026)
plate("Bronze",0,-.492,.715,.339,.055,.068,"jaw")
plate("Lip",0,-.522,.739,.301,.023,.018,"jaw")
plate("Signal",0,-.38,.295,.115,.047,.115,tilt=pi/4)

mesh = bpy.data.meshes.new("Bell keeper")
mesh.from_pydata(vertices,[],faces)
mesh.update()
for m in metals.values():
    mesh.materials.append(m)
for f,slot in zip(mesh.polygons, materials):
    f.material_index = slot
body = bpy.data.objects.new("Keeper",mesh)
bpy.context.collection.objects.link(body)
bpy.context.view_layer.objects.active = body
body.select_set(True)
body.shape_key_add(name="Basis")
keys = {}
for name in ["browInnerUp", "browDown_L", "browDown_R", "eyeBlink_L", "eyeBlink_R", "jawOpen"]:
    shape = body.shape_key_add(name=name, from_mix=False)
    keys[name]=shape
    for i,((x,y,z),tag) in enumerate(zip(vertices,tags)):
        if name=="browInnerUp" and tag.startswith("brow"):
            shape.data[i].co.z+=.044+.14*(.15-abs(x))
        if name.startswith("browDown") and tag=="brow"+name[-1]:
            shape.data[i].co.z+=-.052+.41*(abs(x)-.15)
        if name.startswith("eyeBlink") and tag=="eye"+name[-1]:
            shape.data[i].co.z=.985+(z-.985)*.07
        if name=="jawOpen" and tag=="jaw":
            shape.data[i].co.z-=.096
            shape.data[i].co.y+=.018

bpy.context.scene.render.fps=24
bpy.context.scene.frame_start=1
bpy.context.scene.frame_end=len(performance) if performance else 97
tracks = {
    "eyeBlink_L":[(1,0),(25,0),(27,1),(30,0),(97,0)],
    "eyeBlink_R":[(1,0),(25,0),(27,1),(30,0),(97,0)],
    "jawOpen":[(1,0),(33,0),(37,.85),(42,.09),(48,.75),(54,0),(97,0)],
    "browInnerUp":[(1,0),(22,0),(46,.98),(57,.6),(74,0),(97,0)]
}
if performance:
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    tracks = {name: [(i, pose[name]) for i, pose in enumerate(performance, 1)] for name in keys}
for name, points in tracks.items():
    for frame,value in points:
        keys[name].value=value
        keys[name].keyframe_insert(data_path="value",frame=frame)
mesh.shape_keys.animation_data.action.name='Read' if performance else 'Listen'
bpy.context.scene.frame_set(1)
if len(outputs)==2:
    bpy.ops.wm.save_as_mainfile(filepath=str(outputs[1]))
bpy.ops.export_scene.gltf(filepath=str(outputs[0]),export_format='GLB',export_morph=True,
                          export_animations=True,export_yup=True,use_selection=True,
                          export_anim_slide_to_zero=bool(performance))
print("Bell keeper",len(vertices),"vertices",len(keys),"expression keys")
