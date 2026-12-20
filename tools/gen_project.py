# Writes the .yy files and the .yyp by script (never gm-cli resourcetool).
# Run it again after adding an event, a script or a JavaScript function:   python tools/gen_project.py
# - Extension functions: every top-level `function __ytgame_...` in the extension's .js, hidden; scripts/GMYouTubePlayables_API is for games.
# - tools/html_head.html is what the extension puts into index.html, before everything else.
import json, os, re, sys, uuid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = os.path.join(ROOT, "source", "GMYouTubePlayables_gml")
EXT = "GMYouTubePlayables"
VERSION = "1.0.0"

EV = {"Create_0": (0, 0), "Step_0": (3, 0), "Step_1": (3, 1), "Step_2": (3, 2), "Draw_0": (8, 0),
      "Draw_64": (8, 64), "Draw_72": (8, 72), "Draw_73": (8, 73), "Draw_75": (8, 75), "Draw_76": (8, 76),
      "Draw_77": (8, 77), "Other_3": (7, 3), "Other_4": (7, 4), "Other_5": (7, 5), "CleanUp_0": (12, 0),
      "Destroy_0": (1, 0)}

ROOMS = [("rm_demo", ["obj_yt_demo"], 1280, 720), ("rm_tests", ["obj_yt_tests"], 1280, 720)]   # the first is the start room
XR_ROOMS = set()
PERSISTENT = set()


def w(path, txt):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", newline="\n").write(txt)


def gen_objects():
    names = []
    d0 = os.path.join(G, "objects")
    for o in sorted(os.listdir(d0)) if os.path.isdir(d0) else []:
        d = os.path.join(d0, o)
        evs = []
        for f in sorted(os.listdir(d)):
            if not f.endswith(".gml"):
                continue
            t, n = EV[f[:-4]]
            evs.append('    {"$GMEvent":"v1","%%Name":"","collisionObjectId":null,"eventNum":%d,"eventType":%d,"isDnD":false,"name":"","resourceType":"GMEvent","resourceVersion":"2.0",},' % (n, t))
        w(os.path.join(d, o + ".yy"), '''{
  "$GMObject":"",
  "%%Name":"%s",
  "eventList":[
%s
  ],
  "managed":true,
  "name":"%s",
  "overriddenProperties":[],
  "parent":{"name":"Objects","path":"folders/Demo/Objects.yy",},
  "parentObjectId":null,
  "persistent":%s,
  "physicsAngularDamping":0.1,
  "physicsDensity":0.5,
  "physicsFriction":0.2,
  "physicsGroup":1,
  "physicsKinematic":false,
  "physicsLinearDamping":0.1,
  "physicsObject":false,
  "physicsRestitution":0.1,
  "physicsSensor":false,
  "physicsShape":1,
  "physicsShapePoints":[],
  "physicsStartAwake":true,
  "properties":[],
  "resourceType":"GMObject",
  "resourceVersion":"2.0",
  "solid":false,
  "spriteId":null,
  "spriteMaskId":null,
  "visible":true,
}''' % (o, "\n".join(evs), o, "true" if o in PERSISTENT else "false"))
        names.append(o)
    return names


NL = "\n"
BG = '''    {"$GMRBackgroundLayer":"","%Name":"Background","animationFPS":30.0,"animationSpeedType":0,"colour":4281409071,"depth":100,"effectEnabled":true,"effectType":null,"gridX":32,"gridY":32,"hierarchyFrozen":false,"hspeed":0.0,"htiled":false,"inheritLayerDepth":false,"inheritLayerSettings":false,"inheritSubLayers":true,"inheritVisibility":true,"layers":[],"name":"Background","properties":[],"resourceType":"GMRBackgroundLayer","resourceVersion":"2.0","spriteId":null,"stretch":false,"userdefinedAnimFPS":false,"userdefinedDepth":false,"visible":true,"vspeed":0.0,"vtiled":false,"x":0,"y":0,},'''


