"""Stoff-Simulation mit Blender: ein Netz legt sich um den Körper und wirft Falten."""
import bpy, numpy as np, time
def _netz(name, p, F):
    m = bpy.data.meshes.new(name); m.vertices.add(len(p)); m.vertices.foreach_set('co', np.asarray(p, np.float32).reshape(-1))
    F = np.asarray(F); k = F.shape[1]; m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.reshape(-1).astype(np.int32)); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32)); m.update(calc_edges=True); m.validate()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def simuliere(p, F, fest, koerper=None, ruhe=None, druck=0., bilder=40, biege=.5, zug=15., schwer=1., guete=7, abstand=.0015, masse=.25, luft=1., selbst=False, laut=True, scher=5.):
    """p (n,3) y nach oben; fest 0..1 je Punkt; koerper (p, T); ruhe = Form ohne Spannung (z. B. länger -> Falten)"""
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; dreh = lambda q: np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1); zurueck = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)
    o = _netz('stoff', dreh(np.asarray(p, float)), F)
    if ruhe is not None:
        o.shape_key_add(name='Basis'); k = o.shape_key_add(name='ruhe'); k.data.foreach_set('co', dreh(np.asarray(ruhe, float)).astype(np.float32).reshape(-1)); k.value = 0
    g = o.vertex_groups.new(name='fest'); st = np.round(np.clip(fest, 0, 1)*20).astype(int)
    for w in range(1, 21):
        i = np.where(st == w)[0]
        if len(i): g.add(i.tolist(), w/20, 'REPLACE')
    if koerper is not None:
        b = _netz('koerper', dreh(koerper[0]), koerper[1]); c = b.modifiers.new('stoss', 'COLLISION'); b.collision.thickness_outer = abstand; b.collision.cloth_friction = 6
    m = o.modifiers.new('stoff', 'CLOTH'); s = m.settings
    s.quality = guete; s.mass = masse; s.air_damping = luft; s.tension_stiffness = s.compression_stiffness = zug; s.shear_stiffness = scher; s.bending_stiffness = biege; s.tension_damping = s.compression_damping = 5; s.bending_damping = .5
    s.vertex_group_mass = 'fest'; s.pin_stiffness = 1.; s.effector_weights.gravity = schwer
    if ruhe is not None: s.rest_shape_key = o.data.shape_keys.key_blocks['ruhe']
    if druck: s.use_pressure = True; s.uniform_pressure_force = druck
    cs = m.collision_settings; cs.use_collision = koerper is not None; cs.distance_min = abstand; cs.use_self_collision = selbst; cs.self_distance_min = abstand; cs.collision_quality = 2
    m.point_cache.frame_start = 1; m.point_cache.frame_end = bilder; sc.frame_start = 1; sc.frame_end = bilder
    for f in range(1, bilder+1): sc.frame_set(f)
    ob = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ob.to_mesh(); q = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', q); q = zurueck(q.reshape(-1, 3).astype(float))
    if laut: print('Stoff', len(p), 'Punkte', bilder, 'Bilder', round(time.time()-t0, 1), 's, größte Bewegung', np.linalg.norm(q-p, axis=1).max().round(4), flush=True)
    return q
