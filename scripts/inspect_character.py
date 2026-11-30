import bpy, json, os
report = {'objects': [], 'materials': [], 'images': []}
for obj in bpy.data.objects:
    row = {'name': obj.name, 'type': obj.type, 'location': list(obj.location), 'dimensions': list(obj.dimensions)}
    if obj.type == 'ARMATURE': row['bones'] = [{'name': b.name, 'head': list(b.head_local), 'tail': list(b.tail_local)} for b in obj.data.bones]
    if obj.type == 'MESH':
        row['shape_keys'] = [k.name for k in obj.data.shape_keys.key_blocks] if obj.data.shape_keys else []
        row['materials'] = [m.name if m else None for m in obj.data.materials]
        row['modifiers'] = [m.type for m in obj.modifiers]
    report['objects'].append(row)
for material in bpy.data.materials:
    report['materials'].append({'name': material.name, 'nodes': [{'type': n.type, 'image': n.image.name if n.type == 'TEX_IMAGE' and n.image else None} for n in material.node_tree.nodes] if material.use_nodes else []})
for image in bpy.data.images: report['images'].append({'name': image.name, 'path': image.filepath, 'packed': bool(image.packed_file)})
with open(os.path.join(os.path.dirname(bpy.data.filepath), 'model-report.json'), 'w') as f: json.dump(report, f, indent=2)
print('TARLA_REPORT_SAVED')