def gen_rooms():
    view = '    {"hborder":32,"hport":720,"hspeed":-1,"hview":720,"inherit":false,"objectId":null,"vborder":32,"visible":false,"vspeed":-1,"wport":1280,"wview":1280,"xport":0,"xview":0,"yport":0,"yview":0,},'
    for r, insts, rw, rh in ROOMS:
        d = os.path.join(G, "rooms", r)
        tag = r.upper().replace("RM_", "")
        names = ["inst_%s_%d" % (tag, i) for i in range(len(insts))]
        order = NL.join('    {"name":"%s","path":"rooms/%s/%s.yy",},' % (n, r, r) for n in names)
        il = NL.join('        {"$GMRInstance":"v4","%%Name":"%s","colour":4294967295,"frozen":false,"hasCreationCode":false,"ignore":false,"imageIndex":0,"imageSpeed":1.0,"inheritCode":false,"inheritedItemId":null,"inheritItemSettings":false,"isDnd":false,"name":"%s","objectId":{"name":"%s","path":"objects/%s/%s.yy",},"properties":[],"resourceType":"GMRInstance","resourceVersion":"2.0","rotation":0.0,"scaleX":1.0,"scaleY":1.0,"x":0.0,"y":0.0,},' % (n, n, o, o, o) for n, o in zip(names, insts))
        xr = r in XR_ROOMS
        w(os.path.join(d, r + ".yy"), '''{
  "$GMRoom":"v1",
  "%%Name":"%s",
  "creationCodeFile":"",
  "inheritCode":false,
  "inheritCreationOrder":false,
  "inheritLayers":false,
  "instanceCreationOrder":[
%s
  ],
  "isDnd":false,
  "layers":[
    {"$GMRInstanceLayer":"","%%Name":"Instances","depth":0,"effectEnabled":true,"effectType":null,"gridX":32,"gridY":32,"hierarchyFrozen":false,"inheritLayerDepth":false,"inheritLayerSettings":false,"inheritSubLayers":true,"inheritVisibility":true,"instances":[
%s
      ],"layers":[],"name":"Instances","properties":[],"resourceType":"GMRInstanceLayer","resourceVersion":"2.0","userdefinedDepth":false,"visible":true,},
%s
  ],
  "name":"%s",
  "parent":{"name":"Rooms","path":"folders/Demo/Rooms.yy",},
  "parentRoom":null,
  "physicsSettings":{"inheritPhysicsSettings":false,"PhysicsWorld":false,"PhysicsWorldGravityX":0.0,"PhysicsWorldGravityY":10.0,"PhysicsWorldPixToMetres":0.1,},
  "resourceType":"GMRoom",
  "resourceVersion":"2.0",
  "roomSettings":{"Height":%d,"inheritRoomSettings":false,"persistent":false,"Width":%d,},
  "sequenceId":null,
  "views":[
%s
  ],
  "viewSettings":{"clearDisplayBuffer":%s,"clearViewBackground":false,"enableViews":false,"inheritViewSettings":false,},
  "volume":1.0,
}''' % (r, order, il, "" if xr else BG, r, rh, rw, NL.join([view] * 8), "false" if xr else "true"))


def gen_scripts():
    names = []
    d0 = os.path.join(G, "scripts")
    for s in sorted(os.listdir(d0)):
        folder = "GMYouTubePlayables" if s.startswith("GMYouTubePlayables") else "Demo/Scripts"
        fname = "GMYouTubePlayables" if folder == "GMYouTubePlayables" else "Scripts"
        w(os.path.join(d0, s, s + ".yy"), '''{
  "$GMScript":"v1",
  "%%Name":"%s",
  "isCompatibility":false,
  "isDnD":false,
  "name":"%s",
  "parent":{"name":"%s","path":"folders/%s.yy",},
  "resourceType":"GMScript",
  "resourceVersion":"2.0",
}''' % (s, s, fname, folder))
        names.append(s)
    return names


