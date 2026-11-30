import bpy, os
base = os.path.dirname(bpy.data.filepath)
out = os.path.abspath(os.path.join(base, '..', 'public', 'models'))
os.makedirs(out, exist_ok=True)
textures = os.path.join(base, 'web-textures')
os.makedirs(textures, exist_ok=True)
for image in bpy.data.images:
    source = os.path.join(base, image.name)
    if os.path.isfile(source):
        image.filepath = source
        image.reload()
        limit = 2048 if 'Diffuse' in image.name else 1024
        if max(image.size) > limit:
            ratio = limit / max(image.size)
            image.scale(round(image.size[0]*ratio), round(image.size[1]*ratio))
        # High-resolution color maps use JPEG; normals and transparency remain lossless PNG.
        jpeg = image.name in ['body_Diffuse.tga', 'head_Diffuse.tga']
        image.file_format = 'JPEG' if jpeg else 'PNG'
        image.filepath_raw = os.path.join(textures, image.name.replace('.tga', '.jpg' if jpeg else '.png'))
        image.save()
for material in bpy.data.materials:
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    links = material.node_tree.links
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    output = nodes.new('ShaderNodeOutputMaterial')
    links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
    prefix = 'body' if material.name.startswith('body') else 'head' if material.name.startswith('head') else material.name
    def texture(suffix, socket, noncolor=False):
        image = bpy.data.images.get(prefix + '_' + suffix + '.tga')
        if image is None: return
        if noncolor: image.colorspace_settings.name = 'Non-Color'
        node = nodes.new('ShaderNodeTexImage'); node.image = image
        links.new(node.outputs['Color'], bsdf.inputs[socket])
    texture('Diffuse', 'Base Color')
    bsdf.inputs['Roughness'].default_value = 0.7
    bsdf.inputs['Specular IOR Level'].default_value = 0.25
    texture('Roughness', 'Roughness', True)
    if prefix not in ['hair', 'eyelashes']:
        image = bpy.data.images.get(prefix + '_Normal.tga')
        if image:
            image.colorspace_settings.name = 'Non-Color'
            node=nodes.new('ShaderNodeTexImage');node.image=image
            normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=0.65
            links.new(node.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],bsdf.inputs['Normal'])
    if prefix in ['hair','eyelashes']:
        texture('Alpha','Alpha',True)
        material.surface_render_method='DITHERED'
        material.use_backface_culling=False
        if prefix == 'eyelashes': bsdf.inputs['Base Color'].default_value=(0.03,0.02,0.02,1)
    if material.name == 'head_eyes': bsdf.inputs['Roughness'].default_value=0.3
bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.data.objects:
    if obj.type in ['MESH','ARMATURE','EMPTY']:obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out,'modern-female.glb'),export_format='GLB',use_selection=True,export_animations=False,export_yup=True,export_image_format='AUTO',export_extras=True)
print('TARLA_CHARACTER_EXPORTED')
