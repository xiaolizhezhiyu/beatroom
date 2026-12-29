"""Run inside an Unreal Editor project with the Python Editor Script Plugin enabled.
Creates new static assets. Existing /Game/BEATROOM assets are never overwritten.
The animated Alembic file is intentionally imported through the editor dialogue.
"""
from pathlib import Path
import json,unreal as ue
ROOT=Path(__file__).resolve().parent
DATA=json.loads((ROOT/'manifest.json').read_text(encoding='utf8'))
DST='/Game/BEATROOM'
tools=ue.AssetToolsHelpers.get_asset_tools()
assets=ue.EditorAssetLibrary
edit=ue.MaterialEditingLibrary
def load(folder,name):
    path=DST+'/'+folder+'/'+name
    return assets.load_asset(path) if assets.does_asset_exist(path) else None
def ingest(src,folder,options=None):
    if load(folder,src.stem):return None
    task=ue.AssetImportTask()
    for prop,value in [('filename',str(src)),('destination_path',DST+'/'+folder),('automated',True),('replace_existing',False),('save',True)]:
        task.set_editor_property(prop,value)
    if options is not None:task.set_editor_property('options',options)
    tools.import_asset_tasks([task])
    obj=load(folder,src.stem)
    if not obj:raise RuntimeError('Inspect the import log for '+str(src))
    return obj
for sub in ('Textures','Materials','Meshes','Audio'):
    if not assets.does_directory_exist(DST+'/'+sub):assets.make_directory(DST+'/'+sub)
for path in sorted((ROOT/'Textures').glob('T_BR_*.png')):ingest(path,'Textures')
ingest(ROOT/'Animation/Live.wav','Audio')
def build(name,descr):
    old=load('Materials',name)
    if old:return old
    mat=tools.create_asset(name,DST+'/Materials',ue.Material,ue.MaterialFactoryNew())
    if not mat:raise RuntimeError('Cannot create '+name)
    mat.set_editor_property('two_sided',True)
    def node(kind,x,y):return edit.create_material_expression(mat,kind,x,y)
    tint=node(ue.MaterialExpressionVertexColor,-760,-30)
    base=tint
    if descr['texture']:
        rgb=node(ue.MaterialExpressionTextureSample,-760,-330)
        rgb.set_editor_property('texture',load('Textures',descr['texture']))
        base=node(ue.MaterialExpressionMultiply,-330,-140)
        edit.connect_material_expressions(rgb,'RGB',base,'A')
        edit.connect_material_expressions(tint,'',base,'B')
    edit.connect_material_property(base,'',ue.MaterialProperty.MP_BASE_COLOR)
    for n,(key,out) in enumerate([('roughness',ue.MaterialProperty.MP_ROUGHNESS),('metallic',ue.MaterialProperty.MP_METALLIC)]):
        scalar=node(ue.MaterialExpressionConstant,-320,90+n*130)
        scalar.set_editor_property('r',float(descr[key]))
        edit.connect_material_property(scalar,'',out)
    usage=getattr(ue.MaterialUsage,'MATUSAGE_GEOMETRY_CACHE',None)
    if usage is not None:edit.set_material_usage(mat,usage)
    edit.recompile_material(mat);assets.save_loaded_asset(mat)
    return mat
library={n:build(n,v) for n,v in DATA['materials'].items()}
for name,desc in DATA['meshes'].items():
    options=ue.FbxImportUI()
    for field,value in [('import_mesh',True),('import_as_skeletal',False),('import_animations',False),('import_materials',False),('import_textures',False),('mesh_type_to_import',ue.FBXImportType.FBXIT_STATIC_MESH)]:
        options.set_editor_property(field,value)
    static=options.get_editor_property('static_mesh_import_data')
    for field,value in [('combine_meshes',True),('auto_generate_collision',False),('vertex_color_import_option',ue.VertexColorImportOption.REPLACE),('convert_scene',True),('convert_scene_unit',True)]:
        static.set_editor_property(field,value)
    mesh=ingest(ROOT/'Meshes'/(name+'.fbx'),'Meshes',options)
    if not mesh:continue
    for idx,slot in enumerate(mesh.get_editor_property('static_materials')):
        label=str(slot.get_editor_property('material_slot_name'))
        if label not in library:
            ue.log_warning(name+' material '+str(idx)+' unrecognised: '+label+'. See manifest.json')
            continue
        mesh.set_material(idx,library[label])
    assets.save_loaded_asset(mesh)
ue.log('BEATROOM | Imported the static set into '+DST+'. For animation, import GC_BR_Live.abc as Geometry Cache.')