def gen_extension():
    js = open(os.path.join(G, "extensions", EXT, EXT + ".js"), encoding="utf8").read()
    funcs = re.findall(r"^function (__ytgame_\w+)\s*\(([^)]*)\)", js, re.M)
    fl = []
    for name, args in funcs:
        fl.append('''        {"$GMExtensionFunction":"","%%Name":"%s","argCount":-1,"args":[],"documentation":"","externalName":"%s","help":"","hidden":true,"kind":5,"name":"%s","resourceType":"GMExtensionFunction","resourceVersion":"2.0","returnType":2,},''' % (name, name, name))
    w(os.path.join(G, "extensions", EXT, EXT + ".yy"), '''{
  "$GMExtension":"",
  "%%Name":"%s",
  "androidactivityinject":"",
  "androidclassname":"",
  "androidcodeinjection":"",
  "androidinject":"",
  "androidmanifestinject":"",
  "androidPermissions":[],
  "androidProps":false,
  "androidsourcedir":"",
  "author":"",
  "classname":"",
  "copyToTargets":32,
  "description":"YouTube Playables for GameMaker HTML5 games",
  "exportToGame":true,
  "extensionVersion":"%s",
  "files":[
    {"$GMExtensionFile":"v1","%%Name":"","constants":[],"copyToTargets":32,"filename":"%s.js","final":"","functions":[
%s
      ],"init":"","kind":5,"name":"","origname":"","ProxyFiles":[],"resourceType":"GMExtensionFile","resourceVersion":"2.0","uncompress":false,"usesRunnerInterface":false,},
  ],
  "gradleinject":"",
  "hasConvertedCodeInjection":true,
  "helpfile":"",
  "HTML5CodeInjection":%s,
  "html5Props":true,
  "IncludedResources":[],
  "installdir":"",
  "iosCocoaPodDependencies":"",
  "iosCocoaPods":"",
  "ioscodeinjection":"",
  "iosdelegatename":"",
  "iosplistinject":"",
  "iosProps":false,
  "iosSystemFrameworkEntries":[],
  "iosThirdPartyFrameworkEntries":[],
  "license":"MIT",
  "maccompilerflags":"",
  "maclinkerflags":"",
  "macsourcedir":"",
  "name":"%s",
  "options":[],
  "optionsFile":"options.json",
  "packageId":"",
  "parent":{"name":"GMYouTubePlayables","path":"folders/GMYouTubePlayables.yy",},
  "productId":"",
  "resourceType":"GMExtension",
  "resourceVersion":"2.0",
  "sourcedir":"",
  "supportedTargets":-1,
  "tvosclassname":"",
  "tvosCocoaPodDependencies":"",
  "tvosCocoaPods":"",
  "tvoscodeinjection":"",
  "tvosdelegatename":"",
  "tvosmaccompilerflags":"",
  "tvosmaclinkerflags":"",
  "tvosplistinject":"",
  "tvosProps":false,
  "tvosSystemFrameworkEntries":[],
  "tvosThirdPartyFrameworkEntries":[],
}''' % (EXT, VERSION, EXT, "\n".join(fl), json.dumps(open(os.path.join(ROOT, "tools", "html_head.html")).read()), EXT))
    return len(funcs)


def gen_yyp(objs, scripts):
    res = ['    {"id":{"name":"%s","path":"extensions/%s/%s.yy",},},' % (EXT, EXT, EXT)]
    res += ['    {"id":{"name":"%s","path":"scripts/%s/%s.yy",},},' % (s, s, s) for s in scripts]
    res += ['    {"id":{"name":"%s","path":"objects/%s/%s.yy",},},' % (o, o, o) for o in objs]
    res += ['    {"id":{"name":"%s","path":"rooms/%s/%s.yy",},},' % (r[0], r[0], r[0]) for r in ROOMS]
    res += ['    {"id":{"name":"fnt_ui","path":"fonts/fnt_ui/fnt_ui.yy",},},']
    order = "\n".join('    {"roomId":{"name":"%s","path":"rooms/%s/%s.yy",},},' % (r[0], r[0], r[0]) for r in ROOMS)
    folders = [("GMYouTubePlayables", "folders/GMYouTubePlayables.yy"), ("Demo", "folders/Demo.yy"), ("Objects", "folders/Demo/Objects.yy"),
               ("Rooms", "folders/Demo/Rooms.yy"), ("Scripts", "folders/Demo/Scripts.yy")]
    fl = "\n".join('    {"$GMFolder":"","%%Name":"%s","folderPath":"%s","name":"%s","resourceType":"GMFolder","resourceVersion":"2.0",},' % (n, p, n) for n, p in folders)
    w(os.path.join(G, "GMYouTubePlayables.yyp"), '''{
  "$GMProject":"v1",
  "%%Name":"GMYouTubePlayables",
  "AudioGroups":[
    {"$GMAudioGroup":"v1","%%Name":"audiogroup_default","exportDir":"","name":"audiogroup_default","resourceType":"GMAudioGroup","resourceVersion":"2.0","targets":-1,},
  ],
  "configs":{"children":[],"name":"Default",},
  "defaultScriptType":0,
  "Folders":[
%s
  ],
  "ForcedPrefabProjectReferences":[],
  "IncludedFiles":[],
  "isEcma":false,
  "LibraryEmitters":[],
  "MetaData":{"IDEVersion":"2024.14.4.222",},
  "name":"GMYouTubePlayables",
  "resources":[
%s
  ],
  "resourceType":"GMProject",
  "resourceVersion":"2.0",
  "RoomOrderNodes":[
%s
  ],
  "templateType":"game",
  "TextureGroups":[
    {"$GMTextureGroup":"","%%Name":"Default","autocrop":true,"border":2,"compressFormat":"bz2","customOptions":"","directory":"","groupParent":null,"isScaled":true,"loadType":"default","mipsToGenerate":0,"name":"Default","resourceType":"GMTextureGroup","resourceVersion":"2.0","targets":-1,},
  ],
}''' % (fl, "\n".join(res), order))


objs = gen_objects()
gen_rooms()
scripts = gen_scripts()
n = gen_extension()
gen_yyp(objs, scripts)
print("objects %d, scripts %d, rooms %d, extension functions %d" % (len(objs), len(scripts), len(ROOMS), n))
